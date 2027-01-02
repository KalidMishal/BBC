'use client';

import React, { useState, useEffect, useRef } from 'react';
import { API_BASE_URL } from '../lib/api';
import Image from 'next/image';
import { Play, Pause } from 'lucide-react';
import { watchHeroCinema } from '../data/bbcData';
import { Article } from '../types';

export type WatchVideoItem = Article & { videoUrl?: string };

interface WatchHeroProps {
  onVideoClick?: (video: WatchVideoItem) => void;
  feature?: WatchVideoItem;
  defaultFirstSlot?: WatchVideoItem | null;
  selectedVideo?: WatchVideoItem | null;
}

function extractYouTubeId(url?: string): string | null {
  if (!url) return null;
  const match = url.match(/(?:youtube\.com\/(?:shorts\/|watch\?v=|embed\/)|youtu\.be\/)([A-Za-z0-9_-]{11})/);
  return match ? match[1] : null;
}

function extractRumbleEmbedUrl(url?: string): string | null {
  if (!url) return null;
  const lower = url.toLowerCase();
  if (!lower.includes('rumble.com')) return null;
  if (lower.includes('/embed/')) return url;
  const match = url.match(/rumble\.com\/(?:embed\/)?(v[a-zA-Z0-9]+)/i);
  return match ? `https://rumble.com/embed/${match[1]}/?pub=4` : null;
}

function extractInstagramEmbedUrl(url?: string): string | null {
  if (!url || !url.toLowerCase().includes('instagram.com')) return null;
  const match = url.match(/instagram\.com\/(?:reel|reels|p|tv)\/([A-Za-z0-9_-]+)/i);
  return match ? `https://www.instagram.com/reel/${match[1]}/embed` : null;
}

function extractFacebookEmbedUrl(url?: string): string | null {
  if (!url) return null;
  const lower = url.toLowerCase();
  if (!lower.includes('facebook.com') && !lower.includes('fb.watch')) return null;
  return `https://www.facebook.com/plugins/video.php?href=${encodeURIComponent(url)}&show_text=false&autoplay=1`;
}

function isDirectVideoFile(url?: string): boolean {
  if (!url) return false;
  return /\.(mp4|webm|ogg)(\?.*)?$/i.test(url.trim());
}

export default function WatchHero({
  onVideoClick,
  feature = watchHeroCinema,
  defaultFirstSlot,
  selectedVideo,
}: WatchHeroProps) {
  const activeFeature = selectedVideo || defaultFirstSlot || feature;
  const [hasStarted, setHasStarted] = useState(false);
  const [isPlaying, setIsPlaying] = useState(false);
  const iframeRef = useRef<HTMLIFrameElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const [resolvedRumbleUrl, setResolvedRumbleUrl] = useState<string | null>(null);

  useEffect(() => {
    const url = activeFeature.videoUrl;
    if (!url || !url.toLowerCase().includes('rumble.com')) {
      setResolvedRumbleUrl(null);
      return;
    }
    let active = true;
    const fallback = extractRumbleEmbedUrl(url);
    setResolvedRumbleUrl(fallback);
    fetch(`${API_BASE_URL}/shorts/rumble-embed?url=${encodeURIComponent(url)}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (active && data?.success && data.embedUrl) {
          setResolvedRumbleUrl(data.embedUrl);
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [activeFeature.videoUrl]);

  // When a user clicks any slot (2nd..5th or 1st) in Recent Videos, start playing it
  useEffect(() => {
    if (selectedVideo) {
      setHasStarted(true);
      setIsPlaying(true);
    }
  }, [selectedVideo]);

  const ytId = extractYouTubeId(activeFeature.videoUrl);
  const directVideo = isDirectVideoFile(activeFeature.videoUrl);
  const isExternalPlatform = Boolean(
    activeFeature.videoUrl && !ytId && !resolvedRumbleUrl && !directVideo
  );

  const handlePlayToggle = (e?: React.MouseEvent) => {
    e?.stopPropagation();
    if (!activeFeature.videoUrl) {
      onVideoClick?.(activeFeature);
      return;
    }

    if (isExternalPlatform) {
      window.open(activeFeature.videoUrl, '_blank', 'noopener,noreferrer');
      return;
    }

    if (!hasStarted) {
      setHasStarted(true);
      setIsPlaying(true);
      return;
    }

    if (resolvedRumbleUrl) {
      setHasStarted(false);
      setIsPlaying(false);
      return;
    }

    const nextPlaying = !isPlaying;
    setIsPlaying(nextPlaying);

    if (ytId && iframeRef.current?.contentWindow) {
      iframeRef.current.contentWindow.postMessage(
        JSON.stringify({
          event: 'command',
          func: nextPlaying ? 'playVideo' : 'pauseVideo',
          args: [],
        }),
        '*'
      );
    } else if (videoRef.current) {
      if (nextPlaying) {
        videoRef.current.play().catch(() => {});
      } else {
        videoRef.current.pause();
      }
    }
  };

  return (
    <section id="watch-section" className="max-w-[1440px] mx-auto px-4 sm:px-6 md:px-10 lg:px-14 xl:px-16 pt-5 pb-8 scroll-mt-24">
      <div className="mb-4">
        <h2 className="font-sans font-bold text-[30px] text-neutral-900 tracking-tight leading-tight">
          Watch
        </h2>
      </div>

      {/* Single widescreen video banner */}
      <article
        onClick={handlePlayToggle}
        className="group cursor-pointer grid grid-cols-1 md:grid-cols-12 bg-black overflow-hidden shadow-xs"
      >
        {/* Left: Video Player or Thumbnail (2/3 width) */}
        <div
          className="md:col-span-8 relative aspect-[16/9] w-full overflow-hidden bg-neutral-900"
          onClick={(e) => {
            if (hasStarted && activeFeature.videoUrl) e.stopPropagation();
          }}
        >
          {hasStarted && activeFeature.videoUrl && (ytId || resolvedRumbleUrl || directVideo) ? (
            ytId ? (
              <iframe
                ref={iframeRef}
                key={ytId}
                src={`https://www.youtube.com/embed/${ytId}?autoplay=1&controls=1&rel=0&enablejsapi=1`}
                title={activeFeature.title}
                allow="autoplay; encrypted-media; picture-in-picture"
                allowFullScreen
                className="w-full h-full border-0"
              />
            ) : resolvedRumbleUrl ? (
              <iframe
                key={resolvedRumbleUrl}
                src={resolvedRumbleUrl}
                title={activeFeature.title}
                allow="autoplay; encrypted-media; picture-in-picture"
                allowFullScreen
                className="w-full h-full border-0"
              />
            ) : (
              <video
                ref={videoRef}
                key={activeFeature.videoUrl}
                src={activeFeature.videoUrl}
                controls
                autoPlay
                onPlay={() => setIsPlaying(true)}
                onPause={() => setIsPlaying(false)}
                className="w-full h-full object-cover"
              />
            )
          ) : (
            <>
              <Image
                src={activeFeature.imageUrl || '/watch-snake-macro.jpg'}
                alt={activeFeature.imageAlt || activeFeature.title}
                fill
                className="object-cover group-hover:scale-102 transition-transform duration-500"
              />
              <div className="absolute bottom-0 left-0 w-10 h-10 sm:w-11 sm:h-11 bg-black flex items-center justify-center text-white">
                <Play className="w-4 h-4 fill-white text-white ml-0.5" />
              </div>
            </>
          )}
        </div>

        {/* Right: Black content box (1/3 width) */}
        <div className="md:col-span-4 bg-black text-white p-6 sm:p-7 md:p-5 lg:p-6 xl:px-7 xl:py-8 2xl:px-7 flex flex-col justify-center items-start">
          <h3 className="font-serif font-bold text-[24px] sm:text-[28px] md:text-[21px] lg:text-[25px] xl:text-[30px] 2xl:text-[34px] text-white leading-[1.16] tracking-[-0.01em] group-hover:underline line-clamp-3">
            {activeFeature.title}
          </h3>
          {activeFeature.summary && (
            <p className="font-sans font-medium text-[15px] sm:text-[16px] md:text-[13px] lg:text-[14.5px] xl:text-[16px] 2xl:text-[17.5px] text-neutral-200 leading-[1.48] mt-3 sm:mt-4 md:mt-2.5 lg:mt-3.5 xl:mt-4 line-clamp-3 sm:line-clamp-4">
              {activeFeature.summary}
            </p>
          )}
          {!isExternalPlatform && (
            <button
              type="button"
              onClick={handlePlayToggle}
              className="border-[1.5px] border-white text-white font-sans text-[14px] sm:text-[15px] md:text-[12.5px] lg:text-[14px] xl:text-[15.5px] 2xl:text-[16.5px] font-bold px-5 py-2 md:px-4 md:py-1.5 lg:px-5 lg:py-2 xl:px-5 xl:py-2 mt-5 sm:mt-6 md:mt-3.5 lg:mt-4 xl:mt-5 hover:bg-white hover:text-black transition cursor-pointer inline-flex items-center gap-2"
            >
              {activeFeature.videoUrl ? (
                isPlaying ? (
                  <>
                    <Pause className="w-4 h-4" />
                    <span>Pause</span>
                  </>
                ) : (
                  <>
                    <Play className="w-4 h-4 fill-current" />
                    <span>Play</span>
                  </>
                )
              ) : (
                'See more'
              )}
            </button>
          )}
        </div>
      </article>
    </section>
  );
}

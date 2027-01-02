'use client';

import React, { useEffect, useState } from 'react';
import Image from 'next/image';
import { Play } from 'lucide-react';
import { recentVideosList, VideoCardItem } from '../data/bbcData';
import { Article } from '../types';
import { API_BASE_URL, resolveMediaUrl } from '../lib/api';

interface RecentVideosSectionProps {
  onVideoClick?: (video: Article & { videoUrl?: string }) => void;
  onArticleClick?: (article: Article) => void;
  onFirstSlotLoaded?: (video: Article & { videoUrl?: string }) => void;
  videos?: VideoCardItem[];
}

export default function RecentVideosSection({
  onVideoClick,
  onArticleClick,
  onFirstSlotLoaded,
  videos = recentVideosList
}: RecentVideosSectionProps) {
  const [adminSlots, setAdminSlots] = useState<any[]>([]);
  const [watchSlot, setWatchSlot] = useState<number>(1);
  const [slotOrder, setSlotOrder] = useState<number[]>([2, 3, 4, 5, 6]);

  useEffect(() => {
    fetch(`${API_BASE_URL}/shorts-reels`)
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (data?.success && Array.isArray(data.shorts)) {
          setAdminSlots(data.shorts);
          const slot1 = data.shorts.find((s: any) => Number(s.slot_number) === 1);
          if (slot1 && onFirstSlotLoaded) {
            onFirstSlotLoaded({
              id: 'short-slot-1',
              title: slot1.title || '',
              summary: slot1.subheading || '',
              category: slot1.platform || '',
              time: slot1.duration || '',
              imageUrl: slot1.thumbnail_url ? resolveMediaUrl(slot1.thumbnail_url) : '/watch-snake-macro.jpg',
              videoUrl: slot1.video_url || undefined,
              isVideo: true,
            });
          }
        }
      })
      .catch(() => {});
  }, []);

  const candidateVideos: (VideoCardItem & { videoUrl?: string })[] = [...(videos && videos.length > 0 ? videos : [])];
  if (candidateVideos.length < 5) {
    for (const fallback of recentVideosList) {
      if (!candidateVideos.some((v) => v.id === fallback.id || v.title === fallback.title)) {
        candidateVideos.push(fallback);
        if (candidateVideos.length >= 5) break;
      }
    }
  }
function formatVideoDurationLabel(raw?: string): string {
  if (!raw) return '';
  const trimmed = raw.trim();
  if (/^\d+$/.test(trimmed)) {
    const secs = Number(trimmed);
    if (secs >= 60) {
      const mins = Math.round(secs / 60);
      return `${mins} ${mins === 1 ? 'Minute' : 'Minutes'}`;
    }
    return `${secs} ${secs === 1 ? 'Second' : 'Seconds'}`;
  }
  const mmss = trimmed.match(/^(\d+):(\d{1,2})$/);
  if (mmss) {
    const mins = Number(mmss[1]);
    const secs = Number(mmss[2]);
    if (mins === 0) return `${secs} ${secs === 1 ? 'Second' : 'Seconds'}`;
    return `${mins} ${mins === 1 ? 'Minute' : 'Minutes'}`;
  }
  return trimmed;
}

  const displayedVideos = slotOrder.map((slotNum, idx) => {
    const fallback = candidateVideos[idx + 1] || candidateVideos[idx] || candidateVideos[0];
    const adminItem = adminSlots.find((s) => Number(s.slot_number) === slotNum);
    if (!adminItem) return fallback;
    const formattedDuration = formatVideoDurationLabel(adminItem.duration);
    return {
      ...fallback,
      id: `short-slot-${slotNum}`,
      title: adminItem.title || fallback.title,
      summary: adminItem.subheading || fallback.summary,
      category: adminItem.platform || fallback.category,
      time: formattedDuration || fallback.time,
      duration: formattedDuration || fallback.duration,
      imageUrl: adminItem.thumbnail_url ? resolveMediaUrl(adminItem.thumbnail_url) : fallback.imageUrl,
      videoUrl: adminItem.video_url || undefined,
      isVideo: true,
    };
  });

  return (
    <section className="max-w-[1440px] mx-auto px-4 sm:px-6 md:px-10 lg:px-14 xl:px-16 pt-3 pb-8">
      {/* 
        Header Row matching media_1794023283220_5d1dfc4e.jpg:
        "Recent Videos" title & subtitle on left, "All Videos →" on right
      */}
      <div className="mb-5 sm:mb-6">
        <div>
          <h2 className="font-sans font-bold text-[34px] sm:text-[36px] md:text-[38px] lg:text-[40px] xl:text-[42px] 2xl:text-[44px] text-neutral-950 tracking-tight leading-none">
            Recent Videos
          </h2>
          <p className="font-sans text-[15px] sm:text-[16px] lg:text-[17px] 2xl:text-[18px] text-neutral-700 mt-2">
            Watch the latest reports, analyses and exclusive coverage from our newsroom.
          </p>
        </div>
      </div>

      {/* 5 Video Cards Row */}
      <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-3 sm:gap-3.5 lg:gap-4">
        {displayedVideos.map((video, idx) => (
          <article
            key={`${video.id}-${idx}`}
            onClick={() => {
              const clickedSlot = slotOrder[idx];
              setSlotOrder((prev) => {
                const next = [...prev];
                next[idx] = watchSlot;
                return next;
              });
              setWatchSlot(clickedSlot);
              if (onVideoClick) onVideoClick(video);
              else onArticleClick?.(video);
            }}
            className="group cursor-pointer flex flex-col justify-between"
          >
            <div>
              {video.imageUrl && (
                <div className="relative aspect-[16/9] w-full overflow-hidden bg-neutral-100 mb-2">
                  <Image
                    src={video.imageUrl}
                    alt={video.imageAlt || video.title}
                    fill
                    className="object-cover group-hover:scale-105 transition-transform duration-300"
                  />
                  {/* Play Button anchored at bottom-left */}
                  <div className="absolute bottom-1.5 left-1.5 w-6 h-6 bg-black/85 flex items-center justify-center text-white">
                    <Play className="w-3 h-3 fill-white text-white ml-0.5" />
                  </div>
                  {/* Duration Badge anchored at bottom-right */}
                  {video.duration && (
                    <div className="absolute bottom-1.5 right-1.5 bg-black/85 text-white font-mono text-[10.5px] font-bold px-1.5 py-0.5 leading-none">
                      {video.duration}
                    </div>
                  )}
                </div>
              )}

              <h3 className="font-sans font-extrabold text-[19px] sm:text-[19.5px] lg:text-[17.5px] xl:text-[20.5px] 2xl:text-[22px] leading-[1.2] text-neutral-950 tracking-[-0.015em] group-hover:underline line-clamp-2 sm:line-clamp-3">
                {video.title}
              </h3>

              {video.summary && (
                <p className="font-sans font-medium text-[15px] sm:text-[15.5px] lg:text-[14px] xl:text-[15.5px] 2xl:text-[16.5px] text-neutral-700 leading-[1.38] mt-2.5 line-clamp-2 sm:line-clamp-3">
                  {video.summary}
                </p>
              )}
            </div>

            <div className="flex items-center space-x-2 font-sans text-[13px] sm:text-[13.5px] lg:text-[12px] xl:text-[13.5px] 2xl:text-[14.5px] tracking-wide mt-3.5">
              <span className="font-bold text-neutral-800">{video.category}</span>
              <span className="text-neutral-400">|</span>
              <span className="font-medium text-neutral-600">{video.time}</span>
            </div>
          </article>
        ))}
      </div>
    </section>
  );
}

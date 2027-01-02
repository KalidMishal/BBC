'use client';

import React, { createContext, useContext, useState, useRef, useEffect, useCallback } from 'react';
import { useRouter, usePathname } from 'next/navigation';
import { Play, Pause, ChevronDown, ChevronUp, X, ArrowLeft, AudioLines, SkipBack, SkipForward } from 'lucide-react';
import type { PodcastItem } from '../types';

interface PodcastPlayerContextValue {
  activePodcast: PodcastItem | null;
  isPlaying: boolean;
  playPodcast: (podcast: PodcastItem, list?: PodcastItem[]) => void;
  closePlayer: () => void;
}

const PodcastPlayerContext = createContext<PodcastPlayerContextValue>({
  activePodcast: null,
  isPlaying: false,
  playPodcast: () => {},
  closePlayer: () => {},
});

export function usePodcastPlayer() {
  return useContext(PodcastPlayerContext);
}

function getPodcastEmbedUrl(url?: string): { type: 'spotify' | 'apple' | 'audio'; src: string } | null {
  if (!url) return null;
  const trimmed = url.trim();
  if (!trimmed) return null;
  if (trimmed.includes('open.spotify.com/')) {
    const embedSrc = trimmed.includes('open.spotify.com/embed/')
      ? trimmed
      : trimmed.replace('open.spotify.com/', 'open.spotify.com/embed/');
    return { type: 'spotify', src: embedSrc };
  }
  if (trimmed.includes('podcasts.apple.com/')) {
    const embedSrc = trimmed.includes('embed.podcasts.apple.com/')
      ? trimmed
      : trimmed.replace('podcasts.apple.com/', 'embed.podcasts.apple.com/');
    return { type: 'apple', src: embedSrc };
  }
  return { type: 'audio', src: trimmed };
}

function formatTime(secs: number): string {
  if (!Number.isFinite(secs) || secs < 0) return '0:00';
  const m = Math.floor(secs / 60);
  const s = Math.floor(secs % 60);
  return `${m}:${String(s).padStart(2, '0')}`;
}

export function PodcastPlayerProvider({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const [activePodcast, setActivePodcast] = useState<PodcastItem | null>(null);
  const [playlist, setPlaylist] = useState<PodcastItem[]>([]);
  const [sourcePath, setSourcePath] = useState<string>('/');
  const [isPlaying, setIsPlaying] = useState(false);
  const [isMinimized, setIsMinimized] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const iframeRef = useRef<HTMLIFrameElement | null>(null);
  const pendingScrollRef = useRef<boolean>(false);

  // Draggable position for minimized bubble (bottom-right default)
  const [bubblePos, setBubblePos] = useState<{ x: number; y: number } | null>(null);
  const dragRef = useRef<{
    dragging: boolean;
    moved: boolean;
    startX: number;
    startY: number;
    origX: number;
    origY: number;
  }>({ dragging: false, moved: false, startX: 0, startY: 0, origX: 0, origY: 0 });

  const playPodcast = useCallback(
    (podcast: PodcastItem, list?: PodcastItem[]) => {
      if (list && list.length > 0) {
        setPlaylist(list);
      }
      if (activePodcast?.id === podcast.id) {
        if (audioRef.current) {
          if (isPlaying) {
            audioRef.current.pause();
            setIsPlaying(false);
          } else {
            audioRef.current.play().catch(() => {});
            setIsPlaying(true);
          }
        }
        return;
      }

      const currentUrl =
        typeof window !== 'undefined'
          ? `${window.location.pathname}${window.location.search}`
          : pathname || '/';
      setSourcePath(currentUrl);
      setActivePodcast(podcast);
      setCurrentTime(0);
      setDuration(0);
      setIsPlaying(true);
      setIsMinimized(false);
    },
    [activePodcast?.id, isPlaying, pathname]
  );

  const closePlayer = useCallback(() => {
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current.src = '';
    }
    setActivePodcast(null);
    setIsPlaying(false);
    setCurrentTime(0);
    setDuration(0);
  }, []);

  useEffect(() => {
    if (!activePodcast || !audioRef.current) return;
    const audio = audioRef.current;
    const rawUrl = (activePodcast as PodcastItem & { audioUrl?: string }).audioUrl || '';
    const embed = getPodcastEmbedUrl(rawUrl);
    if (embed?.type === 'audio' && embed.src) {
      audio.src = embed.src;
      audio.play().catch(() => {
        setIsPlaying(false);
      });
    } else {
      audio.pause();
      audio.src = '';
    }
  }, [activePodcast]);

  const togglePlayPause = () => {
    if (isIframeEmbed) {
      if (activeEmbed?.type === 'spotify' && iframeRef.current?.contentWindow) {
        const nextPlaying = !isPlaying;
        iframeRef.current.contentWindow.postMessage(
          { command: nextPlaying ? 'play' : 'pause' },
          '*'
        );
        setIsPlaying(nextPlaying);
      } else {
        setIsPlaying((prev) => !prev);
      }
      return;
    }
    if (!audioRef.current) return;
    if (isPlaying) {
      audioRef.current.pause();
      setIsPlaying(false);
    } else {
      audioRef.current.play().catch(() => {});
      setIsPlaying(true);
    }
  };

  const handleSeek = (e: React.ChangeEvent<HTMLInputElement>) => {
    const val = Number(e.target.value);
    if (audioRef.current && Number.isFinite(val)) {
      audioRef.current.currentTime = val;
      setCurrentTime(val);
    }
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if ((e.target as HTMLElement).closest('[data-expand-btn]')) return;
    const rect = e.currentTarget.getBoundingClientRect();
    dragRef.current = {
      dragging: true,
      moved: false,
      startX: e.clientX,
      startY: e.clientY,
      origX: rect.left,
      origY: rect.top,
    };
    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!dragRef.current.dragging) return;
    const dx = e.clientX - dragRef.current.startX;
    const dy = e.clientY - dragRef.current.startY;
    if (Math.abs(dx) > 4 || Math.abs(dy) > 4) {
      dragRef.current.moved = true;
    }
    const maxX = window.innerWidth - 64;
    const maxY = window.innerHeight - 64;
    setBubblePos({
      x: Math.max(8, Math.min(maxX, dragRef.current.origX + dx)),
      y: Math.max(8, Math.min(maxY, dragRef.current.origY + dy)),
    });
  };

  const handlePointerUp = () => {
    const wasMoved = dragRef.current.moved;
    dragRef.current.dragging = false;
    dragRef.current.moved = false;
    if (!wasMoved) {
      setIsMinimized(false);
    }
  };

  useEffect(() => {
    if (!pendingScrollRef.current) return;
    let attempts = 0;
    const tryScroll = () => {
      const el = document.getElementById('listen-now-section');
      if (el) {
        pendingScrollRef.current = false;
        el.scrollIntoView({ behavior: 'smooth', block: 'start' });
      } else if (attempts < 20) {
        attempts += 1;
        setTimeout(tryScroll, 150);
      } else {
        pendingScrollRef.current = false;
      }
    };
    const timer = setTimeout(tryScroll, 100);
    return () => clearTimeout(timer);
  }, [pathname]);

  const progressPct = duration > 0 ? Math.min(100, (currentTime / duration) * 100) : 0;
  const activeEmbed = getPodcastEmbedUrl(
    (activePodcast as (PodcastItem & { audioUrl?: string }) | null)?.audioUrl
  );
  const isIframeEmbed = activeEmbed?.type === 'spotify' || activeEmbed?.type === 'apple';

  const currentIndex = activePodcast ? playlist.findIndex((p) => p.id === activePodcast.id) : -1;
  const hasPrev = currentIndex > 0;
  const hasNext = currentIndex >= 0 && currentIndex < playlist.length - 1;

  const handlePrev = () => {
    if (!hasPrev) return;
    const prev = playlist[currentIndex - 1];
    setActivePodcast(prev);
    setCurrentTime(0);
    setDuration(0);
    setIsPlaying(true);
  };

  const handleNext = () => {
    if (!hasNext) return;
    const next = playlist[currentIndex + 1];
    setActivePodcast(next);
    setCurrentTime(0);
    setDuration(0);
    setIsPlaying(true);
  };

  return (
    <PodcastPlayerContext.Provider value={{ activePodcast, isPlaying, playPodcast, closePlayer }}>
      {children}

      <audio
        ref={audioRef}
        onTimeUpdate={() => setCurrentTime(audioRef.current?.currentTime || 0)}
        onLoadedMetadata={() => setDuration(audioRef.current?.duration || 0)}
        onEnded={() => setIsPlaying(false)}
        className="hidden"
      />

      {activePodcast && (
        <div
          className={`fixed bottom-4 left-1/2 -translate-x-1/2 z-[95] w-[calc(100%-24px)] max-w-[540px] flex flex-col items-center transition-all duration-200 ${
            isMinimized ? 'opacity-0 pointer-events-none translate-y-4 invisible' : 'pointer-events-none'
          }`}
        >
          {/* Back to Podcast pill */}
          <button
            type="button"
            onClick={() => {
              const target = sourcePath || '/#listen-now-section';
              const targetBase = target.split('#')[0];
              if (typeof window !== 'undefined' && `${window.location.pathname}${window.location.search}` === targetBase) {
                document.getElementById('listen-now-section')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
              } else {
                pendingScrollRef.current = true;
                router.push(target);
              }
            }}
            className="pointer-events-auto mb-[-10px] z-10 inline-flex items-center gap-1.5 rounded-full bg-[#0d4a75] hover:bg-[#093657] text-white px-4 py-1 text-[11px] font-semibold shadow-md border border-white/20 transition-colors cursor-pointer"
          >
            <ArrowLeft className="w-3 h-3" />
            <span>Back to Podcast</span>
          </button>

          {/* Compact Floating Player Card */}
          <div className="pointer-events-auto w-full bg-white/95 backdrop-blur-md rounded-2xl shadow-[0_8px_30px_rgba(0,0,0,0.18)] border border-gray-200 px-4 pt-4 pb-3">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-blue-50 text-[#0d4a75] flex items-center justify-center shrink-0">
                <AudioLines className="w-5 h-5" />
              </div>

              <div className="min-w-0 flex-1">
                <div className="text-[10px] font-bold uppercase tracking-wider text-[#0d4a75] truncate">
                  {(activePodcast as PodcastItem & { platform?: string }).platform || 'WSN AUDIO'} &bull; PODCAST
                </div>
                <div className="text-sm font-semibold text-[#141414] truncate">
                  {activePodcast.title}
                </div>
              </div>

              <div className="flex items-center gap-1 shrink-0">
                <button
                  type="button"
                  onClick={handlePrev}
                  disabled={!hasPrev}
                  aria-label="Previous podcast"
                  className="w-8 h-8 rounded-full hover:bg-gray-100 disabled:opacity-30 text-neutral-700 flex items-center justify-center transition-colors cursor-pointer disabled:cursor-not-allowed"
                >
                  <SkipBack className="w-4 h-4" />
                </button>
                {!isIframeEmbed && (
                  <button
                    type="button"
                    onClick={togglePlayPause}
                    aria-label={isPlaying ? 'Pause' : 'Play'}
                    className="w-10 h-10 rounded-full bg-[#0d4a75] hover:bg-[#093657] text-white flex items-center justify-center shadow transition-colors cursor-pointer"
                  >
                    {isPlaying ? (
                      <Pause className="w-4 h-4 fill-white" />
                    ) : (
                      <Play className="w-4 h-4 fill-white ml-0.5" />
                    )}
                  </button>
                )}
                <button
                  type="button"
                  onClick={handleNext}
                  disabled={!hasNext}
                  aria-label="Next podcast"
                  className="w-8 h-8 rounded-full hover:bg-gray-100 disabled:opacity-30 text-neutral-700 flex items-center justify-center transition-colors cursor-pointer disabled:cursor-not-allowed"
                >
                  <SkipForward className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => setIsMinimized(true)}
                  aria-label="Minimize player"
                  className="w-8 h-8 rounded-full hover:bg-gray-100 text-neutral-500 flex items-center justify-center transition-colors cursor-pointer"
                >
                  <ChevronDown className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={closePlayer}
                  aria-label="Close player"
                  className="w-8 h-8 rounded-full hover:bg-gray-100 text-neutral-500 flex items-center justify-center transition-colors cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Embed Player (Spotify / Apple Podcasts) or Audio Progress Bar */}
            {isIframeEmbed && activeEmbed ? (
              <div className="mt-2.5 overflow-hidden rounded-xl border border-gray-200">
                <iframe
                  ref={iframeRef}
                  src={activeEmbed.src}
                  width="100%"
                  height={activeEmbed.type === 'spotify' ? 80 : 120}
                  allow="autoplay *; encrypted-media *; fullscreen *; clipboard-write"
                  sandbox="allow-forms allow-same-origin allow-scripts allow-storage-access-by-user-activation"
                  className="w-full border-0 block"
                  title={activePodcast.title}
                />
              </div>
            ) : (
              <div className="mt-2.5 flex items-center gap-2.5">
                <span className="text-[10px] font-mono text-neutral-500 w-8 text-right shrink-0">
                  {formatTime(currentTime)}
                </span>
                <input
                  type="range"
                  min={0}
                  max={duration || 100}
                  value={currentTime}
                  onChange={handleSeek}
                  className="w-full h-1.5 accent-[#0d4a75] cursor-pointer rounded-full"
                  style={{
                    background: `linear-gradient(to right, #0d4a75 ${progressPct}%, #e5e7eb ${progressPct}%)`,
                  }}
                />
                <span className="text-[10px] font-mono text-neutral-500 w-8 shrink-0">
                  {duration > 0 ? formatTime(duration) : activePodcast.episodeDuration || '0:00'}
                </span>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Minimized Draggable Round Bubble */}
      {activePodcast && isMinimized && (
        <div
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          style={
            bubblePos
              ? { left: `${bubblePos.x}px`, top: `${bubblePos.y}px` }
              : { right: '20px', bottom: '20px' }
          }
          className="fixed z-[95] select-none touch-none cursor-grab active:cursor-grabbing"
        >
          <div
            className={`relative w-14 h-14 rounded-full bg-[#0d4a75] text-white shadow-[0_6px_20px_rgba(13,74,117,0.45)] border-2 border-white flex items-center justify-center transition-all ${
              isPlaying ? 'ring-8 ring-[#0d4a75]/25' : ''
            }`}
          >
            <button
              type="button"
              aria-label="Expand player"
              className="w-full h-full rounded-full flex items-center justify-center cursor-pointer"
            >
              {isPlaying ? (
                <span className="flex items-end gap-[3px] h-5" aria-hidden="true">
                  <span className="w-[3px] bg-white rounded-full animate-bounce h-4" style={{ animationDelay: '0ms', animationDuration: '700ms' }} />
                  <span className="w-[3px] bg-white rounded-full animate-bounce h-2.5" style={{ animationDelay: '150ms', animationDuration: '650ms' }} />
                  <span className="w-[3px] bg-white rounded-full animate-bounce h-5" style={{ animationDelay: '300ms', animationDuration: '750ms' }} />
                  <span className="w-[3px] bg-white rounded-full animate-bounce h-3" style={{ animationDelay: '450ms', animationDuration: '600ms' }} />
                </span>
              ) : (
                <Play className="w-5 h-5 fill-white ml-0.5" />
              )}
            </button>
            <button
              type="button"
              data-expand-btn="true"
              onClick={(e) => {
                e.stopPropagation();
                setIsMinimized(false);
              }}
              aria-label="Expand player"
              className="absolute -top-1 -right-1 w-6 h-6 rounded-full bg-white text-[#0d4a75] shadow border border-gray-200 flex items-center justify-center hover:bg-gray-50 cursor-pointer"
            >
              <ChevronUp className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      )}
    </PodcastPlayerContext.Provider>
  );
}

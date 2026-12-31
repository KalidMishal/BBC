'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import BrandLogo from './BrandLogo';
import { API_BASE_URL, resolveMediaUrl } from '../lib/api';

interface ActiveAd {
  slot_id: string;
  image_url: string;
  target_type: 'external' | 'internal';
  target_url?: string | null;
  internal_article_slug?: string | null;
}

let cachedActiveAdsPromise: Promise<ActiveAd[]> | null = null;
function loadActiveAds(): Promise<ActiveAd[]> {
  if (!cachedActiveAdsPromise) {
    cachedActiveAdsPromise = fetch(`${API_BASE_URL}/ads/active`)
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => (data?.success && Array.isArray(data.ads) ? data.ads : []))
      .catch(() => []);
  }
  return cachedActiveAdsPromise;
}

interface AdBannerProps {
  slotId?: string;
  type?: 'placeholder' | 'billboard' | 'bbc-app' | 'midterm' | 'britbox' | 'leaderboard' | 'compact';
  width?: number;
  height?: number;
  sizeText?: string;
  title?: string;
  subtitle?: string;
  ctaText?: string;
}

export default function AdBanner({
  slotId,
  type = 'placeholder',
  width = 1000,
  height = 350,
  sizeText = "1000 x 350",
  title = "Discover the best of British culture, history, and storytelling",
  subtitle = "Stream thousands of hours of acclaimed BBC dramas, comedies, and factual series.",
  ctaText = "Explore Now"
}: AdBannerProps) {
  const [activeAd, setActiveAd] = useState<ActiveAd | null>(null);

  useEffect(() => {
    if (!slotId) return;
    let mounted = true;
    loadActiveAds().then((ads) => {
      if (!mounted) return;
      const found = ads.find((a) => a.slot_id === slotId) || null;
      setActiveAd(found);
    });
    return () => {
      mounted = false;
    };
  }, [slotId]);

  if ((type === 'placeholder' || type === 'billboard' || type === 'bbc-app') && activeAd?.image_url) {
    const imgSrc = resolveMediaUrl(activeAd.image_url);
    const href =
      activeAd.target_type === 'internal' && activeAd.internal_article_slug
        ? `/news/articles/${encodeURIComponent(activeAd.internal_article_slug)}`
        : activeAd.target_url || '#';
    const isExternal = activeAd.target_type !== 'internal' && Boolean(activeAd.target_url);

    const imgEl = (
      <div
        style={{ width: `${width}px`, maxWidth: 'calc(100vw - 84px)' }}
        className="h-[200px] sm:h-[260px] md:h-[320px] lg:h-[350px] bg-[#f9f9f9] border border-[#e8e8e8] overflow-hidden flex items-center justify-center"
      >
        <img
          src={imgSrc}
          alt="Advertisement"
          className="w-full h-full object-cover"
        />
      </div>
    );

    return (
      <div className="w-full bg-white py-6 sm:py-8 overflow-x-hidden">
        <div className="max-w-[1440px] mx-auto px-4 sm:px-6 md:px-10 lg:px-14 xl:px-16 flex items-center justify-center">
          <div className="relative inline-flex items-center justify-center max-w-full">
            <div className="absolute right-full top-1/2 -translate-y-1/2 mr-4 sm:mr-5 flex items-center justify-center pointer-events-none select-none">
              <span className="text-[9px] sm:text-[10px] font-sans font-medium uppercase tracking-[0.2em] text-[#7e7e7e] -rotate-90 whitespace-nowrap">
                ADVERTISEMENT
              </span>
            </div>
            {href === '#' ? (
              imgEl
            ) : isExternal ? (
              <a href={href} target="_blank" rel="noopener noreferrer" className="block">
                {imgEl}
              </a>
            ) : (
              <Link href={href} target="_blank" rel="noopener noreferrer" className="block">
                {imgEl}
              </Link>
            )}
          </div>
        </div>
      </div>
    );
  }

  // Advertisement Banner Box matching Image (Placeholder box with vertical label outside the box and center size text)
  if (type === 'placeholder' || type === 'billboard' || type === 'bbc-app') {
    const displayText = sizeText || `${width} x ${height}`;
    return (
      <div className="w-full bg-white py-6 sm:py-8 overflow-x-hidden">
        <div className="max-w-[1440px] mx-auto px-4 sm:px-6 md:px-10 lg:px-14 xl:px-16 flex items-center justify-center">
          {/* Centered Banner Wrapper with outer Advertisement label */}
          <div className="relative inline-flex items-center justify-center max-w-full">
            {/* Left Vertical Advertisement Label OUTSIDE the box matching reference image */}
            <div className="absolute right-full top-1/2 -translate-y-1/2 mr-4 sm:mr-5 flex items-center justify-center pointer-events-none select-none">
              <span className="text-[9px] sm:text-[10px] font-sans font-medium uppercase tracking-[0.2em] text-[#7e7e7e] -rotate-90 whitespace-nowrap">
                ADVERTISEMENT
              </span>
            </div>

            {/* Banner Box with exact #f9f9f9 background, #e8e8e8 border, and center size text */}
            <div
              style={{ width: `${width}px`, maxWidth: 'calc(100vw - 84px)' }}
              className="h-[200px] sm:h-[260px] md:h-[320px] lg:h-[350px] bg-[#f9f9f9] border border-[#e8e8e8] flex items-center justify-center select-none"
            >
              <span className="text-xl sm:text-2xl font-sans font-medium text-[#767676] tracking-wide">
                {displayText}
              </span>
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (type === 'midterm') {
    return (
      <div className="w-full my-6 max-w-[1440px] mx-auto px-4 sm:px-6 md:px-10 lg:px-14 xl:px-16">
        <div className="text-[10px] tracking-wider uppercase text-neutral-400 font-semibold text-center mb-1">
          Advertisement
        </div>
        <div className="bg-gradient-to-r from-purple-900 via-indigo-900 to-slate-900 rounded-sm text-white p-4 sm:p-6 flex flex-col md:flex-row items-center justify-between shadow-sm">
          <div className="flex items-center space-x-4 mb-4 md:mb-0">
            <div className="w-12 h-12 bg-purple-700/60 rounded flex items-center justify-center font-bold text-xl border border-purple-400/30">
              26
            </div>
            <div>
              <div className="flex items-center space-x-2">
                <span className="bg-red-600 text-white text-[10px] font-bold px-2 py-0.5 rounded tracking-wide">
                  SPECIAL REPORT
                </span>
                <span className="text-xs uppercase tracking-wider text-purple-200 font-medium">
                  US MIDTERM ELECTIONS 2026
                </span>
              </div>
              <h3 className="text-lg sm:text-xl font-bold mt-1 text-white">
                Live results, key senate battles & race-by-race balance of power
              </h3>
            </div>
          </div>
          <button className="bg-white hover:bg-neutral-100 text-purple-950 font-bold px-5 py-2 text-sm rounded shadow transition cursor-pointer whitespace-nowrap">
            Follow Live Updates
          </button>
        </div>
      </div>
    );
  }

  if (type === 'britbox') {
    return (
      <div className="w-full my-6 max-w-[1440px] mx-auto px-4 sm:px-6 md:px-10 lg:px-14 xl:px-16">
        <div className="text-[10px] tracking-wider uppercase text-neutral-400 font-semibold text-center mb-1">
          Advertisement
        </div>
        <div className="bg-gradient-to-r from-slate-900 via-blue-950 to-neutral-900 text-white p-4 sm:p-5 flex flex-col sm:flex-row items-center justify-between border-t-2 border-sky-400">
          <div className="flex items-center space-x-4 mb-3 sm:mb-0">
            <div className="px-3 py-1 bg-white text-blue-950 font-black text-lg tracking-tight rounded-sm">
              britbox
            </div>
            <div>
              <h4 className="font-bold text-sm sm:text-base">Stream the biggest British mysteries & prestige dramas</h4>
              <p className="text-xs text-neutral-300">Start your 7-day free trial. Cancel anytime.</p>
            </div>
          </div>
          <button className="bg-sky-400 hover:bg-sky-300 text-slate-950 font-bold px-4 py-1.5 text-xs sm:text-sm rounded transition cursor-pointer">
            Start Free Trial
          </button>
        </div>
      </div>
    );
  }

  // Default Top Leaderboard / Shop banner
  return (
    <div className="w-full bg-[#fbf9f4] border-b border-neutral-200 py-3">
      <div className="max-w-[1440px] mx-auto px-4 sm:px-6 md:px-10 lg:px-14 xl:px-16 flex flex-col md:flex-row items-center justify-between">
        <div className="flex items-center space-x-3 mb-2 md:mb-0 text-center md:text-left">
          <BrandLogo mainClassName="h-6 sm:h-7" />
          <div>
            <p className="text-xs font-semibold text-neutral-900">{title}</p>
            <p className="text-[11px] text-neutral-500 hidden sm:block">{subtitle}</p>
          </div>
        </div>
        <div className="flex items-center space-x-3">
          <span className="text-[9px] uppercase tracking-wider text-neutral-400 font-medium">AD</span>
          <button className="bg-neutral-900 hover:bg-black text-white text-xs font-bold px-3.5 py-1.5 rounded transition cursor-pointer">
            {ctaText}
          </button>
        </div>
      </div>
    </div>
  );
}

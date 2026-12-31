'use client';

import React, { useEffect, useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { API_BASE_URL, resolveMediaUrl } from '../lib/api';

interface ActiveSidebarAd {
  slot_id: string;
  image_url: string;
  target_type: 'external' | 'internal';
  target_url?: string | null;
  internal_article_slug?: string | null;
}

const SIDEBAR_ADS = [
  {
    id: 'sb-1',
    title: 'Robotics and Artificial Intelligence. Discover the trends.',
    source: 'MarketViews',
    imageUrl: '/sidebar-ad-1.jpg',
  },
  {
    id: 'sb-2',
    title: 'Uncover the latest trends in retirement planning strategies.',
    source: 'MarketViews',
    imageUrl: '/sidebar-ad-2.jpg',
  },
  {
    id: 'sb-3',
    title: 'What are the latest AI trends currently being talked about?',
    source: 'MarketViews',
    imageUrl: '/sidebar-ad-3.jpg',
  },
  {
    id: 'sb-4',
    title: 'Discover the latest finance insights from global experts.',
    source: 'MarketViews',
    imageUrl: '/sidebar-ad-4.jpg',
  },
];

export default function ArticleSidebarAds({
  slotId = 'article-banner-1',
  hideLinks = false,
}: {
  slotId?: string;
  hideLinks?: boolean;
}) {
  const [activeAd, setActiveAd] = useState<ActiveSidebarAd | null>(null);

  useEffect(() => {
    let mounted = true;
    fetch(`${API_BASE_URL}/ads/active`)
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (!mounted || !data?.success || !Array.isArray(data.ads)) return;
        const found = data.ads.find((a: ActiveSidebarAd) => a.slot_id === slotId) || null;
        setActiveAd(found);
      })
      .catch(() => { });
    return () => {
      mounted = false;
    };
  }, [slotId]);

  const adHref =
    activeAd?.target_type === 'internal' && activeAd.internal_article_slug
      ? `/news/articles/${encodeURIComponent(activeAd.internal_article_slug)}`
      : activeAd?.target_url || '#';
  const isExternal = activeAd?.target_type !== 'internal' && Boolean(activeAd?.target_url);

  return (
    <aside className="lg:col-span-4 flex flex-col space-y-6 w-full lg:sticky lg:top-24 lg:self-start">
      {activeAd?.image_url ? (
        <div className="w-full border border-[#ebebeb] bg-[#f9f9f9] h-[250px] overflow-hidden">
          {adHref === '#' ? (
            <img
              src={resolveMediaUrl(activeAd.image_url)}
              alt="Advertisement"
              className="w-full h-full object-cover"
            />
          ) : isExternal ? (
            <a href={adHref} target="_blank" rel="noopener noreferrer" className="block w-full h-full">
              <img
                src={resolveMediaUrl(activeAd.image_url)}
                alt="Advertisement"
                className="w-full h-full object-cover"
              />
            </a>
          ) : (
            <Link href={adHref} target="_blank" rel="noopener noreferrer" className="block w-full h-full">
              <img
                src={resolveMediaUrl(activeAd.image_url)}
                alt="Advertisement"
                className="w-full h-full object-cover"
              />
            </Link>
          )}
        </div>
      ) : (
        <div className="w-full bg-[#f9f9f9] border border-[#ebebeb] h-[250px] flex items-center justify-center select-none">
          <span className="text-sm font-sans font-medium text-[#767676] tracking-wide">
            300 x 250
          </span>
        </div>
      )}
    </aside>
  );
}

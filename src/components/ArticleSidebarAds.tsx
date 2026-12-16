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
}: {
  slotId?: string;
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
      .catch(() => {});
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
    <aside className="lg:col-span-4 flex flex-col space-y-6 w-full">
      <div className="border-t border-neutral-200 pt-2">
        <div className="text-[10px] font-sans font-medium uppercase tracking-[0.2em] text-[#7e7e7e] text-right mb-3">
          ADVERTISEMENT
        </div>

        {activeAd?.image_url && (
          <div className="mb-5 flex justify-center lg:justify-end">
            <div className="w-[300px] h-[250px] border border-neutral-200 bg-neutral-50 overflow-hidden">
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
                <Link href={adHref} className="block w-full h-full">
                  <img
                    src={resolveMediaUrl(activeAd.image_url)}
                    alt="Advertisement"
                    className="w-full h-full object-cover"
                  />
                </Link>
              )}
            </div>
          </div>
        )}

        <div className="flex flex-col divide-y divide-neutral-200">
          {SIDEBAR_ADS.map((ad) => (
            <div
              key={ad.id}
              className="py-3 first:pt-0 last:pb-0 flex items-start space-x-3 cursor-pointer group"
            >
              <div className="relative w-16 h-12 flex-shrink-0 bg-neutral-100 overflow-hidden rounded-xs">
                <Image
                  src={ad.imageUrl}
                  alt={ad.title}
                  fill
                  className="object-cover group-hover:scale-105 transition-transform duration-300"
                />
              </div>
              <div className="flex-1">
                <h4 className="font-sans font-bold text-xs text-neutral-900 group-hover:underline leading-tight line-clamp-2">
                  {ad.title}
                </h4>
                <span className="font-sans text-[10.5px] text-neutral-500 mt-1 block">
                  {ad.source}
                </span>
              </div>
            </div>
          ))}
        </div>
      </div>

      <div className="w-full bg-[#f9f9f9] border border-[#ebebeb] h-[250px] flex items-center justify-center select-none">
        <span className="text-sm font-sans font-medium text-[#767676] tracking-wide">
          300 x 250
        </span>
      </div>
    </aside>
  );
}

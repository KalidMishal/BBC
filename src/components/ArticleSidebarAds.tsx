'use client';

import React from 'react';
import Image from 'next/image';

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

export default function ArticleSidebarAds() {
  return (
    <aside className="lg:col-span-4 flex flex-col space-y-6 w-full">
      <div className="border-t border-neutral-200 pt-2">
        <div className="text-[10px] font-sans font-medium uppercase tracking-[0.2em] text-[#7e7e7e] text-right mb-3">
          ADVERTISEMENT
        </div>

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

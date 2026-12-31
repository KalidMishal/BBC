'use client';

import React, { useState } from 'react';
import Image from 'next/image';
import {
  moreNewsVanessa,
  moreNewsBurnham,
  moreNewsSideList
} from '../data/bbcData';
import { Article } from '../types';

interface MoreNewsSectionProps {
  onArticleClick?: (article: Article) => void;
  onVideoClick?: (article: Article) => void;
  featuredStory?: Article;
  bottomStory?: Article;
  sideArticles?: Article[];
  tabArticles?: Record<string, Article[]>;
}

const filterTabs = ['All', 'World', 'Business', 'Technology', 'Health'];

export default function MoreNewsSection({
  onArticleClick,
  featuredStory = moreNewsVanessa,
  bottomStory = moreNewsBurnham,
  sideArticles = moreNewsSideList,
  tabArticles
}: MoreNewsSectionProps) {
  const [activeTab, setActiveTab] = useState('All');

  const allFallbacks: Article[] = [moreNewsVanessa, moreNewsBurnham, ...moreNewsSideList];

  let resolvedFeatured: Article;
  let resolvedBottom: Article;
  let displayedSideArticles: Article[];

  if (activeTab === 'All') {
    resolvedFeatured = featuredStory || moreNewsVanessa;
    resolvedBottom = bottomStory || moreNewsBurnham;
    const candidateSide: Article[] = [...(sideArticles && sideArticles.length > 0 ? sideArticles : [])];
    if (candidateSide.length < 4) {
      for (const fallback of moreNewsSideList) {
        if (
          fallback.id !== resolvedFeatured.id &&
          fallback.title !== resolvedFeatured.title &&
          fallback.id !== resolvedBottom.id &&
          fallback.title !== resolvedBottom.title &&
          !candidateSide.some((a) => a.id === fallback.id || a.title === fallback.title)
        ) {
          candidateSide.push(fallback);
          if (candidateSide.length >= 4) break;
        }
      }
    }
    displayedSideArticles = candidateSide.slice(0, 4);
  } else {
    const tabList: Article[] = [...(tabArticles?.[activeTab] || [])];
    if (tabList.length < 6) {
      for (const fallback of allFallbacks) {
        if (!tabList.some((a) => a.id === fallback.id || a.title === fallback.title)) {
          tabList.push(fallback);
          if (tabList.length >= 6) break;
        }
      }
    }
    resolvedFeatured = tabList[0] || moreNewsVanessa;
    resolvedBottom = tabList[1] || moreNewsBurnham;
    displayedSideArticles = tabList.slice(2, 6);
  }

  return (
    <section className="max-w-[1440px] mx-auto px-4 sm:px-6 md:px-10 lg:px-14 xl:px-16 pt-5 pb-8">
      {/* 
        Header Row:
        "More News" on left, Category Tabs (All, World, Business, Technology, Health) on right
      */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between pb-2 mb-7 sm:mb-8 gap-4">
        <h2 className="font-sans font-bold text-[28px] md:text-[32px] xl:text-[36px] 2xl:text-[40px] text-neutral-950 tracking-tight leading-none">
          More News
        </h2>

        <div className="flex items-center space-x-6 sm:space-x-8 xl:space-x-10 text-[13.5px] sm:text-[15px] xl:text-[16.5px] 2xl:text-[18px] font-sans">
          {filterTabs.map((tab) => {
            const isActive = activeTab === tab;
            return (
              <button
                key={tab}
                onClick={() => setActiveTab(tab)}
                className={`transition cursor-pointer relative pb-1 ${
                  isActive
                    ? 'font-bold text-neutral-950 after:absolute after:bottom-[-4px] after:left-0 after:right-0 after:h-[3px] after:bg-neutral-950'
                    : 'font-normal text-neutral-600 hover:text-black hover:underline'
                }`}
              >
                {tab}
              </button>
            );
          })}
        </div>
      </div>

      {/* 
        Two-Column Grid matching media_1794187641879_515e7985.jpg:
        Left Column (~61% on wide screens): Vanessa Trump White House card + Burnham Indepth card
        Right Column (~35% on wide screens): 4 stacked horizontal news items
      */}
      <div className="grid grid-cols-1 lg:grid-cols-[1.5fr_1fr] xl:grid-cols-[1.58fr_1fr] 2xl:grid-cols-[1.64fr_1fr] justify-between gap-8 lg:gap-10 xl:gap-12 2xl:gap-14 items-start">
        
        {/* Left Column */}
        <div className="flex flex-col space-y-6 sm:space-y-6 2xl:space-y-7">
          
          {/* Top Card: Vanessa Trump White House Side-by-Side */}
          <article
            onClick={() => onArticleClick?.(resolvedFeatured)}
            className="group cursor-pointer flex flex-col sm:flex-row gap-5 sm:gap-6 2xl:gap-7 items-start"
          >
            {resolvedFeatured.imageUrl && (
              <div className="w-full sm:w-[320px] md:w-[350px] lg:w-[370px] xl:w-[400px] 2xl:w-[495px] aspect-[8/7] relative overflow-hidden bg-neutral-100 shrink-0">
                <Image
                  src={resolvedFeatured.imageUrl}
                  alt={resolvedFeatured.imageAlt || resolvedFeatured.title}
                  fill
                  className="object-cover group-hover:scale-105 transition-transform duration-300"
                />
              </div>
            )}

            <div className="flex flex-col justify-start pt-0.5">
              <div className="font-sans font-extrabold text-[14.5px] sm:text-[15.5px] xl:text-[16px] 2xl:text-[17px] text-neutral-600 uppercase tracking-wider mb-2.5">
                {resolvedFeatured.category}
              </div>
              <h3 className="font-sans font-bold text-[22px] sm:text-[24px] lg:text-[25px] xl:text-[27px] 2xl:text-[31px] leading-[1.15] text-neutral-950 group-hover:underline max-w-[415px] line-clamp-4">
                {resolvedFeatured.title}
              </h3>
              {resolvedFeatured.summary && (
                <p className="font-sans text-[15.5px] sm:text-[16.5px] xl:text-[17.5px] 2xl:text-[19px] text-neutral-600 leading-[1.55] font-normal mt-4 max-w-[365px] xl:max-w-[355px] 2xl:max-w-[375px] line-clamp-5">
                  {resolvedFeatured.summary}
                </p>
              )}
              <div className="flex items-center space-x-2.5 font-sans font-bold text-[12.5px] sm:text-[13.5px] 2xl:text-[14.5px] text-neutral-500 uppercase tracking-wide mt-5">
                <span>{resolvedFeatured.time}</span>
                <span>|</span>
                <span className="text-neutral-600">
                  {resolvedFeatured.readDuration ? `${resolvedFeatured.readDuration} min read` : '4 min read'}
                </span>
              </div>
            </div>
          </article>

          {/* Bottom Card: Andy Burnham InDepth Card in light grey container */}
          <article
            onClick={() => onArticleClick?.(resolvedBottom)}
            className="group cursor-pointer flex flex-col sm:flex-row gap-5 sm:gap-6 2xl:gap-7 items-stretch bg-[#f7f7f7] transition hover:bg-[#efefef]"
          >
            {resolvedBottom.imageUrl && (
              <div className="w-full sm:w-[320px] md:w-[350px] lg:w-[370px] xl:w-[400px] 2xl:w-[495px] aspect-[2/1] relative overflow-hidden bg-[#f7f7f7] shrink-0">
                <Image
                  src={resolvedBottom.imageUrl}
                  alt={resolvedBottom.imageAlt || resolvedBottom.title}
                  fill
                  className="object-cover object-bottom group-hover:scale-105 transition-transform duration-300"
                />
              </div>
            )}

            <div className="flex flex-col justify-center w-full p-5 sm:p-0 sm:py-5 sm:pr-6">
              <div className="font-sans font-extrabold text-[14.5px] sm:text-[15.5px] xl:text-[16px] 2xl:text-[17px] text-neutral-600 uppercase tracking-wider mb-2">
                {resolvedBottom.category}
              </div>
              <h3 className="font-sans font-bold text-[22px] sm:text-[24px] lg:text-[25px] xl:text-[27px] 2xl:text-[31px] leading-[1.2] text-neutral-950 group-hover:underline max-w-[345px] 2xl:max-w-[365px] line-clamp-3">
                {resolvedBottom.title}
              </h3>
              <div className="flex items-center space-x-2 font-sans font-bold text-[12.5px] sm:text-[13.5px] 2xl:text-[14.5px] text-neutral-500 uppercase tracking-wide mt-4">
                <span>{resolvedBottom.time}</span>
                <span>|</span>
                <span>{resolvedBottom.readDuration ? `${resolvedBottom.readDuration} min read` : '4 min read'}</span>
              </div>
            </div>
          </article>

        </div>

        {/* Right Column: 4 Stacked News Items */}
        <div className="flex flex-col space-y-7 xl:space-y-8 2xl:space-y-9">
          {displayedSideArticles.map((item) => (
            <article
              key={item.id}
              onClick={() => onArticleClick?.(item)}
              className="group cursor-pointer flex items-start gap-4 sm:gap-5 2xl:gap-7"
            >
              {item.imageUrl && (
                <div className="w-[140px] h-[96px] sm:w-[160px] sm:h-[110px] lg:w-[170px] lg:h-[118px] xl:w-[180px] xl:h-[124px] 2xl:w-[202px] 2xl:h-[140px] relative overflow-hidden shrink-0 bg-neutral-100">
                  <Image
                    src={item.imageUrl}
                    alt={item.imageAlt || item.title}
                    fill
                    className="object-cover group-hover:scale-105 transition-transform duration-300"
                  />
                </div>
              )}

              <div className="flex flex-col justify-start">
                <div className="font-sans font-extrabold text-[14px] sm:text-[15px] xl:text-[15.5px] 2xl:text-[16px] text-neutral-600 uppercase tracking-wider mb-1.5">
                  {item.category}
                </div>
                <h4 className="font-sans font-bold text-[18px] sm:text-[19px] lg:text-[20px] xl:text-[21px] 2xl:text-[22px] leading-[1.26] text-neutral-950 group-hover:underline line-clamp-3">
                  {item.title}
                </h4>
                <div className="flex items-center space-x-2 font-sans font-bold text-[12px] sm:text-[13px] 2xl:text-[13.5px] text-neutral-500 uppercase tracking-wide mt-2">
                  <span>{item.time}</span>
                  <span>|</span>
                  <span>{item.readDuration ? `${item.readDuration} min read` : '4 min read'}</span>
                </div>
              </div>
            </article>
          ))}
        </div>

      </div>
    </section>
  );
}

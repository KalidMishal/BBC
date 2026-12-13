'use client';

import React, { useMemo, useState } from 'react';
import { resolveMediaUrl } from '@/lib/api';

export interface LeadershipSection {
  id: number;
  slug: string;
  name: string;
  display_order: number;
}

export interface LeadershipMember {
  id: number;
  name: string;
  position: string;
  section: string;
  image_url: string | null;
  display_order: number;
}

export default function LeadershipSectionsClient({
  sections,
  members,
}: {
  sections: LeadershipSection[];
  members: LeadershipMember[];
}) {
  const [selectedSlug, setSelectedSlug] = useState<string>('all');

  const visibleSections = useMemo(() => {
    if (selectedSlug === 'all') return sections;
    return sections.filter((s) => s.slug === selectedSlug);
  }, [sections, selectedSlug]);

  return (
    <div>
      {/* Section Filter Pills */}
      {sections.length > 0 && (
        <div className="flex items-center gap-2.5 flex-wrap mb-10 pb-4 border-b border-gray-200">
          <button
            type="button"
            onClick={() => setSelectedSlug('all')}
            className={`px-4 py-1.5 rounded-full text-xs font-bold uppercase tracking-wider transition-colors cursor-pointer ${
              selectedSlug === 'all'
                ? 'bg-[#18256d] text-white'
                : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
            }`}
          >
            All Teams
          </button>
          {sections.map((sec) => (
            <button
              key={sec.id}
              type="button"
              onClick={() => setSelectedSlug(sec.slug)}
              className={`px-4 py-1.5 rounded-full text-xs font-bold uppercase tracking-wider transition-colors cursor-pointer ${
                selectedSlug === sec.slug
                  ? 'bg-[#18256d] text-white'
                  : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
              }`}
            >
              {sec.name}
            </button>
          ))}
        </div>
      )}

      {/* Sections & Member Cards */}
      <div className="space-y-14">
        {visibleSections.map((sec) => {
          const secMembers = members.filter((m) => m.section === sec.slug);
          return (
            <section key={sec.id}>
              <div className="mb-6">
                <h2 className="font-serif font-bold text-2xl sm:text-3xl text-[#141414]">
                  {sec.name}
                </h2>
                <div className="w-10 h-[3px] bg-[#c41e2a] mt-2" />
              </div>

              {secMembers.length === 0 ? (
                <p className="text-sm text-gray-500 italic">
                  No members listed in this section yet.
                </p>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-6">
                  {secMembers.map((member) => {
                    const imgSrc = member.image_url
                      ? resolveMediaUrl(member.image_url)
                      : '';
                    return (
                      <div
                        key={member.id}
                        className="group bg-white border border-gray-200 rounded-sm overflow-hidden shadow-xs hover:shadow-md transition-shadow flex flex-col"
                      >
                        <div className="relative aspect-[4/4] w-full bg-gray-100 overflow-hidden">
                          {imgSrc ? (
                            <img
                              src={imgSrc}
                              alt={member.name}
                              className="w-full h-full object-cover object-top group-hover:scale-105 transition-transform duration-300"
                            />
                          ) : (
                            <div className="w-full h-full flex items-center justify-center bg-[#18256d] text-white font-serif font-bold text-4xl">
                              {member.name.charAt(0).toUpperCase()}
                            </div>
                          )}
                        </div>
                        <div className="p-4">
                          <h3 className="font-serif font-bold text-lg text-[#141414] leading-snug">
                            {member.name}
                          </h3>
                          <p className="text-xs font-semibold uppercase tracking-wider text-[#c41e2a] mt-1">
                            {member.position}
                          </p>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </section>
          );
        })}
      </div>
    </div>
  );
}

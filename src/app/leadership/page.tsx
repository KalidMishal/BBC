import React from 'react';
import type { Metadata } from 'next';
import Header from '@/components/Header';
import Footer from '@/components/Footer';
import { API_BASE_URL } from '@/lib/api';
import LeadershipSectionsClient, {
  LeadershipMember,
  LeadershipSection,
} from './LeadershipSectionsClient';

export const dynamic = 'force-dynamic';

const DEFAULT_SECTIONS: LeadershipSection[] = [
  { id: 1, slug: 'executive', name: 'Executive Leadership', display_order: 0 },
  { id: 2, slug: 'contributor', name: 'Our Contributors', display_order: 1 },
  { id: 3, slug: 'writer', name: 'Our Writers', display_order: 2 },
];

export const metadata: Metadata = {
  title: 'Leadership | Washington States News',
  description:
    'Meet the editorial leadership, contributors, and writers behind Washington States News.',
};

async function getLeadershipData(): Promise<{
  sections: LeadershipSection[];
  members: LeadershipMember[];
}> {
  try {
    const res = await fetch(`${API_BASE_URL}/leadership`, {
      cache: 'no-store',
      signal: AbortSignal.timeout(5000),
    });
    if (res.ok) {
      const data = await res.json();
      if (data.success) {
        return {
          sections:
            Array.isArray(data.sections) && data.sections.length > 0
              ? data.sections
              : DEFAULT_SECTIONS,
          members: Array.isArray(data.members) ? data.members : [],
        };
      }
    }
  } catch (err) {
    console.error('Failed to fetch leadership members:', err);
  }
  return { sections: DEFAULT_SECTIONS, members: [] };
}

export default async function LeadershipPage() {
  const { sections, members } = await getLeadershipData();

  return (
    <div className="min-h-screen flex flex-col bg-white text-[#0f0f0f]">
      <Header />

      <main className="flex-grow w-full bg-white">
        <div className="max-w-[1440px] mx-auto px-4 sm:px-6 md:px-10 lg:px-14 xl:px-16 pt-10 sm:pt-14 pb-20">
          {/* Hero Intro */}
          <div className="mb-10 sm:mb-12">
            <span className="inline-block px-3 py-1 rounded border border-gray-200 bg-gray-50 text-[11px] font-bold uppercase tracking-widest text-gray-600 mb-5">
              OUR LEADERSHIP
            </span>

            <h1 className="font-serif font-bold tracking-tight leading-[1.08] mb-0 text-[40px] sm:text-[50px] md:text-[58px] text-[#0f0f0f]">
              Our Team
            </h1>
          </div>

          <LeadershipSectionsClient sections={sections} members={members} />
        </div>
      </main>

      <Footer />
    </div>
  );
}

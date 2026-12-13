import type { Metadata } from 'next';
import React from 'react';
import { API_BASE_URL, resolveMediaUrl } from '@/lib/api';

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}): Promise<Metadata> {
  const { id } = await params;
  let title = 'Author Profile | Washington States News';
  let description = 'Journalist and contributor at Washington States News.';
  let imageUrl = '/thumbnail.jpg';

  try {
    const res = await fetch(
      `${API_BASE_URL}/authors/${encodeURIComponent(id)}`,
      {
        cache: 'no-store',
        signal: AbortSignal.timeout(4000),
      }
    );
    if (res.ok) {
      const data = await res.json();
      const author = data?.author || data;
      if (author?.name || author?.full_name) {
        title = `${author.name || author.full_name} | Washington States News`;
      }
      if (author?.bio) {
        description = author.bio;
      }
      const rawAvatar = author?.profile_picture || author?.avatar;
      if (rawAvatar) {
        imageUrl = resolveMediaUrl(rawAvatar, '/thumbnail.jpg');
      }
    }
  } catch {
    // fallback to /thumbnail.jpg
  }

  return {
    title,
    description,
    openGraph: {
      title,
      description,
      type: 'profile',
      images: [{ url: imageUrl, width: 800, height: 800, alt: title }],
    },
    twitter: {
      card: 'summary_large_image',
      title,
      description,
      images: [imageUrl],
    },
  };
}

export default function AuthorLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return <>{children}</>;
}

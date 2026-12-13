import type { Metadata } from 'next';
import React from 'react';
import { API_BASE_URL, resolveMediaUrl } from '@/lib/api';

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  let title = 'Washington States News';
  let description =
    'Read the latest breaking news, analysis, and features on Washington States News.';
  let imageUrl = '/thumbnail.jpg';

  try {
    const res = await fetch(
      `${API_BASE_URL}/articles/${encodeURIComponent(slug)}`,
      {
        cache: 'no-store',
        signal: AbortSignal.timeout(4000),
      }
    );
    if (res.ok) {
      const data = await res.json();
      const article = data?.article || data;
      if (article?.title) title = `${article.title} | Washington States News`;
      if (article?.subtitle || article?.summary) {
        description = article.subtitle || article.summary;
      }
      const rawImg = article?.image_url || article?.imageUrl;
      if (rawImg) {
        imageUrl = resolveMediaUrl(rawImg, '/thumbnail.jpg');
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
      type: 'article',
      images: [{ url: imageUrl, width: 1200, height: 630, alt: title }],
    },
    twitter: {
      card: 'summary_large_image',
      title,
      description,
      images: [imageUrl],
    },
  };
}

export default function ArticleSlugLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return <>{children}</>;
}

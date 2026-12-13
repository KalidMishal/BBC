'use client';

import React, { Suspense, useEffect } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { SkeletonPage } from '../../components/Skeletons';

function WriterIndexRedirect() {
  const router = useRouter();
  const searchParams = useSearchParams();

  useEffect(() => {
    const mode = searchParams.get('mode');
    const id = searchParams.get('id') || searchParams.get('idx');
    if (mode || id) {
      const params = new URLSearchParams();
      if (mode) params.set('mode', mode);
      if (id) params.set('id', id);
      router.replace(`/writer/new-post?${params.toString()}`);
      return;
    }
    const tab = searchParams.get('tab');
    router.replace(
      tab ? `/writer/dashboard?tab=${encodeURIComponent(tab)}` : '/writer/dashboard'
    );
  }, [router, searchParams]);

  return <SkeletonPage />;
}

export default function WriterIndexPage() {
  return (
    <Suspense fallback={<SkeletonPage />}>
      <WriterIndexRedirect />
    </Suspense>
  );
}

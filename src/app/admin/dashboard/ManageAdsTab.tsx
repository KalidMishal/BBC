'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { API_BASE_URL, resolveMediaUrl } from '../../../lib/api';
import { authHeaders } from '../../../lib/auth';

interface AdSlot {
  id: number;
  slot_id: string;
  slot_name: string;
  dimensions: string;
  description: string | null;
  group_name: 'homepage' | 'article' | 'author' | 'category';
  is_active: boolean;
  image_url: string | null;
  target_type: 'external' | 'internal';
  target_url: string | null;
  internal_article_id: number | null;
}

interface PublishedArticleOption {
  id: number;
  title: string;
}

const GROUP_TABS: Array<{ key: AdSlot['group_name'] | 'all'; label: string }> = [
  { key: 'all', label: 'All (8)' },
  { key: 'homepage', label: 'Homepage (3)' },
  { key: 'article', label: 'Article Page (2)' },
  { key: 'author', label: 'Author Page (1)' },
  { key: 'category', label: 'Category Page (2)' },
];

export default function ManageAdsTab() {
  const [ads, setAds] = useState<AdSlot[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeGroup, setActiveGroup] = useState<AdSlot['group_name'] | 'all'>('all');
  const [publishedArticles, setPublishedArticles] = useState<PublishedArticleOption[]>([]);
  const [uploadingSlot, setUploadingSlot] = useState<string | null>(null);
  const [savingSlot, setSavingSlot] = useState<string | null>(null);
  const [toast, setToast] = useState('');

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(''), 3500);
  };

  const fetchAds = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch(`${API_BASE_URL}/ads`);
      if (res.ok) {
        const data = await res.json();
        setAds(Array.isArray(data) ? data : []);
      }
    } catch {
      // ignore
    } finally {
      setLoading(false);
    }
  }, []);

  const fetchPublishedArticles = useCallback(async () => {
    try {
      const res = await fetch(`${API_BASE_URL}/admin/published-posts?limit=300`, {
        headers: authHeaders(),
      });
      if (res.ok) {
        const data = await res.json();
        const list = Array.isArray(data.posts)
          ? data.posts
          : Array.isArray(data.articles)
          ? data.articles
          : Array.isArray(data.items)
          ? data.items
          : [];
        setPublishedArticles(list);
      }
    } catch {
      // ignore
    }
  }, []);

  useEffect(() => {
    fetchAds();
    fetchPublishedArticles();
  }, [fetchAds, fetchPublishedArticles]);

  const updateSlotField = <K extends keyof AdSlot>(
    slotId: string,
    field: K,
    value: AdSlot[K]
  ) => {
    setAds((prev) =>
      prev.map((ad) => (ad.slot_id === slotId ? { ...ad, [field]: value } : ad))
    );
  };

  const handleImageUpload = async (
    slotId: string,
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingSlot(slotId);
    try {
      const formData = new FormData();
      formData.append('folder', 'ads');
      formData.append('file', file, file.name);
      const res = await fetch(`${API_BASE_URL}/upload`, {
        method: 'POST',
        headers: authHeaders(),
        body: formData,
      });
      const data = await res.json();
      if (res.ok && data.success && data.url) {
        updateSlotField(slotId, 'image_url', data.url);
        updateSlotField(slotId, 'is_active', true);
        showToast('Ad banner image uploaded to Backblaze B2.');
      } else {
        showToast(data.message || 'Upload failed.');
      }
    } catch {
      showToast('Network error during upload.');
    } finally {
      setUploadingSlot(null);
      e.target.value = '';
    }
  };

  const handleSaveSlot = async (ad: AdSlot) => {
    setSavingSlot(ad.slot_id);
    try {
      const res = await fetch(`${API_BASE_URL}/ads/${encodeURIComponent(ad.slot_id)}`, {
        method: 'PUT',
        headers: authHeaders({ 'Content-Type': 'application/json' }),
        body: JSON.stringify({
          is_active: ad.is_active,
          image_url: ad.image_url,
          target_type: ad.target_type,
          target_url: ad.target_url,
          internal_article_id: ad.internal_article_id,
        }),
      });
      const data = await res.json();
      if (res.ok && data.success) {
        showToast(`Saved "${ad.slot_name}".`);
      } else {
        showToast(data.message || 'Failed to save ad slot.');
      }
    } catch {
      showToast('Network error while saving ad slot.');
    } finally {
      setSavingSlot(null);
    }
  };

  const filteredAds = useMemo(
    () => (activeGroup === 'all' ? ads : ads.filter((ad) => ad.group_name === activeGroup)),
    [ads, activeGroup]
  );

  return (
    <>
      {toast && (
        <div className="fixed bottom-5 right-5 z-[300] bg-neutral-900 text-white text-xs font-bold px-4 py-2.5 rounded shadow-lg">
          {toast}
        </div>
      )}

      <div className="bg-white border border-gray-200 rounded-lg shadow-sm overflow-hidden">
        <div className="px-6 py-4 border-b border-gray-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-bold text-[#141414]">Manage Ads</h2>
            <p className="text-xs text-neutral-500 mt-0.5">
              Upload and configure advertisement banners for Homepage (3), Article Page (2), Author Page (1), and Category Page (2).
            </p>
          </div>
          <button
            type="button"
            onClick={fetchAds}
            className="px-3.5 py-1.5 text-xs font-bold uppercase tracking-wider border border-gray-300 rounded hover:bg-gray-50 cursor-pointer self-start sm:self-auto"
          >
            Refresh
          </button>
        </div>

        {/* Group Tabs */}
        <div className="px-6 py-3 bg-gray-50 border-b border-gray-200 flex items-center gap-2 flex-wrap">
          {GROUP_TABS.map((tab) => (
            <button
              key={tab.key}
              type="button"
              onClick={() => setActiveGroup(tab.key)}
              className={`px-3.5 py-1.5 rounded-full text-xs font-bold transition-colors cursor-pointer ${
                activeGroup === tab.key
                  ? 'bg-[#141414] text-white'
                  : 'bg-white border border-gray-200 text-gray-700 hover:bg-gray-100'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {loading ? (
          <div className="p-8 text-center text-sm text-neutral-500">Loading ad slots...</div>
        ) : filteredAds.length === 0 ? (
          <div className="p-8 text-center text-sm text-neutral-500">
            No ad slots found for this section.
          </div>
        ) : (
          <div className="p-6 space-y-6">
            {filteredAds.map((ad) => (
              <div
                key={ad.slot_id}
                className="border border-gray-200 rounded-lg p-5 bg-white shadow-2xs space-y-4"
              >
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-gray-100 pb-3">
                  <div>
                    <div className="flex items-center gap-2.5 flex-wrap">
                      <h3 className="font-bold text-base text-[#141414]">{ad.slot_name}</h3>
                      <span className="text-[11px] font-mono font-semibold px-2 py-0.5 rounded bg-gray-100 text-gray-700">
                        {ad.dimensions}
                      </span>
                    </div>
                    {ad.description && (
                      <p className="text-xs text-neutral-500 mt-1">{ad.description}</p>
                    )}
                  </div>

                  <label className="inline-flex items-center gap-2 cursor-pointer select-none">
                    <input
                      type="checkbox"
                      checked={ad.is_active}
                      onChange={(e) => updateSlotField(ad.slot_id, 'is_active', e.target.checked)}
                      className="w-4 h-4 rounded border-gray-300 text-[#18256d] focus:ring-[#18256d]"
                    />
                    <span
                      className={`text-xs font-bold uppercase tracking-wider ${
                        ad.is_active ? 'text-emerald-700' : 'text-gray-400'
                      }`}
                    >
                      {ad.is_active ? 'Active' : 'Inactive'}
                    </span>
                  </label>
                </div>

                {/* Image Upload & Preview */}
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 items-start">
                  <div className="space-y-3">
                    <label className="block text-[11px] font-bold uppercase tracking-wider text-gray-600">
                      Banner Image
                    </label>
                    <div className="flex items-center gap-2.5 flex-wrap">
                      <label className="px-4 py-2 bg-[#18256d] hover:bg-[#111b52] text-white text-xs font-bold uppercase tracking-wider rounded cursor-pointer">
                        {uploadingSlot === ad.slot_id ? 'Uploading...' : 'Upload Ad Image'}
                        <input
                          type="file"
                          accept="image/*"
                          className="hidden"
                          disabled={uploadingSlot === ad.slot_id}
                          onChange={(e) => handleImageUpload(ad.slot_id, e)}
                        />
                      </label>
                      {ad.image_url && (
                        <button
                          type="button"
                          onClick={() => updateSlotField(ad.slot_id, 'image_url', null)}
                          className="px-3 py-2 text-xs font-bold text-red-600 border border-red-200 rounded hover:bg-red-50 cursor-pointer"
                        >
                          Remove Image
                        </button>
                      )}
                    </div>
                    <input
                      type="url"
                      value={ad.image_url || ''}
                      onChange={(e) => updateSlotField(ad.slot_id, 'image_url', e.target.value)}
                      placeholder="Or paste banner image URL..."
                      className="w-full border border-gray-300 rounded px-3 py-2 text-xs focus:outline-none focus:border-black"
                    />
                  </div>

                  <div>
                    <label className="block text-[11px] font-bold uppercase tracking-wider text-gray-600 mb-1.5">
                      Preview
                    </label>
                    {ad.image_url ? (
                      <div
                        className={`border border-gray-200 rounded bg-gray-50 overflow-hidden flex items-center justify-center ${
                          ad.dimensions.includes('300')
                            ? 'w-[220px] h-[183px]'
                            : 'w-full h-[160px]'
                        }`}
                      >
                        <img
                          src={resolveMediaUrl(ad.image_url)}
                          alt={ad.slot_name}
                          className="w-full h-full object-cover"
                        />
                      </div>
                    ) : (
                      <div className="border border-dashed border-gray-300 rounded bg-gray-50 h-[110px] flex items-center justify-center text-xs text-gray-400">
                        No banner image uploaded ({ad.dimensions})
                      </div>
                    )}
                  </div>
                </div>

                {/* Target Link */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-2 border-t border-gray-100">
                  <div>
                    <label className="block text-[11px] font-bold uppercase tracking-wider text-gray-600 mb-1">
                      Click Destination
                    </label>
                    <select
                      value={ad.target_type}
                      onChange={(e) =>
                        updateSlotField(
                          ad.slot_id,
                          'target_type',
                          e.target.value === 'internal' ? 'internal' : 'external'
                        )
                      }
                      className="w-full border border-gray-300 rounded px-3 py-2 text-xs bg-white focus:outline-none focus:border-black"
                    >
                      <option value="external">External URL</option>
                      <option value="internal">Internal Article</option>
                    </select>
                  </div>

                  <div className="sm:col-span-2">
                    {ad.target_type === 'external' ? (
                      <>
                        <label className="block text-[11px] font-bold uppercase tracking-wider text-gray-600 mb-1">
                          Target URL
                        </label>
                        <input
                          type="url"
                          value={ad.target_url || ''}
                          onChange={(e) => updateSlotField(ad.slot_id, 'target_url', e.target.value)}
                          placeholder="https://example.com"
                          className="w-full border border-gray-300 rounded px-3 py-2 text-xs focus:outline-none focus:border-black"
                        />
                      </>
                    ) : (
                      <>
                        <label className="block text-[11px] font-bold uppercase tracking-wider text-gray-600 mb-1">
                          Select Internal Article
                        </label>
                        <select
                          value={ad.internal_article_id ? String(ad.internal_article_id) : ''}
                          onChange={(e) =>
                            updateSlotField(
                              ad.slot_id,
                              'internal_article_id',
                              e.target.value ? Number(e.target.value) : null
                            )
                          }
                          className="w-full border border-gray-300 rounded px-3 py-2 text-xs bg-white focus:outline-none focus:border-black"
                        >
                          <option value="">-- Choose an article --</option>
                          {ad.internal_article_id &&
                            !publishedArticles.some((art) => String(art.id) === String(ad.internal_article_id)) && (
                              <option value={String(ad.internal_article_id)}>
                                {`Article #${ad.internal_article_id}`}
                              </option>
                            )}
                          {publishedArticles.map((art) => (
                            <option key={art.id} value={String(art.id)}>
                              {art.title}
                            </option>
                          ))}
                        </select>
                      </>
                    )}
                  </div>
                </div>

                <div className="flex justify-end pt-2">
                  <button
                    type="button"
                    disabled={savingSlot === ad.slot_id}
                    onClick={() => handleSaveSlot(ad)}
                    className="px-5 py-2 bg-[#18256d] hover:bg-[#111b52] text-white text-xs font-bold uppercase tracking-wider rounded cursor-pointer disabled:opacity-60"
                  >
                    {savingSlot === ad.slot_id ? 'Saving...' : 'Save Ad Slot'}
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </>
  );
}

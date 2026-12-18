'use client';

import React, { useState, useEffect, useRef } from 'react';
import { API_BASE_URL, resolveMediaUrl } from '@/lib/api';

interface ShortReel {
  id: number;
  slot_number: number;
  platform: string;
  video_url: string;
  title: string;
  thumbnail_url: string;
  duration: string;
  status: string;
}

const PLATFORMS = ['YouTube Shorts', 'Instagram Reels', 'TikTok', 'Custom MP4'];

export default function ShortsReelsTab() {
  const [shorts, setShorts] = useState<ShortReel[]>([]);
  const [loading, setLoading] = useState(true);

  // Form State
  const [slotNumber, setSlotNumber] = useState<number>(1);
  const [platform, setPlatform] = useState('YouTube Shorts');
  const [videoUrl, setVideoUrl] = useState('');
  const [title, setTitle] = useState('');
  const [thumbnailUrl, setThumbnailUrl] = useState('');
  const [duration, setDuration] = useState('');
  const [status, setStatus] = useState('Active');
  const [editingSlot, setEditingSlot] = useState<number | null>(null);

  const [isFetchingMeta, setIsFetchingMeta] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [toastMessage, setToastMessage] = useState('');

  const formRef = useRef<HTMLDivElement>(null);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(''), 3000);
  };

  const fetchShorts = async () => {
    setLoading(true);
    try {
      const res = await fetch(`${API_BASE_URL}/admin/shorts-reels`);
      const data = await res.json();
      if (data.success) {
        setShorts(data.shorts || []);
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchShorts();
  }, []);

  const handleAutoFetch = async () => {
    if (!videoUrl.trim()) {
      alert('Please enter a Video URL first.');
      return;
    }
    setIsFetchingMeta(true);
    try {
      const res = await fetch(`${API_BASE_URL}/admin/fetch-video-meta`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ url: videoUrl.trim() }),
      });
      const data = await res.json();
      if (data.success) {
        if (data.title) setTitle(data.title);
        if (data.thumbnail_url) setThumbnailUrl(data.thumbnail_url);
        if (data.duration) setDuration(data.duration);
        showToast('Metadata fetched');
      }
    } catch (err) {
      console.error(err);
    } finally {
      setIsFetchingMeta(false);
    }
  };

  const resetForm = () => {
    setSlotNumber(1);
    setPlatform('YouTube Shorts');
    setVideoUrl('');
    setTitle('');
    setThumbnailUrl('');
    setDuration('');
    setStatus('Active');
    setEditingSlot(null);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!videoUrl.trim() || !title.trim()) {
      alert('Video URL and Title are required.');
      return;
    }
    setIsSaving(true);
    try {
      const res = await fetch(`${API_BASE_URL}/admin/shorts-reels`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          slot_number: slotNumber,
          platform,
          video_url: videoUrl.trim(),
          title: title.trim(),
          thumbnail_url: thumbnailUrl.trim(),
          duration: duration.trim(),
          status,
        }),
      });
      const data = await res.json();
      if (res.ok && data.success) {
        showToast(`Saved Slot #${slotNumber}`);
        await fetchShorts();
        resetForm();
      } else {
        alert(data.message || 'Failed to save short/reel.');
      }
    } catch (err) {
      console.error(err);
      alert('Failed to save short/reel.');
    } finally {
      setIsSaving(false);
    }
  };

  const handleEditSlot = (slotNum: number, existing?: ShortReel) => {
    setSlotNumber(slotNum);
    setEditingSlot(slotNum);
    if (existing) {
      setPlatform(existing.platform || 'YouTube Shorts');
      setVideoUrl(existing.video_url || '');
      setTitle(existing.title || '');
      setThumbnailUrl(existing.thumbnail_url || '');
      setDuration(existing.duration || '');
      setStatus(existing.status || 'Active');
    } else {
      setPlatform('YouTube Shorts');
      setVideoUrl('');
      setTitle('');
      setThumbnailUrl('');
      setDuration('');
      setStatus('Active');
    }
    formRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const handleDeleteSlot = async (slotNum: number) => {
    if (!window.confirm(`Remove Short & Reel from Slot #${slotNum}?`)) return;
    try {
      const res = await fetch(`${API_BASE_URL}/admin/shorts-reels/${slotNum}`, {
        method: 'DELETE',
      });
      if (res.ok) {
        showToast(`Cleared Slot #${slotNum}`);
        await fetchShorts();
        if (editingSlot === slotNum) resetForm();
      }
    } catch (err) {
      console.error(err);
    }
  };

  const slots = [1, 2, 3, 4, 5, 6];

  return (
    <div className="space-y-6">
      {toastMessage && (
        <div className="fixed bottom-5 right-5 z-50 bg-[#141414] text-white px-4 py-2.5 rounded-lg text-xs font-medium shadow-lg">
          {toastMessage}
        </div>
      )}

      {/* Form Card */}
      <div ref={formRef} className="bg-white border border-slate-200/90 rounded-xl shadow-xs p-6">
        <div className="flex items-center justify-between border-b border-slate-100 pb-4 mb-5">
          <div>
            <h2 className="text-lg font-bold text-[#141414]">
              {editingSlot ? `Edit Short & Reel (Slot #${editingSlot})` : 'Add / Update Short & Reel'}
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Configure vertical video dispatches and highlight reels across 6 dedicated slots.
            </p>
          </div>
          {editingSlot && (
            <button
              type="button"
              onClick={resetForm}
              className="px-3 py-1.5 text-xs font-semibold border border-slate-200 rounded-lg hover:bg-slate-50 cursor-pointer"
            >
              Cancel Edit
            </button>
          )}
        </div>

        <form onSubmit={handleSave} className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className="block text-[11px] font-mono font-semibold uppercase tracking-wider text-slate-500 mb-1.5">
              Target Slot (1 to 6)
            </label>
            <select
              value={slotNumber}
              onChange={(e) => setSlotNumber(Number(e.target.value))}
              className="w-full h-10 px-3 text-xs border border-slate-200 rounded-lg bg-white focus:outline-none focus:border-slate-400"
            >
              {slots.map((num) => (
                <option key={num} value={num}>
                  Slot #{num}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-[11px] font-mono font-semibold uppercase tracking-wider text-slate-500 mb-1.5">
              Platform
            </label>
            <select
              value={platform}
              onChange={(e) => setPlatform(e.target.value)}
              className="w-full h-10 px-3 text-xs border border-slate-200 rounded-lg bg-white focus:outline-none focus:border-slate-400"
            >
              {PLATFORMS.map((p) => (
                <option key={p} value={p}>
                  {p}
                </option>
              ))}
            </select>
          </div>

          <div className="md:col-span-2">
            <label className="block text-[11px] font-mono font-semibold uppercase tracking-wider text-slate-500 mb-1.5">
              Video URL *
            </label>
            <div className="flex gap-2">
              <input
                type="url"
                value={videoUrl}
                onChange={(e) => setVideoUrl(e.target.value)}
                placeholder="https://youtube.com/shorts/..."
                className="flex-1 h-10 px-3 text-xs border border-slate-200 rounded-lg focus:outline-none focus:border-slate-400"
                required
              />
              <button
                type="button"
                onClick={handleAutoFetch}
                disabled={isFetchingMeta}
                className="px-4 h-10 bg-slate-900 text-white text-xs font-semibold rounded-lg hover:bg-black cursor-pointer disabled:opacity-50"
              >
                {isFetchingMeta ? 'Fetching...' : 'Auto-Fetch'}
              </button>
            </div>
          </div>

          <div className="md:col-span-2">
            <label className="block text-[11px] font-mono font-semibold uppercase tracking-wider text-slate-500 mb-1.5">
              Title *
            </label>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Enter reel title..."
              className="w-full h-10 px-3 text-xs border border-slate-200 rounded-lg focus:outline-none focus:border-slate-400"
              required
            />
          </div>

          <div>
            <label className="block text-[11px] font-mono font-semibold uppercase tracking-wider text-slate-500 mb-1.5">
              Thumbnail URL
            </label>
            <input
              type="text"
              value={thumbnailUrl}
              onChange={(e) => setThumbnailUrl(e.target.value)}
              placeholder="https://..."
              className="w-full h-10 px-3 text-xs border border-slate-200 rounded-lg focus:outline-none focus:border-slate-400"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-[11px] font-mono font-semibold uppercase tracking-wider text-slate-500 mb-1.5">
                Duration
              </label>
              <input
                type="text"
                value={duration}
                onChange={(e) => setDuration(e.target.value)}
                placeholder="0:45"
                className="w-full h-10 px-3 text-xs border border-slate-200 rounded-lg focus:outline-none focus:border-slate-400"
              />
            </div>
            <div>
              <label className="block text-[11px] font-mono font-semibold uppercase tracking-wider text-slate-500 mb-1.5">
                Status
              </label>
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value)}
                className="w-full h-10 px-3 text-xs border border-slate-200 rounded-lg bg-white focus:outline-none focus:border-slate-400"
              >
                <option value="Active">Active</option>
                <option value="Inactive">Inactive</option>
              </select>
            </div>
          </div>

          <div className="md:col-span-2 flex justify-end pt-2">
            <button
              type="submit"
              disabled={isSaving}
              className="px-6 h-10 bg-[#0B1E36] hover:bg-black text-white text-xs font-bold uppercase tracking-wider rounded-lg cursor-pointer disabled:opacity-50"
            >
              {isSaving ? 'Saving...' : `Save Slot #${slotNumber}`}
            </button>
          </div>
        </form>
      </div>

      {/* 6 Dedicated Slots Grid */}
      <div className="bg-white border border-slate-200/90 rounded-xl shadow-xs p-6">
        <div className="flex items-center justify-between border-b border-slate-100 pb-4 mb-5">
          <h3 className="text-base font-bold text-[#141414]">
            Current Shorts & Reels (6 Dedicated Slots)
          </h3>
          <button
            type="button"
            onClick={fetchShorts}
            className="px-3 py-1.5 text-[11px] font-mono font-semibold uppercase tracking-wider border border-slate-200 rounded-lg hover:bg-slate-50 cursor-pointer"
          >
            REFRESH
          </button>
        </div>

        {loading ? (
          <div className="py-12 text-center text-xs text-slate-400">Loading slots...</div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {slots.map((slotNum) => {
              const item = shorts.find((s) => s.slot_number === slotNum);
              return (
                <div
                  key={slotNum}
                  className="border border-slate-200 rounded-xl overflow-hidden bg-slate-50/40 flex flex-col"
                >
                  <div className="px-4 py-2.5 bg-white border-b border-slate-200 flex items-center justify-between">
                    <span className="text-xs font-mono font-bold text-[#141414]">SLOT #{slotNum}</span>
                    {item ? (
                      <span
                        className={`px-2 py-0.5 text-[10px] font-bold uppercase rounded-full ${
                          item.status === 'Active'
                            ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                            : 'bg-slate-100 text-slate-600 border border-slate-200'
                        }`}
                      >
                        {item.status}
                      </span>
                    ) : (
                      <span className="text-[10px] font-mono text-slate-400 uppercase">Empty</span>
                    )}
                  </div>

                  {item ? (
                    <div className="p-4 flex-1 flex flex-col justify-between space-y-3">
                      <div>
                        {item.thumbnail_url && (
                          <div className="w-full h-36 bg-neutral-900 rounded-lg overflow-hidden mb-3">
                            <img
                              src={resolveMediaUrl(item.thumbnail_url)}
                              alt={item.title}
                              className="w-full h-full object-cover"
                            />
                          </div>
                        )}
                        <div className="text-[10px] font-bold uppercase tracking-wider text-blue-600 mb-1">
                          {item.platform} {item.duration ? `• ${item.duration}` : ''}
                        </div>
                        <h4 className="text-xs font-bold text-[#141414] line-clamp-2">{item.title}</h4>
                      </div>
                      <div className="flex items-center gap-2 pt-2 border-t border-slate-200/70">
                        <button
                          type="button"
                          onClick={() => handleEditSlot(slotNum, item)}
                          className="flex-1 py-1.5 text-[11px] font-semibold border border-slate-200 bg-white rounded hover:bg-slate-50 cursor-pointer"
                        >
                          Edit
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteSlot(slotNum)}
                          className="flex-1 py-1.5 text-[11px] font-semibold border border-red-200 bg-white text-red-600 rounded hover:bg-red-50 cursor-pointer"
                        >
                          Delete
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div className="p-6 flex-1 flex flex-col items-center justify-center text-center">
                      <p className="text-xs text-slate-400 mb-3">No reel assigned to Slot #{slotNum}</p>
                      <button
                        type="button"
                        onClick={() => handleEditSlot(slotNum)}
                        className="px-3.5 py-1.5 text-xs font-semibold bg-white border border-slate-200 rounded-lg hover:bg-slate-50 cursor-pointer"
                      >
                        + Assign Reel
                      </button>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}

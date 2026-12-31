'use client';

import React, { useState, useEffect, useRef } from 'react';
import { API_BASE_URL, resolveMediaUrl } from '@/lib/api';
import { authHeaders } from '@/lib/auth';

interface ShortReel {
  id: number;
  slot_number: number;
  platform: string;
  video_url: string;
  title: string;
  subheading?: string;
  thumbnail_url: string;
  duration: string;
  status: string;
}

interface PodcastSlot {
  id: number;
  slot_number: number;
  platform: string;
  audio_url: string;
  title: string;
  subheading?: string;
  thumbnail_url: string;
  duration: string;
  status: string;
}

const VIDEO_PLATFORMS = ['YouTube Shorts', 'Rumble Video', 'Instagram Reel', 'Facebook Reel'];
const PODCAST_PLATFORMS = ['Apple Podcasts', 'Spotify'];

export default function ShortsReelsTab() {
  const [activeSubTab, setActiveSubTab] = useState<'VIDEO' | 'PODCAST'>('VIDEO');

  // Video state
  const [shorts, setShorts] = useState<ShortReel[]>([]);
  const [loadingShorts, setLoadingShorts] = useState(true);
  const [slotNumber, setSlotNumber] = useState<number>(1);
  const [platform, setPlatform] = useState('YouTube Shorts');
  const [videoUrl, setVideoUrl] = useState('');
  const [title, setTitle] = useState('');
  const [subheading, setSubheading] = useState('');
  const [thumbnailUrl, setThumbnailUrl] = useState('');
  const [duration, setDuration] = useState('');
  const [status, setStatus] = useState('Active');
  const [editingSlot, setEditingSlot] = useState<number | null>(null);
  const [isFetchingMeta, setIsFetchingMeta] = useState(false);
  const [isSavingVideo, setIsSavingVideo] = useState(false);
  const [uploadingThumb, setUploadingThumb] = useState(false);

  const handleUploadThumbnail = async (file: File, target: 'video' | 'podcast') => {
    setUploadingThumb(true);
    try {
      const formData = new FormData();
      formData.append('folder', 'misc');
      formData.append('file', file, file.name);
      const res = await fetch(`${API_BASE_URL}/upload`, {
        method: 'POST',
        headers: authHeaders(),
        body: formData,
      });
      const data = await res.json();
      if (res.ok && data.url) {
        if (target === 'video') setThumbnailUrl(data.url);
        else setPodThumbnailUrl(data.url);
        showToast('Thumbnail uploaded to Backblaze');
      } else {
        alert(data.message || 'Failed to upload thumbnail.');
      }
    } catch {
      alert('Failed to upload thumbnail.');
    } finally {
      setUploadingThumb(false);
    }
  };

  // Podcast state
  const [podcasts, setPodcasts] = useState<PodcastSlot[]>([]);
  const [loadingPodcasts, setLoadingPodcasts] = useState(true);
  const [podSlotNumber, setPodSlotNumber] = useState<number>(1);
  const [podPlatform, setPodPlatform] = useState('Apple Podcasts');
  const [podUrl, setPodUrl] = useState('');
  const [podTitle, setPodTitle] = useState('');
  const [podSubheading, setPodSubheading] = useState('');
  const [podThumbnailUrl, setPodThumbnailUrl] = useState('');
  const [podDuration, setPodDuration] = useState('');
  const [podStatus, setPodStatus] = useState('Active');
  const [editingPodSlot, setEditingPodSlot] = useState<number | null>(null);
  const [isSavingPodcast, setIsSavingPodcast] = useState(false);

  const [toastMessage, setToastMessage] = useState('');
  const formRef = useRef<HTMLDivElement>(null);
  const videoThumbInputRef = useRef<HTMLInputElement>(null);
  const podThumbInputRef = useRef<HTMLInputElement>(null);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(''), 3000);
  };

  const fetchShorts = async () => {
    setLoadingShorts(true);
    try {
      const res = await fetch(`${API_BASE_URL}/admin/shorts-reels`);
      const data = await res.json();
      if (data.success) setShorts(data.shorts || []);
    } catch (err) {
      console.error(err);
    } finally {
      setLoadingShorts(false);
    }
  };

  const fetchPodcasts = async () => {
    setLoadingPodcasts(true);
    try {
      const res = await fetch(`${API_BASE_URL}/admin/podcasts`);
      const data = await res.json();
      if (data.success) setPodcasts(data.podcasts || []);
    } catch (err) {
      console.error(err);
    } finally {
      setLoadingPodcasts(false);
    }
  };

  useEffect(() => {
    fetchShorts();
    fetchPodcasts();
  }, []);

  const fetchVideoMeta = async (targetUrl: string) => {
    if (!targetUrl.trim()) return;
    setIsFetchingMeta(true);
    try {
      const res = await fetch(`${API_BASE_URL}/admin/fetch-video-meta`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ url: targetUrl.trim() }),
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

  const handleAutoFetch = async () => {
    if (!videoUrl.trim()) {
      alert('Please enter a Video URL first.');
      return;
    }
    await fetchVideoMeta(videoUrl);
  };

  const resetVideoForm = () => {
    setSlotNumber(1);
    setPlatform('YouTube Shorts');
    setVideoUrl('');
    setTitle('');
    setSubheading('');
    setThumbnailUrl('');
    setDuration('');
    setStatus('Active');
    setEditingSlot(null);
    if (videoThumbInputRef.current) videoThumbInputRef.current.value = '';
  };

  const handleSaveVideo = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!videoUrl.trim() || !title.trim()) {
      alert('Video URL and Title are required.');
      return;
    }
    setIsSavingVideo(true);
    try {
      const res = await fetch(`${API_BASE_URL}/admin/shorts-reels`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          slot_number: slotNumber,
          platform,
          video_url: videoUrl.trim(),
          title: title.trim(),
          subheading: subheading.trim(),
          thumbnail_url: thumbnailUrl.trim(),
          duration: duration.trim(),
          status,
        }),
      });
      const data = await res.json();
      if (res.ok && data.success) {
        showToast(`Saved Video Slot #${slotNumber}`);
        await fetchShorts();
        resetVideoForm();
      } else {
        alert(data.message || 'Failed to save short/reel.');
      }
    } catch (err) {
      console.error(err);
      alert('Failed to save short/reel.');
    } finally {
      setIsSavingVideo(false);
    }
  };

  const handleEditVideoSlot = (slotNum: number, existing?: ShortReel) => {
    setSlotNumber(slotNum);
    setEditingSlot(slotNum);
    if (videoThumbInputRef.current) videoThumbInputRef.current.value = '';
    if (existing) {
      setPlatform(existing.platform || 'YouTube Shorts');
      setVideoUrl(existing.video_url || '');
      setTitle(existing.title || '');
      setSubheading(existing.subheading || '');
      setThumbnailUrl(existing.thumbnail_url || '');
      setDuration(existing.duration || '');
      setStatus(existing.status || 'Active');
    } else {
      setPlatform('YouTube Shorts');
      setVideoUrl('');
      setTitle('');
      setSubheading('');
      setThumbnailUrl('');
      setDuration('');
      setStatus('Active');
    }
    formRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const handleDeleteVideoSlot = async (slotNum: number) => {
    if (!window.confirm(`Remove Short & Reel from Slot #${slotNum}?`)) return;
    try {
      const res = await fetch(`${API_BASE_URL}/admin/shorts-reels/${slotNum}`, { method: 'DELETE' });
      if (res.ok) {
        showToast(`Cleared Video Slot #${slotNum}`);
        await fetchShorts();
        if (editingSlot === slotNum) resetVideoForm();
      }
    } catch (err) {
      console.error(err);
    }
  };

  const fetchPodcastMeta = async (targetUrl: string) => {
    if (!targetUrl.trim()) return;
    try {
      const res = await fetch(`${API_BASE_URL}/admin/fetch-video-meta`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ url: targetUrl.trim() }),
      });
      const data = await res.json();
      if (data.success) {
        if (data.title) setPodTitle(data.title);
        if (data.thumbnail_url) setPodThumbnailUrl(data.thumbnail_url);
        if (data.duration) setPodDuration(data.duration);
        showToast('Podcast metadata fetched');
      }
    } catch (err) {
      console.error(err);
    }
  };

  const handlePodUrlChange = (val: string) => {
    setPodUrl(val);
    const lower = val.toLowerCase();
    if (lower.includes('podcasts.apple.com')) {
      setPodPlatform('Apple Podcasts');
    } else if (lower.includes('spotify.com')) {
      setPodPlatform('Spotify');
    }
    if (/^https?:\/\/.+\..+/i.test(val.trim())) {
      fetchPodcastMeta(val.trim());
    }
  };

  const resetPodcastForm = () => {
    setPodSlotNumber(1);
    setPodPlatform('Apple Podcasts');
    setPodUrl('');
    setPodTitle('');
    setPodSubheading('');
    setPodThumbnailUrl('');
    setPodDuration('');
    setPodStatus('Active');
    setEditingPodSlot(null);
    if (podThumbInputRef.current) podThumbInputRef.current.value = '';
  };

  const handleSavePodcast = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!podUrl.trim() || !podTitle.trim()) {
      alert('URL and Title are required.');
      return;
    }
    setIsSavingPodcast(true);
    try {
      const res = await fetch(`${API_BASE_URL}/admin/podcasts`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          slot_number: podSlotNumber,
          platform: podPlatform,
          audio_url: podUrl.trim(),
          title: podTitle.trim(),
          subheading: podSubheading.trim(),
          thumbnail_url: podThumbnailUrl.trim(),
          duration: podDuration.trim(),
          status: podStatus,
        }),
      });
      const data = await res.json();
      if (res.ok && data.success) {
        showToast(`Saved Podcast Slot #${podSlotNumber}`);
        await fetchPodcasts();
        resetPodcastForm();
      } else {
        alert(data.message || 'Failed to save podcast.');
      }
    } catch (err) {
      console.error(err);
      alert('Failed to save podcast.');
    } finally {
      setIsSavingPodcast(false);
    }
  };

  const handleEditPodcastSlot = (slotNum: number, existing?: PodcastSlot) => {
    setPodSlotNumber(slotNum);
    setEditingPodSlot(slotNum);
    if (podThumbInputRef.current) podThumbInputRef.current.value = '';
    if (existing) {
      setPodPlatform(existing.platform || 'Apple Podcasts');
      setPodUrl(existing.audio_url || '');
      setPodTitle(existing.title || '');
      setPodSubheading(existing.subheading || '');
      setPodThumbnailUrl(existing.thumbnail_url || '');
      setPodDuration(existing.duration || '');
      setPodStatus(existing.status || 'Active');
    } else {
      setPodPlatform('Apple Podcasts');
      setPodUrl('');
      setPodTitle('');
      setPodSubheading('');
      setPodThumbnailUrl('');
      setPodDuration('');
      setPodStatus('Active');
    }
    formRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const handleDeletePodcastSlot = async (slotNum: number) => {
    if (!window.confirm(`Remove Podcast from Slot #${slotNum}?`)) return;
    try {
      const res = await fetch(`${API_BASE_URL}/admin/podcasts/${slotNum}`, { method: 'DELETE' });
      if (res.ok) {
        showToast(`Cleared Podcast Slot #${slotNum}`);
        await fetchPodcasts();
        if (editingPodSlot === slotNum) resetPodcastForm();
      }
    } catch (err) {
      console.error(err);
    }
  };

  const videoSlots = [1, 2, 3, 4, 5, 6];
  const podcastSlots = [1, 2, 3, 4];

  const handleVideoUrlChange = (val: string) => {
    setVideoUrl(val);
    const lower = val.toLowerCase();
    if (lower.includes('youtube.com') || lower.includes('youtu.be')) {
      setPlatform('YouTube Shorts');
    } else if (lower.includes('rumble.com')) {
      setPlatform('Rumble Video');
    } else if (lower.includes('instagram.com')) {
      setPlatform('Instagram Reel');
    } else if (lower.includes('facebook.com') || lower.includes('fb.watch')) {
      setPlatform('Facebook Reel');
    }
    if (/^https?:\/\/.+\..+/i.test(val.trim())) {
      fetchVideoMeta(val.trim());
    }
  };

  return (
    <div className="space-y-6">
      {toastMessage && (
        <div className="fixed bottom-5 right-5 z-50 bg-[#141414] text-white px-4 py-2.5 rounded-lg text-xs font-medium shadow-lg">
          {toastMessage}
        </div>
      )}

      {/* Manager Header + Tabs */}
      <div ref={formRef} className="bg-white border border-slate-200/90 rounded-xl shadow-xs p-6">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 border-b border-slate-200 pb-4">
          <div>
            <h2 className="text-xl font-bold text-[#141414]">Shorts &amp; Reels Manager</h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Curate short-form video stories and podcast audio dispatches.
            </p>
          </div>
          <div className="flex items-center gap-6 border-b sm:border-b-0 border-slate-100">
            <button
              type="button"
              onClick={() => setActiveSubTab('VIDEO')}
              className={`pb-2 text-xs font-mono font-bold uppercase tracking-wider border-b-2 transition-colors cursor-pointer ${
                activeSubTab === 'VIDEO'
                  ? 'border-[#141414] text-[#141414]'
                  : 'border-transparent text-slate-400 hover:text-slate-700'
              }`}
            >
              Video Section
            </button>
            <button
              type="button"
              onClick={() => setActiveSubTab('PODCAST')}
              className={`pb-2 text-xs font-mono font-bold uppercase tracking-wider border-b-2 transition-colors cursor-pointer ${
                activeSubTab === 'PODCAST'
                  ? 'border-[#141414] text-[#141414]'
                  : 'border-transparent text-slate-400 hover:text-slate-700'
              }`}
            >
              Podcast
            </button>
          </div>
        </div>

        {/* VIDEO SECTION FORM + LIVE PREVIEW */}
        {activeSubTab === 'VIDEO' && (
          <div className="mt-6 grid grid-cols-1 lg:grid-cols-12 gap-6">
            <form onSubmit={handleSaveVideo} className="lg:col-span-8 grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="md:col-span-2 flex items-center justify-between">
                <h3 className="text-sm font-bold text-[#141414]">
                  {editingSlot ? `Edit Short & Reel (Slot #${editingSlot})` : 'Add / Update Short & Reel'}
                </h3>
                {editingSlot && (
                  <button
                    type="button"
                    onClick={resetVideoForm}
                    className="px-3 py-1 text-xs font-semibold border border-slate-200 rounded-lg hover:bg-slate-50 cursor-pointer"
                  >
                    Cancel Edit
                  </button>
                )}
              </div>

              <div>
                <label className="block text-[11px] font-mono font-semibold uppercase tracking-wider text-slate-500 mb-1.5">
                  Target Slot (1 to 5)
                </label>
                <select
                  value={slotNumber}
                  onChange={(e) => setSlotNumber(Number(e.target.value))}
                  className="w-full h-10 px-3 text-xs border border-slate-200 rounded-lg bg-white focus:outline-none focus:border-slate-400"
                >
                  {videoSlots.map((num) => (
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
                  {VIDEO_PLATFORMS.map((p) => (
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
                    onChange={(e) => handleVideoUrlChange(e.target.value)}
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
                  Title / Heading *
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

              <div className="md:col-span-2">
                <label className="block text-[11px] font-mono font-semibold uppercase tracking-wider text-slate-500 mb-1.5">
                  Sub Heading (Optional)
                </label>
                <input
                  type="text"
                  value={subheading}
                  onChange={(e) => setSubheading(e.target.value)}
                  placeholder="Enter sub heading..."
                  className="w-full h-10 px-3 text-xs border border-slate-200 rounded-lg focus:outline-none focus:border-slate-400"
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
                <div className="mt-2">
                  <label className="block text-[10px] font-mono font-semibold uppercase tracking-wider text-slate-500 mb-1">
                    OR UPLOAD CUSTOM THUMBNAIL
                  </label>
                  <input
                    ref={videoThumbInputRef}
                    type="file"
                    accept="image/*"
                    disabled={uploadingThumb}
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (f) handleUploadThumbnail(f, 'video');
                    }}
                    className="block w-full text-xs text-slate-500 file:mr-3 file:py-1.5 file:px-3 file:rounded-full file:border-0 file:text-xs file:font-semibold file:bg-slate-100 file:text-slate-700 hover:file:bg-slate-200 cursor-pointer"
                  />
                </div>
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
                  disabled={isSavingVideo}
                  className="px-6 h-10 bg-[#0B1E36] hover:bg-black text-white text-xs font-bold uppercase tracking-wider rounded-lg cursor-pointer disabled:opacity-50"
                >
                  {isSavingVideo ? 'Saving...' : `Save Slot #${slotNumber}`}
                </button>
              </div>
            </form>

            {/* Live Feed Preview */}
            <div className="lg:col-span-4 border border-slate-200 rounded-xl p-4 bg-slate-50/50 flex flex-col items-center justify-center">
              <div className="text-[10px] font-mono font-bold uppercase tracking-widest text-slate-400 mb-3">
                LIVE FEED PREVIEW
              </div>
              <div className="w-[170px] h-[270px] rounded-lg bg-black relative overflow-hidden shadow-md flex flex-col justify-between p-3 text-white">
                {thumbnailUrl && (
                  <img
                    src={resolveMediaUrl(thumbnailUrl)}
                    alt={title || 'Preview'}
                    className="absolute inset-0 w-full h-full object-cover opacity-70"
                  />
                )}
                <div className="relative z-10">
                  <span className="px-2 py-0.5 text-[9px] font-bold uppercase bg-red-600 rounded">
                    {platform}
                  </span>
                </div>
                <div className="relative z-10 flex items-center justify-center">
                  <div className="w-9 h-9 rounded-full border border-white/60 bg-black/40 flex items-center justify-center text-xs">
                    ▶
                  </div>
                </div>
                <div className="relative z-10 space-y-0.5">
                  <div className="text-xs font-bold line-clamp-2">{title || 'Short Video Title'}</div>
                  {subheading && (
                    <div className="text-[10px] text-white/80 line-clamp-1">{subheading}</div>
                  )}
                  <div className="text-[10px] text-white/70">▶ {duration || '0:45'}</div>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* PODCAST FORM + LIVE PREVIEW */}
        {activeSubTab === 'PODCAST' && (
          <div className="mt-6 grid grid-cols-1 lg:grid-cols-12 gap-6">
            <form onSubmit={handleSavePodcast} className="lg:col-span-8 grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="md:col-span-2 flex items-center justify-between">
                <div>
                  <h3 className="text-sm font-bold text-[#141414]">
                    {editingPodSlot ? `Edit Podcast Audio (Slot #${editingPodSlot})` : 'Add New Podcast Audio'}
                  </h3>
                  <p className="text-xs text-slate-500">Paste any Apple Podcasts or Spotify link.</p>
                </div>
                {editingPodSlot && (
                  <button
                    type="button"
                    onClick={resetPodcastForm}
                    className="px-3 py-1 text-xs font-semibold border border-slate-200 rounded-lg hover:bg-slate-50 cursor-pointer"
                  >
                    Cancel Edit
                  </button>
                )}
              </div>

              <div>
                <label className="block text-[11px] font-mono font-semibold uppercase tracking-wider text-slate-500 mb-1.5">
                  URL *
                </label>
                <input
                  type="url"
                  value={podUrl}
                  onChange={(e) => handlePodUrlChange(e.target.value)}
                  placeholder="https://podcasts.apple.com/... or https://open.spotify.com/..."
                  className="w-full h-10 px-3 text-xs border border-slate-200 rounded-lg focus:outline-none focus:border-slate-400"
                  required
                />
              </div>

              <div>
                <label className="block text-[11px] font-mono font-semibold uppercase tracking-wider text-slate-500 mb-1.5">
                  Platform
                </label>
                <select
                  value={podPlatform}
                  onChange={(e) => setPodPlatform(e.target.value)}
                  className="w-full h-10 px-3 text-xs border border-slate-200 rounded-lg bg-white focus:outline-none focus:border-slate-400"
                >
                  {PODCAST_PLATFORMS.map((p) => (
                    <option key={p} value={p}>
                      {p}
                    </option>
                  ))}
                </select>
              </div>

              <div className="md:col-span-2">
                <label className="block text-[11px] font-mono font-semibold uppercase tracking-wider text-slate-500 mb-1.5">
                  Title / Headline *
                </label>
                <input
                  type="text"
                  value={podTitle}
                  onChange={(e) => setPodTitle(e.target.value)}
                  placeholder="e.g. Supreme Court Hearing Highlights & Legal Analysis"
                  className="w-full h-10 px-3 text-xs border border-slate-200 rounded-lg focus:outline-none focus:border-slate-400"
                  required
                />
              </div>

              <div className="md:col-span-2">
                <label className="block text-[11px] font-mono font-semibold uppercase tracking-wider text-slate-500 mb-1.5">
                  Sub Heading (Optional)
                </label>
                <input
                  type="text"
                  value={podSubheading}
                  onChange={(e) => setPodSubheading(e.target.value)}
                  placeholder="Enter sub heading..."
                  className="w-full h-10 px-3 text-xs border border-slate-200 rounded-lg focus:outline-none focus:border-slate-400"
                />
              </div>

              <div className="md:col-span-2">
                <label className="block text-[11px] font-mono font-semibold uppercase tracking-wider text-slate-500 mb-1.5">
                  Cover Image / Thumbnail URL
                </label>
                <input
                  type="text"
                  value={podThumbnailUrl}
                  onChange={(e) => setPodThumbnailUrl(e.target.value)}
                  placeholder="https://..."
                  className="w-full h-10 px-3 text-xs border border-slate-200 rounded-lg focus:outline-none focus:border-slate-400"
                />
                <div className="mt-2">
                  <label className="block text-[10px] font-mono font-semibold uppercase tracking-wider text-slate-500 mb-1">
                    OR UPLOAD CUSTOM THUMBNAIL
                  </label>
                  <input
                    ref={podThumbInputRef}
                    type="file"
                    accept="image/*"
                    disabled={uploadingThumb}
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (f) handleUploadThumbnail(f, 'podcast');
                    }}
                    className="block w-full text-xs text-slate-500 file:mr-3 file:py-1.5 file:px-3 file:rounded-full file:border-0 file:text-xs file:font-semibold file:bg-slate-100 file:text-slate-700 hover:file:bg-slate-200 cursor-pointer"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-mono font-semibold uppercase tracking-wider text-slate-500 mb-1.5">
                  Duration
                </label>
                <input
                  type="text"
                  value={podDuration}
                  onChange={(e) => setPodDuration(e.target.value)}
                  placeholder="20:26"
                  className="w-full h-10 px-3 text-xs border border-slate-200 rounded-lg focus:outline-none focus:border-slate-400"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-mono font-semibold uppercase tracking-wider text-slate-500 mb-1.5">
                    Target Slot (1 to 4)
                  </label>
                  <select
                    value={podSlotNumber}
                    onChange={(e) => setPodSlotNumber(Number(e.target.value))}
                    className="w-full h-10 px-3 text-xs border border-slate-200 rounded-lg bg-white focus:outline-none focus:border-slate-400"
                  >
                    {podcastSlots.map((num) => (
                      <option key={num} value={num}>
                        Slot #{num}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] font-mono font-semibold uppercase tracking-wider text-slate-500 mb-1.5">
                    Status
                  </label>
                  <select
                    value={podStatus}
                    onChange={(e) => setPodStatus(e.target.value)}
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
                  disabled={isSavingPodcast}
                  className="px-6 h-10 bg-[#0B1E36] hover:bg-black text-white text-xs font-bold uppercase tracking-wider rounded-lg cursor-pointer disabled:opacity-50"
                >
                  {isSavingPodcast ? 'Saving...' : `Add to Feed (Slot #${podSlotNumber})`}
                </button>
              </div>
            </form>

            {/* Live Feed Preview */}
            <div className="lg:col-span-4 border border-slate-200 rounded-xl p-4 bg-slate-50/50 flex flex-col items-center justify-center">
              <div className="text-[10px] font-mono font-bold uppercase tracking-widest text-slate-400 mb-3">
                LIVE FEED PREVIEW
              </div>
              <div className="w-[170px] h-[270px] rounded-lg bg-black relative overflow-hidden shadow-md flex flex-col justify-between p-3 text-white">
                {podThumbnailUrl && (
                  <img
                    src={resolveMediaUrl(podThumbnailUrl)}
                    alt={podTitle || 'Preview'}
                    className="absolute inset-0 w-full h-full object-cover opacity-70"
                  />
                )}
                <div className="relative z-10">
                  <span className="px-2 py-0.5 text-[9px] font-bold uppercase bg-purple-600 rounded">
                    {podPlatform}
                  </span>
                </div>
                <div className="relative z-10 flex items-center justify-center">
                  <div className="w-9 h-9 rounded-full border border-white/60 bg-black/40 flex items-center justify-center text-xs">
                    ▶
                  </div>
                </div>
                <div className="relative z-10 space-y-0.5">
                  <div className="text-xs font-bold line-clamp-2">{podTitle || 'Podcast Episode Title'}</div>
                  {podSubheading && (
                    <div className="text-[10px] text-white/80 line-clamp-1">{podSubheading}</div>
                  )}
                  <div className="text-[10px] text-white/70">▶ {podDuration || '0:45'}</div>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* SLOTS GRID: VIDEO SECTION (6 SLOTS) */}
      {activeSubTab === 'VIDEO' && (
        <div className="bg-white border border-slate-200/90 rounded-xl shadow-xs p-6">
          <div className="flex items-center justify-between border-b border-slate-100 pb-4 mb-5">
            <h3 className="text-base font-bold text-[#141414]">
              Current Shorts &amp; Reels (6 Dedicated Slots)
            </h3>
            <button
              type="button"
              onClick={fetchShorts}
              className="px-3 py-1.5 text-[11px] font-mono font-semibold uppercase tracking-wider border border-slate-200 rounded-lg hover:bg-slate-50 cursor-pointer"
            >
              REFRESH
            </button>
          </div>

          {loadingShorts ? (
            <div className="py-12 text-center text-xs text-slate-400">Loading slots...</div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {videoSlots.map((slotNum) => {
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
                          {item.subheading && (
                            <p className="text-[11px] text-slate-500 line-clamp-1 mt-0.5">{item.subheading}</p>
                          )}
                        </div>
                        <div className="flex items-center gap-2 pt-2 border-t border-slate-200/70">
                          <button
                            type="button"
                            onClick={() => handleEditVideoSlot(slotNum, item)}
                            className="flex-1 py-1.5 text-[11px] font-semibold border border-slate-200 bg-white rounded hover:bg-slate-50 cursor-pointer"
                          >
                            Edit
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteVideoSlot(slotNum)}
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
                          onClick={() => handleEditVideoSlot(slotNum)}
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
      )}

      {/* SLOTS GRID: PODCAST (4 SLOTS) */}
      {activeSubTab === 'PODCAST' && (
        <div className="bg-white border border-slate-200/90 rounded-xl shadow-xs p-6">
          <div className="flex items-center justify-between border-b border-slate-100 pb-4 mb-5">
            <h3 className="text-base font-bold text-[#141414]">
              Current Podcast Slots (4 Dedicated Slots)
            </h3>
            <button
              type="button"
              onClick={fetchPodcasts}
              className="px-3 py-1.5 text-[11px] font-mono font-semibold uppercase tracking-wider border border-slate-200 rounded-lg hover:bg-slate-50 cursor-pointer"
            >
              REFRESH
            </button>
          </div>

          {loadingPodcasts ? (
            <div className="py-12 text-center text-xs text-slate-400">Loading podcast slots...</div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {podcastSlots.map((slotNum) => {
                const item = podcasts.find((p) => p.slot_number === slotNum);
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
                            <div className="w-full h-32 bg-neutral-900 rounded-lg overflow-hidden mb-3">
                              <img
                                src={resolveMediaUrl(item.thumbnail_url)}
                                alt={item.title}
                                className="w-full h-full object-cover"
                              />
                            </div>
                          )}
                          <div className="text-[10px] font-bold uppercase tracking-wider text-purple-600 mb-1">
                            {item.platform} {item.duration ? `• ${item.duration}` : ''}
                          </div>
                          <h4 className="text-xs font-bold text-[#141414] line-clamp-2">{item.title}</h4>
                          {item.subheading && (
                            <p className="text-[11px] text-slate-500 line-clamp-1 mt-0.5">{item.subheading}</p>
                          )}
                        </div>
                        <div className="flex items-center gap-2 pt-2 border-t border-slate-200/70">
                          <button
                            type="button"
                            onClick={() => handleEditPodcastSlot(slotNum, item)}
                            className="flex-1 py-1.5 text-[11px] font-semibold border border-slate-200 bg-white rounded hover:bg-slate-50 cursor-pointer"
                          >
                            Edit
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeletePodcastSlot(slotNum)}
                            className="flex-1 py-1.5 text-[11px] font-semibold border border-red-200 bg-white text-red-600 rounded hover:bg-red-50 cursor-pointer"
                          >
                            Delete
                          </button>
                        </div>
                      </div>
                    ) : (
                      <div className="p-6 flex-1 flex flex-col items-center justify-center text-center">
                        <p className="text-xs text-slate-400 mb-3">[Empty Slot #{slotNum}]</p>
                        <button
                          type="button"
                          onClick={() => handleEditPodcastSlot(slotNum)}
                          className="px-3.5 py-1.5 text-xs font-semibold bg-white border border-slate-200 rounded-lg hover:bg-slate-50 cursor-pointer"
                        >
                          + Add Feed
                        </button>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

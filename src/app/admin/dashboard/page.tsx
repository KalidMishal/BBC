'use client';

import React, { Suspense, useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { CheckCircle2, Download, FileText, Users } from 'lucide-react';
import ProfileDrawer from '../../../components/ProfileDrawer';
import ReaderProfileSettingsModal from '../../../components/ReaderProfileSettingsModal';
import BrandLogo from '../../../components/BrandLogo';
import { SkeletonPage, Spinner } from '../../../components/Skeletons';
import UsersTab from './UsersTab';
import InquiriesTab from './InquiriesTab';
import LeadershipTab from './LeadershipTab';
import ContributorFormTab from './ContributorFormTab';
import NewsletterTab from './NewsletterTab';
import ShortsReelsTab from './ShortsReelsTab';
import SubscriptionRequestsTab from './SubscriptionRequestsTab';
import ManageAdsTab from './ManageAdsTab';
import { API_BASE_URL, resolveMediaUrl } from '../../../lib/api';
import {
  authHeaders,
  clearAuthSession,
  getAuthToken,
  getDisplayName,
  getRoleDashboardPath,
  getStoredUser,
  updateStoredUser,
} from '../../../lib/auth';
import {
  BBC_ALL_CATEGORY_OPTIONS,
  BBC_PLACEMENTS,
} from '../../../data/editorialConfig';
import { AuthUser, EditorialPost } from '../../../types';

type AdminTabKey =
  | 'overview'
  | 'newsletter'
  | 'publishedPosts'
  | 'users'
  | 'leadership'
  | 'manageAds'
  | 'contactSubmissions'
  | 'advertiseLeads'
  | 'subscriptionRequests'
  | 'databaseBackups'
  | 'shortsReels'
  | 'manageJobs'
  | 'contributorForm';

interface AdminSidebarItem {
  key: AdminTabKey;
  label: string;
  description: string;
}

const ADMIN_NAV_ITEMS: AdminSidebarItem[] = [
  {
    key: 'overview',
    label: 'Overview',
    description: 'Editorial review queue and newsroom operations overview.',
  },
  {
    key: 'newsletter',
    label: 'Newsletter',
    description: 'Scheduled reader briefings and BBC editorial newsletter editions.',
  },
  {
    key: 'publishedPosts',
    label: 'Published Posts',
    description: 'Manage live BBC articles, homepage placements, and category assignments.',
  },
  {
    key: 'users',
    label: 'Users',
    description: 'Administer Reader, Writer, and Admin accounts and editorial roles.',
  },
  {
    key: 'manageAds',
    label: 'Manage Ads',
    description: 'Configure sponsorship slots and commercial campaign placements.',
  },
  {
    key: 'contactSubmissions',
    label: 'Contact Us Submissions',
    description: 'Review incoming reader inquiries and newsroom tips.',
  },
  {
    key: 'advertiseLeads',
    label: 'Advertise Leads',
    description: 'Track commercial advertising inquiries and partner proposals.',
  },
  {
    key: 'subscriptionRequests',
    label: 'Subscription Requests',
    description: 'Review institutional and reader subscription requests.',
  },
  {
    key: 'databaseBackups',
    label: 'Database Backups',
    description: 'Inspect automated snapshots and recovery archives for the bbc database.',
  },
  {
    key: 'shortsReels',
    label: 'Shorts & Reels',
    description: 'Curate vertical video dispatches and Watch highlight reels.',
  },
  {
    key: 'leadership',
    label: 'Leadership',
    description: 'Manage leadership sections and team members shown on /leadership.',
  },
  {
    key: 'contributorForm',
    label: 'Contributor Form',
    description: 'Review freelance correspondent pitches and guest column applications.',
  },
];

const VALID_TAB_KEYS = new Set<AdminTabKey>(ADMIN_NAV_ITEMS.map((i) => i.key));

function formatDate(dateStr?: string | null): string {
  if (!dateStr) return 'Recently';
  const parsed = new Date(dateStr);
  if (Number.isNaN(parsed.getTime())) return dateStr;
  return parsed.toLocaleDateString('en-GB', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

function formatSubmittedTimestamp(dateStr?: string | null): string {
  if (!dateStr) return 'Recently';
  const parsed = new Date(dateStr);
  if (Number.isNaN(parsed.getTime())) return dateStr;
  return parsed.toLocaleDateString('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

function getPostExcerpt(post: EditorialPost): string {
  const raw =
    post.cardSummary ||
    post.card_summary ||
    post.subtitle ||
    post.summary ||
    '';
  const cleaned = raw.trim();
  if (cleaned) return cleaned;
  const plain = (post.content || '')
    .replace(/<[^>]+>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  return plain;
}

function AdminDashboardContent() {
  const router = useRouter();
  const searchParams = useSearchParams();

  const [authChecked, setAuthChecked] = useState(false);
  const [user, setUser] = useState<AuthUser | null>(null);
  const [activeTab, setActiveTab] = useState<AdminTabKey>('overview');

  // Pending queue state
  const [pendingPosts, setPendingPosts] = useState<EditorialPost[]>([]);
  const [loadingPending, setLoadingPending] = useState(true);
  const [pendingError, setPendingError] = useState('');

  // Published posts management state
  const [publishedPosts, setPublishedPosts] = useState<EditorialPost[]>([]);
  const [loadingPublished, setLoadingPublished] = useState(false);
  const [publishedError, setPublishedError] = useState('');
  const [pubSearch, setPubSearch] = useState('');
  const [pubCategory, setPubCategory] = useState('');
  const [pubPlacement, setPubPlacement] = useState('');
  const [pubSortByViews, setPubSortByViews] = useState(false);
  const [pubPage, setPubPage] = useState(1);
  const [pubTotal, setPubTotal] = useState(0);
  const [pubTotalLive, setPubTotalLive] = useState(0);
  const [pubTotalPages, setPubTotalPages] = useState(1);

  // Global metrics
  const [totalUsersCount, setTotalUsersCount] = useState(0);

  // Delete published post modal
  const [deletingPost, setDeletingPost] = useState<EditorialPost | null>(null);
  const [isDeletingPost, setIsDeletingPost] = useState(false);
  const [isBackingUp, setIsBackingUp] = useState(false);

  // Drawer / Settings / Mobile nav
  const [isDrawerOpen, setIsDrawerOpen] = useState(false);
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);

  const [profileData, setProfileData] = useState({
    fullName: '',
    bio: '',
    linkedin: '',
    photo: '',
  });

  useEffect(() => {
    const tabParam = searchParams.get('tab') as AdminTabKey | null;
    if (tabParam && VALID_TAB_KEYS.has(tabParam)) {
      setActiveTab(tabParam);
    }
  }, [searchParams]);

  const fetchPendingPosts = useCallback(async () => {
    if (!getAuthToken()) return;
    setLoadingPending(true);
    setPendingError('');
    try {
      const res = await fetch(`${API_BASE_URL}/admin/pending-posts`, {
        headers: authHeaders(),
        cache: 'no-store',
      });
      if (res.status === 401) {
        clearAuthSession();
        router.replace('/login?redirect=' + encodeURIComponent('/admin/dashboard'));
        return;
      }
      const data = await res.json();
      if (res.ok && data.success && Array.isArray(data.posts)) {
        setPendingPosts(data.posts);
      } else {
        setPendingError(data.message || 'Failed to load pending review queue');
      }
    } catch {
      setPendingError('Network error while loading pending review queue');
    } finally {
      setLoadingPending(false);
    }
  }, [router]);

  const fetchPublishedPosts = useCallback(async () => {
    if (!getAuthToken()) return;
    setLoadingPublished(true);
    setPublishedError('');
    try {
      const params = new URLSearchParams({
        page: String(pubPage),
        limit: '15',
      });
      if (pubSearch.trim()) params.set('search', pubSearch.trim());
      if (pubCategory) params.set('category', pubCategory);
      if (pubPlacement) params.set('placement', pubPlacement);
      if (pubSortByViews) params.set('sortByViews', 'true');

      const res = await fetch(
        `${API_BASE_URL}/admin/published-posts?${params.toString()}`,
        {
          headers: authHeaders(),
          cache: 'no-store',
        }
      );
      if (res.status === 401) {
        clearAuthSession();
        router.replace('/login?redirect=' + encodeURIComponent('/admin/dashboard'));
        return;
      }
      const data = await res.json();
      if (res.ok && data.success && Array.isArray(data.posts)) {
        setPublishedPosts(data.posts);
        setPubTotal(Number(data.total ?? data.posts.length));
        setPubTotalLive(Number(data.totalLive ?? data.total ?? 0));
        setPubTotalPages(Number(data.totalPages ?? 1));
      } else {
        setPublishedError(data.message || 'Failed to load published articles');
      }
    } catch {
      setPublishedError('Network error while loading published articles');
    } finally {
      setLoadingPublished(false);
    }
  }, [pubPage, pubSearch, pubCategory, pubPlacement, pubSortByViews, router]);

  useEffect(() => {
    const token = getAuthToken();
    const stored = getStoredUser();

    if (!token || !stored) {
      router.replace('/login?redirect=' + encodeURIComponent('/admin/dashboard'));
      return;
    }

    if (stored.role !== 'admin') {
      router.replace(getRoleDashboardPath(stored.role));
      return;
    }

    setUser(stored);
    setProfileData({
      fullName: getDisplayName(stored),
      bio: stored.bio || '',
      linkedin: stored.linkedin_url || '',
      photo: stored.profile_picture || '',
    });
    setAuthChecked(true);

    // Sync own profile + dashboard metrics
    fetch(`${API_BASE_URL}/users/${stored.id}`, {
      headers: authHeaders(),
      cache: 'no-store',
    })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (data?.success && data.user) {
          const updated = updateStoredUser({
            name: data.user.name || data.user.fullName || stored.name,
            fullName: data.user.fullName || data.user.name || stored.fullName,
            bio: data.user.bio ?? '',
            profile_picture: data.user.profile_picture ?? '',
            linkedin_url: data.user.linkedin_url ?? '',
          });
          if (updated) setUser(updated);
          setProfileData({
            fullName: data.user.name || data.user.fullName || getDisplayName(stored),
            bio: data.user.bio || '',
            linkedin: data.user.linkedin_url || '',
            photo: data.user.profile_picture || '',
          });
        }
      })
      .catch(() => {});

    fetch(`${API_BASE_URL}/admin/users`, {
      headers: authHeaders(),
      cache: 'no-store',
    })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (data?.success && Array.isArray(data.users)) {
          setTotalUsersCount(data.users.length);
        }
      })
      .catch(() => {});

    fetchPendingPosts();
  }, [router, fetchPendingPosts]);

  // Fetch published posts initially and whenever active tab or filters change
  useEffect(() => {
    if (!authChecked) return;
    fetchPublishedPosts();
  }, [authChecked, fetchPublishedPosts]);

  useEffect(() => {
    const handleSync = () => {
      const updated = getStoredUser();
      if (updated) {
        setUser(updated);
        setProfileData({
          fullName: getDisplayName(updated),
          bio: updated.bio || '',
          linkedin: updated.linkedin_url || '',
          photo: updated.profile_picture || '',
        });
      }
    };
    window.addEventListener('userProfileUpdated', handleSync);
    return () => window.removeEventListener('userProfileUpdated', handleSync);
  }, []);

  const handleSelectTab = (tab: AdminTabKey) => {
    setActiveTab(tab);
    setMobileNavOpen(false);
    router.replace(`/admin/dashboard?tab=${tab}`, { scroll: false });
  };

  const handleDeletePublishedPost = async () => {
    if (!deletingPost || isDeletingPost) return;
    setIsDeletingPost(true);
    setPublishedError('');
    try {
      const res = await fetch(
        `${API_BASE_URL}/posts/${encodeURIComponent(deletingPost.id)}`,
        {
          method: 'DELETE',
          headers: authHeaders(),
        }
      );
      const data = await res.json();
      if (!res.ok || !data.success) {
        setPublishedError(data.message || 'Failed to delete article');
        setDeletingPost(null);
        return;
      }
      setDeletingPost(null);
      await fetchPublishedPosts();
    } catch {
      setPublishedError('Network error while deleting article');
    } finally {
      setIsDeletingPost(false);
    }
  };

  const handleSignOut = () => {
    clearAuthSession();
    router.push('/');
  };

  const handleBackupArticlesZip = async () => {
    if (isBackingUp) return;
    setIsBackingUp(true);
    try {
      const res = await fetch(`${API_BASE_URL}/admin/backup-articles-zip`, {
        headers: authHeaders(),
      });
      if (!res.ok) {
        throw new Error('Failed to generate articles backup');
      }
      const blob = await res.blob();
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `bbc_articles_backup_${new Date().toISOString().slice(0, 10)}.zip`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.URL.revokeObjectURL(url);
    } catch (err) {
      console.error('Backup download error:', err);
    } finally {
      setIsBackingUp(false);
    }
  };

  if (!authChecked || !user) {
    return <SkeletonPage />;
  }

  const activeNavMeta =
    ADMIN_NAV_ITEMS.find((i) => i.key === activeTab) || ADMIN_NAV_ITEMS[0];
  const displayName = profileData.fullName || getDisplayName(user);
  const firstName = displayName.trim().split(' ')[0] || displayName;
  const avatarSrc = resolveMediaUrl(profileData.photo || user.profile_picture);

  return (
    <div className="min-h-screen bg-[#f4f5f7] flex font-sans text-[#141414]">
      {/* Mobile Sidebar Backdrop */}
      {mobileNavOpen && (
        <div
          className="fixed inset-0 bg-black/50 z-40 lg:hidden"
          onClick={() => setMobileNavOpen(false)}
        />
      )}

      {/* Left Dark Editorial Control Sidebar (12 NY Capital Items) */}
      <aside
        className={`fixed lg:sticky top-0 left-0 z-50 h-screen w-[330px] bg-[#131a26] text-white flex flex-col justify-between flex-shrink-0 transition-transform duration-200 ${
          mobileNavOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'
        }`}
      >
        <div className="p-5 overflow-y-auto custom-scrollbar flex-1">
          {/* Centered Brand Logo */}
          <div className="flex justify-center mb-6 pt-1">
            <Link
              href="/"
              scroll={true}
              onClick={() => window.scrollTo({ top: 0, behavior: 'instant' })}
              className="flex items-center cursor-pointer hover:opacity-90 transition-opacity"
              aria-label="Washington States News Home"
            >
              <BrandLogo onDark className="rounded-none" mainClassName="h-6" />
            </Link>
          </div>

          <Link
            href="/"
            scroll={true}
            onClick={() => window.scrollTo({ top: 0, behavior: 'instant' })}
            className="w-full mb-5 px-3 py-2.5 rounded border border-slate-700 text-[14px] font-bold text-slate-200 hover:bg-slate-800 flex items-center gap-2 transition-colors cursor-pointer"
          >
            <svg
              width="15"
              height="15"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.2"
            >
              <line x1="19" y1="12" x2="5" y2="12" />
              <polyline points="12 19 5 12 12 5" />
            </svg>
            <span>Back to Home</span>
          </Link>

          <div className="text-[12px] font-bold uppercase tracking-widest text-slate-400 px-2 mb-2.5">
            Admin Modules
          </div>

          <nav className="space-y-1">
            {ADMIN_NAV_ITEMS.map((item) => {
              const isActive = activeTab === item.key;
              const badgeValue =
                item.key === 'overview'
                  ? pendingPosts.length
                  : item.key === 'publishedPosts'
                  ? pubTotalLive
                  : item.key === 'users' && totalUsersCount > 0
                  ? totalUsersCount
                  : null;

              return (
                <button
                  key={item.key}
                  type="button"
                  onClick={() => handleSelectTab(item.key)}
                  className={`w-full flex items-center justify-between px-3 py-2.5 rounded text-[15px] font-medium transition-colors text-left cursor-pointer ${
                    isActive
                      ? 'bg-[#212c3f] text-white font-bold border-l-[3px] border-[#bb1919]'
                      : 'text-slate-300 hover:bg-slate-800/70 hover:text-white'
                  }`}
                >
                  <span className="truncate pr-2">{item.label}</span>
                  {badgeValue !== null && (
                    <span
                      className={`text-[12px] font-bold px-2 py-0.5 rounded-full flex-shrink-0 ${
                        isActive
                          ? 'bg-[#bb1919] text-white'
                          : 'bg-slate-800 text-slate-300'
                      }`}
                    >
                      {badgeValue}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>
        </div>
      </aside>

      {/* Main Column */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Top Bar */}
        <header className="bg-transparent px-4 sm:px-8 pt-6 pb-2 flex items-center justify-between">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileNavOpen(true)}
              className="lg:hidden p-2 rounded hover:bg-gray-100 text-neutral-700 cursor-pointer"
              aria-label="Open menu"
            >
              <svg
                width="20"
                height="20"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.2"
              >
                <line x1="3" y1="6" x2="21" y2="6" />
                <line x1="3" y1="12" x2="21" y2="12" />
                <line x1="3" y1="18" x2="21" y2="18" />
              </svg>
            </button>
            <div className="min-w-0">
              <h1 className="text-xl sm:text-2xl font-bold text-[#141414] truncate">
                My Workspace
              </h1>
              <p className="hidden sm:block text-sm text-neutral-500 truncate mt-0.5">
                Welcome back, {firstName || displayName} admin!
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setIsDrawerOpen(true)}
              className="flex items-center gap-2 py-1.5 px-2.5 rounded-full border border-gray-200 hover:border-gray-400 bg-white transition-colors cursor-pointer"
            >
              <div className="relative flex-shrink-0">
                <div className="w-7 h-7 rounded-full overflow-hidden bg-neutral-900 text-white text-xs font-bold flex items-center justify-center">
                  {avatarSrc ? (
                    <img
                      src={avatarSrc}
                      alt={displayName}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <span>{displayName.charAt(0).toUpperCase()}</span>
                  )}
                </div>
                <span
                  data-testid="admin-active-status-dot"
                  aria-label="Active user"
                  title="Active"
                  className="absolute -bottom-0.5 -right-0.5 w-2.5 h-2.5 bg-[#00be81] border-2 border-white rounded-full pointer-events-none shadow-xs"
                />
              </div>
              <span className="hidden md:inline text-xs font-bold text-neutral-800 max-w-[130px] truncate">
                {displayName}
              </span>
              <svg
                width="14"
                height="14"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.2"
                className="text-neutral-500"
              >
                <polyline points="6 9 12 15 18 9" />
              </svg>
            </button>
          </div>
        </header>

        {/* Workspace */}
        <main className="p-4 sm:p-8 flex-1 space-y-6">
          {/* Metric Summary Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div
                onClick={() => handleSelectTab('overview')}
                className="bg-white border border-slate-200/90 border-l-4 border-l-purple-500 rounded-xl px-6 py-6 shadow-xs hover:shadow-sm hover:border-slate-300 transition-all cursor-pointer flex items-center justify-between gap-4"
              >
                <div className="min-w-0">
                  <div className="text-xs font-mono font-semibold uppercase tracking-wider text-slate-500">
                    Active Reviews
                  </div>
                  <div className="mt-2.5 text-4xl font-bold text-[#0f172a] tabular-nums leading-none">
                    {pendingPosts.length}
                  </div>
                </div>
                <div className="w-11 h-11 rounded-lg bg-purple-50 text-purple-600 flex items-center justify-center flex-shrink-0 border border-purple-100">
                  <FileText className="w-5 h-5" />
                </div>
              </div>

              <div
                onClick={() => handleSelectTab('publishedPosts')}
                className="bg-white border border-slate-200/90 border-l-4 border-l-emerald-500 rounded-xl px-6 py-6 shadow-xs hover:shadow-sm hover:border-slate-300 transition-all cursor-pointer flex items-center justify-between gap-4"
              >
                <div className="min-w-0">
                  <div className="text-xs font-mono font-semibold uppercase tracking-wider text-slate-500">
                    Completed Releases
                  </div>
                  <div className="mt-2.5 text-4xl font-bold text-[#0f172a] tabular-nums leading-none">
                    {pubTotalLive}
                  </div>
                </div>
                <div className="w-11 h-11 rounded-lg bg-emerald-50 text-emerald-600 flex items-center justify-center flex-shrink-0 border border-emerald-100">
                  <CheckCircle2 className="w-5 h-5" />
                </div>
              </div>

              <div
                onClick={() => handleSelectTab('newsletter')}
                className="bg-white border border-slate-200/90 border-l-4 border-l-orange-500 rounded-xl px-6 py-6 shadow-xs hover:shadow-sm hover:border-slate-300 transition-all cursor-pointer flex items-center justify-between gap-4"
              >
                <div className="min-w-0">
                  <div className="text-xs font-mono font-semibold uppercase tracking-wider text-slate-500">
                    Newsletter Subs
                  </div>
                  <div className="mt-2.5 text-4xl font-bold text-[#0f172a] tabular-nums leading-none">
                    0
                  </div>
                </div>
                <div className="w-11 h-11 rounded-lg bg-orange-50 text-orange-600 flex items-center justify-center flex-shrink-0 border border-orange-100">
                  <Users className="w-5 h-5" />
                </div>
              </div>
          </div>

          {/* OVERVIEW TAB: Recent Projects (Pending Review) */}
          {activeTab === 'overview' && (
            <div className="bg-white border border-slate-200/90 rounded-xl shadow-xs p-6">
              <div className="border-b border-slate-100 pb-4 mb-5 flex items-center justify-between gap-3">
                <h2 className="text-[15px] font-bold text-[#0f172a]">
                  Recent Projects (Pending Review)
                </h2>
                <span className="bg-[#f1f5f9] text-slate-600 text-[11px] font-mono font-semibold px-3 py-1 rounded-md border border-slate-200/70">
                  Pending Count: {pendingPosts.length}
                </span>
              </div>

              {pendingError && (
                <div className="mb-5 p-3 bg-red-50 border border-red-200 text-red-700 text-xs font-medium rounded-lg">
                  {pendingError}
                </div>
              )}

              {loadingPending ? (
                <div className="border border-dashed border-slate-200 rounded-xl py-12 flex flex-col items-center justify-center gap-2 text-xs text-slate-500 font-mono">
                  <Spinner className="w-5 h-5 text-black" />
                  <span>Loading pending submissions...</span>
                </div>
              ) : pendingPosts.length === 0 ? (
                <div className="border border-dashed border-slate-200 rounded-xl py-12 px-6 flex flex-col items-center justify-center text-center bg-white">
                  <div className="w-11 h-11 rounded-xl bg-[#ecfdf5] text-[#10b981] flex items-center justify-center mb-3.5">
                    <CheckCircle2 className="w-5 h-5 stroke-[2]" />
                  </div>
                  <h3 className="font-serif font-bold text-[16px] text-[#0f172a] mb-1">
                    All Clear!
                  </h3>
                  <p className="text-[11.5px] font-mono text-slate-500 max-w-md leading-relaxed">
                    No articles are currently pending in the review queue. New
                    <br className="hidden sm:inline" /> drafts will appear here.
                  </p>
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[780px] text-left border-collapse">
                    <thead>
                      <tr className="border-b border-slate-200 text-[10px] font-mono font-semibold uppercase tracking-wider text-slate-400">
                        <th className="py-3 pr-4 w-[44%]">Article Details</th>
                        <th className="py-3 px-3">Category</th>
                        <th className="py-3 px-3">Author</th>
                        <th className="py-3 px-3">Submitted Date</th>
                        <th className="py-3 px-3">Status</th>
                        <th className="py-3 pl-3 text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {pendingPosts.map((post) => {
                        const thumbSrc = resolveMediaUrl(
                          post.imageUrl || post.image_url,
                          '/hero-lead.jpg'
                        );
                        const mainCat =
                          post.mainCategory ||
                          post.main_category ||
                          post.category ||
                          'Uncategorized';
                        const authorLabel =
                          post.authorName || post.author_name || 'Staff Writer';
                        const excerpt = getPostExcerpt(post);
                        const readMins = post.readDuration || post.read_duration || 5;

                        return (
                          <tr
                            key={post.id}
                            className="hover:bg-slate-50/70 transition-colors align-middle"
                          >
                            <td className="py-4 pr-4">
                              <div className="flex items-start gap-3.5 min-w-0">
                                <div className="w-14 h-14 rounded-lg overflow-hidden bg-slate-100 border border-slate-200 flex-shrink-0">
                                  <img
                                    src={thumbSrc}
                                    alt={post.title}
                                    onError={(e) => {
                                      (e.currentTarget as HTMLImageElement).src = '/hero-lead.jpg';
                                    }}
                                    className="w-full h-full object-cover"
                                  />
                                </div>
                                <div className="min-w-0 flex-1">
                                  <Link
                                    href={`/admin/review-post/${encodeURIComponent(post.id)}`}
                                    className="font-bold text-[13.5px] text-[#0f172a] hover:underline leading-snug line-clamp-1 block"
                                  >
                                    {post.title}
                                  </Link>
                                  {excerpt && (
                                    <p className="text-[11.5px] text-slate-500 leading-snug line-clamp-2 mt-0.5">
                                      {excerpt}
                                    </p>
                                  )}
                                  <div className="text-[10.5px] font-mono text-slate-400 mt-1">
                                    {readMins} min read
                                  </div>
                                </div>
                              </div>
                            </td>

                            <td className="py-4 px-3 whitespace-nowrap">
                              <span className="inline-block text-[10px] font-mono font-semibold uppercase tracking-wider px-2.5 py-1 rounded bg-amber-50 text-amber-800 border border-amber-200/70">
                                {mainCat}
                              </span>
                            </td>

                            <td className="py-4 px-3 whitespace-nowrap">
                              <Link
                                href={`/author/${encodeURIComponent(
                                  authorLabel.toLowerCase() === 'bbc news staff'
                                    ? 'bbc-news-staff'
                                    : authorLabel.trim().replace(/\s+/g, '-')
                                )}`}
                                className="text-xs font-medium text-slate-700 hover:underline"
                              >
                                {authorLabel}
                              </Link>
                            </td>

                            <td className="py-4 px-3 whitespace-nowrap text-[11px] font-mono text-slate-500">
                              {formatSubmittedTimestamp(post.updated_at || post.created_at)}
                            </td>

                            <td className="py-4 px-3 whitespace-nowrap">
                              <span className="inline-block text-[10px] font-mono font-bold uppercase tracking-wider px-2.5 py-1 rounded bg-amber-50 text-amber-700 border border-amber-200/80">
                                PENDING
                              </span>
                            </td>

                            <td className="py-4 pl-3 whitespace-nowrap text-right">
                              <Link
                                href={`/admin/review-post/${encodeURIComponent(post.id)}`}
                                className="inline-flex items-center justify-center px-4 py-1.5 bg-[#e8561a] hover:bg-[#cf4812] text-white text-[11px] font-bold uppercase tracking-wider rounded-md shadow-xs transition-colors"
                              >
                                OPEN
                              </Link>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}

          {/* PUBLISHED POSTS TAB */}
          {activeTab === 'publishedPosts' && (
            <div className="bg-white border border-slate-200/90 rounded-xl shadow-xs p-6 space-y-5">
              <div className="border-b border-slate-100 pb-4 flex flex-wrap items-center justify-between gap-3">
                <h2 className="text-[15px] font-bold text-[#0f172a]">
                  Published Posts
                </h2>
                <div className="flex items-center gap-2.5">
                  <span className="bg-[#f1f5f9] text-slate-600 text-[11px] font-mono font-semibold px-3 py-1.5 rounded-md border border-slate-200/70">
                    Live items: {pubTotal} / {pubTotalLive || pubTotal}
                  </span>
                  <button
                    type="button"
                    onClick={handleBackupArticlesZip}
                    disabled={isBackingUp}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-[#0f172a] hover:bg-black text-white text-xs font-bold rounded-md shadow-xs transition-colors cursor-pointer disabled:opacity-50"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>{isBackingUp ? 'Exporting...' : 'Backup Articles (ZIP)'}</span>
                  </button>
                </div>
              </div>

              {/* Filter Bar */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 p-3.5 bg-[#f8fafc] border border-slate-200/80 rounded-xl">
                <input
                  type="text"
                  value={pubSearch}
                  onChange={(e) => {
                    setPubSearch(e.target.value);
                    setPubPage(1);
                  }}
                  placeholder="Search headline or author..."
                  className="border border-slate-300 rounded-md px-3 py-2 text-xs text-slate-900 bg-white focus:outline-none focus:border-black"
                />

                <select
                  value={pubCategory}
                  onChange={(e) => {
                    setPubCategory(e.target.value);
                    setPubPage(1);
                  }}
                  className="border border-slate-300 rounded-md px-3 py-2 text-xs text-slate-900 bg-white focus:outline-none focus:border-black"
                >
                  <option value="">All Main Categories</option>
                  {BBC_ALL_CATEGORY_OPTIONS.map((cat) => (
                    <option key={cat} value={cat}>
                      {cat}
                    </option>
                  ))}
                </select>

                <select
                  value={pubPlacement}
                  onChange={(e) => {
                    setPubPlacement(e.target.value);
                    setPubPage(1);
                  }}
                  className="border border-slate-300 rounded-md px-3 py-2 text-xs text-slate-900 bg-white focus:outline-none focus:border-black"
                >
                  <option value="">All Homepage Placements</option>
                  {BBC_PLACEMENTS.map((p) => (
                    <option key={p.key} value={p.key}>
                      {p.label}
                    </option>
                  ))}
                </select>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setPubSortByViews((v) => !v);
                      setPubPage(1);
                    }}
                    className={`flex-1 px-3 py-2 rounded-md text-xs font-bold border transition-colors cursor-pointer ${
                      pubSortByViews
                        ? 'bg-black text-white border-black'
                        : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
                    }`}
                  >
                    {pubSortByViews ? '↓ By Views' : 'Sort: Views'}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setPubSearch('');
                      setPubCategory('');
                      setPubPlacement('');
                      setPubSortByViews(false);
                      setPubPage(1);
                    }}
                    className="px-3 py-2 rounded-md text-xs font-bold border border-slate-300 bg-white text-slate-600 hover:bg-slate-50 cursor-pointer"
                  >
                    Clear
                  </button>
                </div>
              </div>

              {publishedError && (
                <div className="p-3 bg-red-50 border border-red-200 text-red-700 text-xs font-medium rounded-lg">
                  {publishedError}
                </div>
              )}

              {loadingPublished ? (
                <div className="border border-dashed border-slate-200 rounded-xl py-12 flex flex-col items-center justify-center gap-2 text-xs font-mono text-slate-500">
                  <Spinner className="w-5 h-5 text-black" />
                  <span>Loading published BBC articles...</span>
                </div>
              ) : publishedPosts.length === 0 ? (
                <div className="border border-dashed border-slate-200 rounded-xl py-12 px-6 text-center text-xs font-mono text-slate-500">
                  No published articles match your filter criteria.
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[820px] text-left border-collapse">
                    <thead>
                      <tr className="border-b border-slate-200 text-[10px] font-mono font-semibold uppercase tracking-wider text-slate-400">
                        <th className="py-3 pr-4 w-[42%]">Article Details</th>
                        <th className="py-3 px-3">Category</th>
                        <th className="py-3 px-3">Author</th>
                        <th className="py-3 px-3">Metrics Desk</th>
                        <th className="py-3 pl-3 text-right">Delete Gate</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {publishedPosts.map((post) => {
                        const thumbSrc = resolveMediaUrl(
                          post.imageUrl || post.image_url,
                          '/hero-lead.jpg'
                        );
                        const mainCat =
                          post.mainCategory ||
                          post.main_category ||
                          post.category ||
                          'World News';
                        const articleHref = `/news/articles/${encodeURIComponent(
                          post.slug || post.id
                        )}`;
                        const authorLabel =
                          post.authorName || post.author_name || 'BBC News Staff';
                        const authorSlug =
                          authorLabel.toLowerCase() === 'bbc news staff'
                            ? 'bbc-news-staff'
                            : authorLabel.trim().replace(/\s+/g, '-');
                        const authorHref = `/author/${encodeURIComponent(authorSlug)}`;
                        const excerpt = getPostExcerpt(post);
                        const readMins = post.readDuration || post.read_duration || 5;

                        return (
                          <tr
                            key={post.id}
                            className="hover:bg-slate-50/70 transition-colors align-middle"
                          >
                            <td className="py-4 pr-4">
                              <div className="flex items-start gap-3.5 min-w-0">
                                <div className="w-14 h-14 rounded-lg overflow-hidden bg-slate-100 border border-slate-200 flex-shrink-0">
                                  <img
                                    src={thumbSrc}
                                    alt={post.title}
                                    onError={(e) => {
                                      (e.currentTarget as HTMLImageElement).src = '/hero-lead.jpg';
                                    }}
                                    className="w-full h-full object-cover"
                                  />
                                </div>
                                <div className="min-w-0 flex-1">
                                  <Link
                                    href={articleHref}
                                    className="font-bold text-[13.5px] text-[#0f172a] hover:underline leading-snug line-clamp-1 block"
                                  >
                                    {post.title}
                                  </Link>
                                  {excerpt && (
                                    <p className="text-[11.5px] text-slate-500 leading-snug line-clamp-2 mt-0.5">
                                      {excerpt}
                                    </p>
                                  )}
                                  <div className="text-[10.5px] font-mono text-slate-400 mt-1">
                                    {readMins} min read
                                  </div>
                                </div>
                              </div>
                            </td>

                            <td className="py-4 px-3 whitespace-nowrap">
                              <span className="inline-block text-[10px] font-mono font-semibold uppercase tracking-wider px-2.5 py-1 rounded bg-amber-50 text-amber-800 border border-amber-200/70 whitespace-nowrap">
                                {mainCat}
                              </span>
                            </td>

                            <td className="py-4 px-3 whitespace-nowrap">
                              <Link
                                href={authorHref}
                                className="text-xs font-medium text-slate-700 hover:underline"
                              >
                                {authorLabel}
                              </Link>
                            </td>

                            <td className="py-4 px-3 whitespace-nowrap">
                              <div className="text-[11px] font-mono text-slate-500 space-y-1">
                                <div className="font-semibold text-slate-800">
                                  {(post.views || 0).toLocaleString()} views
                                </div>
                                <div>{formatDate(post.published_at || post.created_at)}</div>
                              </div>
                            </td>

                            <td className="py-4 pl-3 whitespace-nowrap text-right">
                              <div className="inline-flex items-center justify-end gap-1.5">
                                <Link
                                  href={articleHref}
                                  className="px-2.5 py-1.5 border border-slate-300 rounded-md text-[11px] font-bold text-slate-700 bg-white hover:bg-slate-50"
                                >
                                  View
                                </Link>
                                <Link
                                  href={`/admin/review-post/${encodeURIComponent(post.id)}`}
                                  className="px-2.5 py-1.5 bg-[#0f172a] text-white rounded-md text-[11px] font-bold hover:bg-slate-800"
                                >
                                  Edit
                                </Link>
                                <button
                                  type="button"
                                  onClick={() => setDeletingPost(post)}
                                  className="px-2.5 py-1.5 bg-red-50 text-[#bb1919] border border-red-200 rounded-md text-[11px] font-bold hover:bg-red-100 cursor-pointer"
                                >
                                  Delete
                                </button>
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}

              {/* Pagination */}
              {pubTotalPages > 1 && (
                <div className="pt-4 border-t border-slate-100 flex items-center justify-between text-xs font-mono">
                  <span className="text-slate-500">
                    Showing page {pubPage} of {pubTotalPages} ({pubTotal} results)
                  </span>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      disabled={pubPage <= 1}
                      onClick={() => setPubPage((p) => Math.max(1, p - 1))}
                      className="px-3 py-1.5 border border-slate-300 rounded-md font-bold bg-white hover:bg-slate-50 disabled:opacity-40 cursor-pointer"
                    >
                      Previous
                    </button>
                    <button
                      type="button"
                      disabled={pubPage >= pubTotalPages}
                      onClick={() => setPubPage((p) => Math.min(pubTotalPages, p + 1))}
                      className="px-3 py-1.5 border border-slate-300 rounded-md font-bold bg-white hover:bg-slate-50 disabled:opacity-40 cursor-pointer"
                    >
                      Next
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* USERS TAB */}
          {activeTab === 'users' && (
            <UsersTab
              currentUser={user}
              onUsersCountChange={(cnt) => setTotalUsersCount(cnt)}
            />
          )}

          {/* LEADERSHIP TAB */}
          {activeTab === 'leadership' && <LeadershipTab />}

          {/* NEWSLETTER TAB */}
          {activeTab === 'newsletter' && <NewsletterTab />}

          {/* CONTRIBUTOR FORM TAB */}
          {activeTab === 'contributorForm' && <ContributorFormTab />}

          {/* SHORTS & REELS TAB */}
          {activeTab === 'shortsReels' && <ShortsReelsTab />}

          {/* SUBSCRIPTION REQUESTS TAB */}
          {activeTab === 'subscriptionRequests' && <SubscriptionRequestsTab />}

          {/* MANAGE ADS TAB */}
          {activeTab === 'manageAds' && <ManageAdsTab />}

          {/* ADVERTISE LEADS & CONTACT SUBMISSIONS */}
          {(activeTab === 'advertiseLeads' ||
            activeTab === 'contactSubmissions') && (
            <InquiriesTab mode={activeTab} />
          )}

          {/* REMAINING MODULES COMING SOON PLACEHOLDERS */}
          {activeTab !== 'overview' &&
            activeTab !== 'publishedPosts' &&
            activeTab !== 'users' &&
            activeTab !== 'leadership' &&
            activeTab !== 'contributorForm' &&
            activeTab !== 'newsletter' &&
            activeTab !== 'shortsReels' &&
            activeTab !== 'subscriptionRequests' &&
            activeTab !== 'manageAds' &&
            activeTab !== 'advertiseLeads' &&
            activeTab !== 'contactSubmissions' && (
              <div className="bg-white border border-gray-200 rounded-lg p-12 text-center shadow-sm max-w-2xl mx-auto">
                <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-slate-100 text-slate-700 text-[11px] font-bold uppercase tracking-wider mb-4">
                  BBC Module Placeholder
                </div>
                <h2 className="text-2xl font-serif font-bold text-[#141414] mb-2">
                  {activeNavMeta.label} — Coming Soon
                </h2>
                <p className="text-sm text-neutral-600 leading-relaxed mb-6">
                  {activeNavMeta.description} This workspace slot is reserved for upcoming BBC Clone enhancements.
                </p>
                <button
                  type="button"
                  onClick={() => handleSelectTab('overview')}
                  className="px-5 py-2.5 bg-black text-white text-xs font-bold uppercase tracking-wider rounded hover:bg-neutral-800 transition-colors cursor-pointer"
                >
                  Return to Overview
                </button>
              </div>
            )}
        </main>
      </div>

      {/* Delete Published Article Confirmation */}
      {deletingPost && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-[300] flex items-center justify-center p-4">
          <div className="bg-white rounded-xl max-w-[440px] w-full p-6 shadow-2xl border border-gray-200">
            <h3 className="text-lg font-serif font-bold text-[#141414] mb-2">
              Delete Published Article?
            </h3>
            <p className="text-xs text-neutral-600 leading-relaxed mb-5">
              This will permanently remove{' '}
              <strong className="text-black">{deletingPost.title}</strong> from the live website and database.
            </p>
            <div className="flex items-center justify-end gap-2.5">
              <button
                type="button"
                disabled={isDeletingPost}
                onClick={() => setDeletingPost(null)}
                className="px-4 py-2 border border-gray-300 rounded text-xs font-bold text-neutral-700 hover:bg-gray-50 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={isDeletingPost}
                onClick={handleDeletePublishedPost}
                className="px-4 py-2 bg-[#bb1919] text-white rounded text-xs font-bold hover:bg-[#9d1414] flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
              >
                {isDeletingPost ? <Spinner className="w-3.5 h-3.5" /> : null}
                <span>Delete Article</span>
              </button>
            </div>
          </div>
        </div>
      )}

      <ProfileDrawer
        isOpen={isDrawerOpen}
        onClose={() => setIsDrawerOpen(false)}
        user={user}
        profileData={profileData}
        onOpenSettings={() => setIsSettingsOpen(true)}
        onSignOut={handleSignOut}
        onAdminTabSelect={(tabKey) => {
          if (VALID_TAB_KEYS.has(tabKey as AdminTabKey)) {
            handleSelectTab(tabKey as AdminTabKey);
          }
        }}
      />

      <ReaderProfileSettingsModal
        isOpen={isSettingsOpen}
        onClose={() => setIsSettingsOpen(false)}
        onProfileUpdate={(next) => {
          setProfileData(next);
          const refreshed = getStoredUser();
          if (refreshed) setUser(refreshed);
        }}
      />
    </div>
  );
}

export default function AdminDashboardPage() {
  return (
    <Suspense fallback={<SkeletonPage />}>
      <AdminDashboardContent />
    </Suspense>
  );
}

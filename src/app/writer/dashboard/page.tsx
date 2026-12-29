'use client';

import React, {
  Suspense,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import {
  AlertCircle,
  ArrowLeft,
  Clock,
  FileText,
  Globe,
  Menu,
  Plus,
  Trash2,
  X,
} from 'lucide-react';
import ProfileDrawer from '../../../components/ProfileDrawer';
import ReaderProfileSettingsModal from '../../../components/ReaderProfileSettingsModal';
import BrandLogo from '../../../components/BrandLogo';
import { SkeletonPage, Spinner } from '../../../components/Skeletons';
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
import { AuthUser, EditorialPost, Article } from '../../../types';
import { getArticleEnrichment } from '../../../data/articleEnrichments';

type WriterTab =
  | 'Published'
  | 'Drafts'
  | 'Pending review'
  | 'Rejected'
  | 'Trash';

const WRITER_TABS: WriterTab[] = [
  'Published',
  'Drafts',
  'Pending review',
  'Rejected',
  'Trash',
];

function tabToQuery(tab: WriterTab): string {
  if (tab === 'Pending review') return 'pending';
  return tab.toLowerCase();
}

function queryToTab(q: string | null): WriterTab {
  const clean = (q || '').trim().toLowerCase();
  if (clean === 'drafts' || clean === 'draft') return 'Drafts';
  if (clean === 'pending' || clean === 'pending review') return 'Pending review';
  if (clean === 'rejected') return 'Rejected';
  if (clean === 'trash') return 'Trash';
  return 'Published';
}

function formatDate(dateStr?: string | null): string {
  if (!dateStr) return '-';
  const date = new Date(dateStr);
  if (Number.isNaN(date.getTime())) return dateStr;
  return date.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

function extractFirstImageSrc(html?: string | null): string {
  if (!html) return '';
  const match = html.match(/<img[^>]+src=["']([^"']+)["']/i);
  return match?.[1] ? match[1].trim() : '';
}

function extractSummaryText(post: EditorialPost): string {
  const direct = (
    post.cardSummary ||
    post.card_summary ||
    post.subtitle ||
    post.summary ||
    ''
  ).trim();
  if (direct) return direct;
  const html = post.content || '';
  if (!html) return '';
  if (typeof window !== 'undefined') {
    const temp = document.createElement('div');
    temp.innerHTML = html;
    temp.querySelectorAll('figure').forEach((f) => f.remove());
    const txt = (temp.innerText || temp.textContent || '')
      .replace(/\s+/g, ' ')
      .trim();
    if (!txt) return '';
    return txt.length > 150 ? `${txt.slice(0, 150)}...` : txt;
  }
  const stripped = html
    .replace(/<figure[\s\S]*?<\/figure>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  return stripped.length > 150 ? `${stripped.slice(0, 150)}...` : stripped;
}

function sortPostsByLatest(
  list: EditorialPost[],
  tabType: 'published' | 'draft' | 'pending' | 'rejected' | 'trash'
): EditorialPost[] {
  return [...list].sort((a, b) => {
    const timeA =
      tabType === 'published'
        ? new Date(
            a.published_at || a.created_at || a.date || a.updated_at || 0
          ).getTime()
        : new Date(a.updated_at || a.created_at || a.date || 0).getTime();
    const timeB =
      tabType === 'published'
        ? new Date(
            b.published_at || b.created_at || b.date || b.updated_at || 0
          ).getTime()
        : new Date(b.updated_at || b.created_at || b.date || 0).getTime();

    if (timeB !== timeA) return timeB - timeA;
    return (Number(b.id) || 0) - (Number(a.id) || 0);
  });
}

function WriterDashboardContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const tabFromUrl = searchParams.get('tab');

  const [authChecked, setAuthChecked] = useState(false);
  const [user, setUser] = useState<AuthUser | null>(null);
  const [activeTab, setActiveTab] = useState<WriterTab>(() =>
    queryToTab(tabFromUrl)
  );
  const [mobileNavOpen, setMobileNavOpen] = useState(false);

  const [posts, setPosts] = useState<EditorialPost[]>([]);
  const [loadingPosts, setLoadingPosts] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [busyPostId, setBusyPostId] = useState<string | null>(null);

  const [toastMessage, setToastMessage] = useState('');
  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const [isProfileOpen, setIsProfileOpen] = useState(false);
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);

  const [reasonModalPost, setReasonModalPost] = useState<EditorialPost | null>(
    null
  );
  const [deleteConfirmPost, setDeleteConfirmPost] =
    useState<EditorialPost | null>(null);
  const [showRulesPage, setShowRulesPage] = useState(false);
  const [quota, setQuota] = useState<{
    author_account_type: 'staff' | 'contributor';
    quota_cycle_start: string | null;
    cycle_end: string | null;
    weekly_limit: number;
    submitted_count: number;
    remaining: number;
    is_on_hold: number | boolean;
    hold_reason: string | null;
    server_now?: string;
  } | null>(null);
  const [nowMs, setNowMs] = useState<number>(Date.now());
  const serverOffsetRef = useRef<number>(0);
  const expiredRefetchRef = useRef<boolean>(false);

  const [profileData, setProfileData] = useState({
    fullName: '',
    bio: '',
    linkedin: '',
    photo: '',
  });

  const showToast = useCallback((msg: string) => {
    setToastMessage(msg);
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    toastTimerRef.current = setTimeout(() => setToastMessage(''), 3200);
  }, []);

  useEffect(() => {
    const interval = setInterval(() => {
      setNowMs(Date.now() + serverOffsetRef.current);
    }, 1000);
    return () => clearInterval(interval);
  }, []);

  useEffect(() => {
    if (!user?.id) return;
    fetch(`${API_BASE_URL}/api/writer/quota/${user.id}`, {
      headers: { ...authHeaders() },
    })
      .then((r) => (r.ok ? r.json() : null))
      .then((qd) => {
        if (qd?.success && qd.quota) {
          setQuota(qd.quota);
          if (qd.quota.server_now) {
            serverOffsetRef.current =
              new Date(qd.quota.server_now).getTime() - Date.now();
            setNowMs(Date.now() + serverOffsetRef.current);
          }
        }
      })
      .catch(() => {});
  }, [user?.id]);

  useEffect(() => {
    if (
      !user?.id ||
      !quota ||
      quota.author_account_type !== 'contributor' ||
      quota.is_on_hold ||
      !quota.cycle_end
    ) {
      return;
    }
    const endTime = new Date(quota.cycle_end).getTime();
    if (nowMs >= endTime && !expiredRefetchRef.current) {
      expiredRefetchRef.current = true;
      fetch(`${API_BASE_URL}/api/writer/quota/${user.id}`, {
        headers: { ...authHeaders() },
      })
        .then((r) => (r.ok ? r.json() : null))
        .then((qd) => {
          if (qd?.success && qd.quota) {
            setQuota(qd.quota);
            expiredRefetchRef.current = false;
          }
        })
        .catch(() => {});
    }
  }, [nowMs, quota, user?.id]);

  const isContributor =
    quota?.author_account_type === 'contributor' ||
    user?.author_account_type === 'contributor';
  const isAccountOnHold = Boolean(
    isContributor && (quota?.is_on_hold || user?.is_on_hold)
  );
  const weeklyLimit = quota?.weekly_limit || 5;
  const submittedCount = quota?.submitted_count ?? 0;
  const remainingCount = Math.max(0, weeklyLimit - submittedCount);

  const getCountdown = () => {
    if (!quota?.cycle_end || isAccountOnHold) {
      return { days: '00', hours: '00', mins: '00', secs: '00' };
    }
    const diff = Math.max(0, new Date(quota.cycle_end).getTime() - nowMs);
    const totalSecs = Math.floor(diff / 1000);
    const days = String(Math.floor(totalSecs / 86400)).padStart(2, '0');
    const hours = String(Math.floor((totalSecs % 86400) / 3600)).padStart(2, '0');
    const mins = String(Math.floor((totalSecs % 3600) / 60)).padStart(2, '0');
    const secs = String(totalSecs % 60).padStart(2, '0');
    return { days, hours, mins, secs };
  };
  const countdown = getCountdown();

  const handleCreatePostClick = () => {
    if (isAccountOnHold) {
      showToast('Account on hold: weekly 5-article quota missed. Cannot submit articles.');
      setShowRulesPage(true);
      return;
    }
    router.push('/writer/new-post?mode=new');
  };

  useEffect(() => {
    return () => {
      if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    };
  }, []);

  useEffect(() => {
    if (!tabFromUrl) return;
    const nextTab = queryToTab(tabFromUrl);
    const frameId = window.requestAnimationFrame(() => {
      setActiveTab(nextTab);
    });
    return () => window.cancelAnimationFrame(frameId);
  }, [tabFromUrl]);

  const fetchWriterPosts = useCallback(async () => {
    if (!getAuthToken()) return;
    setLoadingPosts(true);
    try {
      const res = await fetch(`${API_BASE_URL}/writer/posts`, {
        headers: authHeaders(),
        cache: 'no-store',
      });
      if (res.status === 401) {
        clearAuthSession();
        router.replace(
          '/login?redirect=' + encodeURIComponent('/writer/dashboard')
        );
        return;
      }
      const data = await res.json();
      if (res.ok && data.success && Array.isArray(data.posts)) {
        setPosts(data.posts as EditorialPost[]);
      } else {
        showToast(data.message || 'Unable to load your articles.');
      }
    } catch {
      showToast('Network error while loading articles.');
    } finally {
      setLoadingPosts(false);
    }
  }, [router, showToast]);

  useEffect(() => {
    const token = getAuthToken();
    const stored = getStoredUser();

    if (!token || !stored) {
      router.replace(
        '/login?redirect=' + encodeURIComponent('/writer/dashboard')
      );
      return;
    }

    if (stored.role !== 'writer') {
      router.replace(getRoleDashboardPath(stored.role));
      return;
    }

    const sessionToast = sessionStorage.getItem('toastMessage');
    if (sessionToast) {
      sessionStorage.removeItem('toastMessage');
      window.setTimeout(() => showToast(sessionToast), 50);
    }

    const frameId = window.requestAnimationFrame(() => {
      setUser(stored);
      setProfileData({
        fullName: getDisplayName(stored),
        bio: stored.bio || '',
        linkedin: stored.linkedin_url || '',
        photo: stored.profile_picture || '',
      });
      setAuthChecked(true);
      void fetchWriterPosts();
    });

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
            writer_role: data.user.writer_role ?? stored.writer_role,
          });
          if (updated) setUser(updated);
          setProfileData({
            fullName:
              data.user.name || data.user.fullName || getDisplayName(stored),
            bio: data.user.bio || '',
            linkedin: data.user.linkedin_url || '',
            photo: data.user.profile_picture || '',
          });
        }
      })
      .catch(() => {});

    return () => window.cancelAnimationFrame(frameId);
  }, [router, fetchWriterPosts, showToast]);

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

  const handleSelectTab = (tab: WriterTab) => {
    setActiveTab(tab);
    setMobileNavOpen(false);
    router.replace(`/writer/dashboard?tab=${tabToQuery(tab)}`, {
      scroll: false,
    });
  };

  const handleStatusChange = async (
    post: EditorialPost,
    nextStatus: 'draft' | 'trash'
  ) => {
    if (busyPostId) return;
    setBusyPostId(post.id);
    try {
      const res = await fetch(
        `${API_BASE_URL}/posts/${encodeURIComponent(post.id)}/status`,
        {
          method: 'PUT',
          headers: authHeaders({ 'Content-Type': 'application/json' }),
          body: JSON.stringify({ status: nextStatus }),
        }
      );
      if (res.status === 401) {
        clearAuthSession();
        router.replace('/login');
        return;
      }
      const data = await res.json();
      if (!res.ok || !data.success) {
        showToast(data.message || 'Failed to update article status');
        return;
      }
      setPosts((prev) =>
        prev.map((p) =>
          p.id === post.id
            ? { ...p, status: nextStatus, updated_at: new Date().toISOString() }
            : p
        )
      );
      showToast(
        nextStatus === 'trash'
          ? 'Article moved to trash'
          : 'Article Restored successfully'
      );
    } catch {
      showToast('Network error while updating status');
    } finally {
      setBusyPostId(null);
    }
  };

  const handlePermanentDelete = async () => {
    if (!deleteConfirmPost || busyPostId) return;
    const targetId = deleteConfirmPost.id;
    setBusyPostId(targetId);
    try {
      const res = await fetch(
        `${API_BASE_URL}/posts/${encodeURIComponent(targetId)}`,
        {
          method: 'DELETE',
          headers: authHeaders(),
        }
      );
      if (res.status === 401) {
        clearAuthSession();
        router.replace('/login');
        return;
      }
      const data = await res.json();
      if (!res.ok || !data.success) {
        showToast(data.message || 'Failed to delete article');
        return;
      }
      setPosts((prev) => prev.filter((p) => p.id !== targetId));
      setDeleteConfirmPost(null);
      showToast('Article Deleted Permanently');
    } catch {
      showToast('Network error while deleting article');
    } finally {
      setBusyPostId(null);
    }
  };

  const handleSignOut = () => {
    clearAuthSession();
    router.push('/login');
  };

  const published = useMemo(
    () =>
      sortPostsByLatest(
        posts.filter((p) => p.status === 'published'),
        'published'
      ),
    [posts]
  );
  const drafts = useMemo(
    () =>
      sortPostsByLatest(
        posts.filter((p) => p.status === 'draft'),
        'draft'
      ),
    [posts]
  );
  const pending = useMemo(
    () =>
      sortPostsByLatest(
        posts.filter((p) => p.status === 'pending'),
        'pending'
      ),
    [posts]
  );
  const rejected = useMemo(
    () =>
      sortPostsByLatest(
        posts.filter((p) => p.status === 'rejected'),
        'rejected'
      ),
    [posts]
  );
  const trash = useMemo(
    () =>
      sortPostsByLatest(
        posts.filter((p) => p.status === 'trash'),
        'trash'
      ),
    [posts]
  );

  const tabCounts: Record<WriterTab, number> = {
    Published: published.length,
    Drafts: drafts.length,
    'Pending review': pending.length,
    Rejected: rejected.length,
    Trash: trash.length,
  };

  const currentList = useMemo(() => {
    const source =
      activeTab === 'Published'
        ? published
        : activeTab === 'Drafts'
        ? drafts
        : activeTab === 'Pending review'
        ? pending
        : activeTab === 'Rejected'
        ? rejected
        : trash;

    const q = searchQuery.trim().toLowerCase();
    if (!q) return source;
    return source.filter((item) => {
      const cat = (
        item.mainCategory ||
        item.main_category ||
        item.category ||
        ''
      ).toLowerCase();
      return (
        (item.title || '').toLowerCase().includes(q) ||
        (item.subtitle || '').toLowerCase().includes(q) ||
        cat.includes(q)
      );
    });
  }, [activeTab, published, drafts, pending, rejected, trash, searchQuery]);

  if (!authChecked || !user) {
    return <SkeletonPage />;
  }

  const displayName = profileData.fullName || getDisplayName(user);
  const firstName = displayName.trim().split(' ')[0] || displayName;
  const avatarSrc = resolveMediaUrl(profileData.photo || user.profile_picture);

  const WRITER_TAB_ICONS: Record<WriterTab, React.ComponentType<{ className?: string }>> = {
    Published: Globe,
    Drafts: FileText,
    'Pending review': Clock,
    Rejected: AlertCircle,
    Trash: Trash2,
  };

  return (
    <div className="min-h-screen bg-[#f4f4f4] flex flex-col font-sans text-[#141414]">
      {/* Mobile Sidebar Overlay Drawer (Reader-format nav on < lg viewports) */}
      {mobileNavOpen && (
        <div
          className="fixed inset-0 bg-black/50 z-[140] lg:hidden"
          onClick={() => setMobileNavOpen(false)}
        />
      )}
      <aside
        className={`fixed inset-y-0 left-0 w-[280px] bg-[#f4f4f4] border-r border-[#d4d4d4] flex flex-col h-full overflow-y-auto custom-scrollbar z-[150] transition-transform duration-300 lg:hidden ${
          mobileNavOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="px-5 py-4 bg-white border-b border-[#e0e0e0] flex items-center justify-between">
          <span className="text-sm font-bold text-[#141414]">Writer Menu</span>
          <button
            type="button"
            onClick={() => setMobileNavOpen(false)}
            className="text-neutral-500 hover:text-black p-1 cursor-pointer"
            aria-label="Close sidebar"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <nav aria-label="Writer mobile sections" className="flex flex-col">
          {WRITER_TABS.map((tab) => {
            const isActive = activeTab === tab;
            const count = tabCounts[tab];
            const Icon = WRITER_TAB_ICONS[tab];
            return (
              <button
                key={tab}
                type="button"
                onClick={() => handleSelectTab(tab)}
                className={`w-full text-left px-5 py-4 flex items-center justify-between gap-3 text-[15px] border-b border-[#d4d4d4] transition-colors cursor-pointer ${
                  isActive
                    ? 'bg-white text-[#141414] font-bold border-l-[4px] border-l-[#005fcc]'
                    : 'bg-[#f4f4f4] hover:bg-white/70 text-[#005fcc] font-semibold border-l-[4px] border-l-transparent'
                }`}
              >
                <span className="flex items-center gap-3.5 min-w-0">
                  <Icon
                    className={`w-[18px] h-[18px] shrink-0 ${
                      isActive ? 'text-[#4a4a4a]' : 'text-[#005fcc]'
                    }`}
                  />
                  <span className="truncate">{tab}</span>
                </span>
                <span
                  className={`text-[11px] font-bold px-2 py-0.5 rounded-full shrink-0 ${
                    isActive
                      ? 'bg-[#eef4ff] text-[#005fcc]'
                      : 'bg-[#e6e6e6] text-neutral-700'
                  }`}
                >
                  {count}
                </span>
              </button>
            );
          })}
        </nav>
      </aside>

      {/* Top Header Bar: Back to Home on Left, Centered BBC Logo, Profile Pill on Right */}
      <header className="sticky top-0 z-40 w-full bg-white border-b border-[#e0e0e0]">
        <div className="max-w-[1640px] mx-auto px-4 sm:px-6 md:px-8 h-16 sm:h-[72px] flex items-center justify-between gap-2 sm:gap-3 relative">
          <div className="flex-1 min-w-0 flex items-center gap-1.5 sm:gap-2">
            <button
              type="button"
              onClick={() => setMobileNavOpen(true)}
              className="lg:hidden p-1.5 sm:p-2 rounded-lg bg-white border border-neutral-200 text-neutral-700 hover:text-black cursor-pointer shrink-0"
              aria-label="Open writer menu"
            >
              <Menu className="w-5 h-5" />
            </button>
            <Link
              href="/"
              scroll={true}
              onClick={() => window.scrollTo({ top: 0, behavior: 'instant' })}
              aria-label="Back to Home"
              className="inline-flex items-center gap-2 p-1.5 sm:px-3.5 sm:py-1.5 rounded-full border border-neutral-200 hover:border-neutral-400 bg-white text-xs sm:text-sm font-semibold text-neutral-700 hover:text-[#141414] transition-colors shadow-xs whitespace-nowrap shrink-0 cursor-pointer"
            >
              <ArrowLeft className="w-4 h-4 shrink-0" />
              <span className="hidden sm:inline">Back to Home</span>
            </Link>
          </div>

          {/* Center: Washington States News Logo (Main at top, Scroll Down on scroll) */}
          <div className="absolute left-1/2 -translate-x-1/2 flex items-center">
            <Link
              href="/"
              scroll={true}
              onClick={() => window.scrollTo({ top: 0, behavior: 'instant' })}
              className="flex items-center cursor-pointer"
              aria-label="Washington States News Home"
            >
              <BrandLogo
                swapOnScroll
                mainClassName="h-[20px] sm:h-[28px] md:h-[32px] max-w-[46vw] sm:max-w-none"
                scrollClassName="h-[17px] sm:h-[22px] md:h-[25px] max-w-[46vw] sm:max-w-none"
              />
            </Link>
          </div>

          <div className="flex-1 min-w-0 flex justify-end">
            <button
              type="button"
              onClick={() => setIsProfileOpen(true)}
              className="flex items-center gap-2 sm:gap-2.5 p-1 sm:pl-1.5 sm:pr-3 sm:py-1 rounded-full border border-neutral-200 hover:border-neutral-400 bg-white transition cursor-pointer shadow-xs"
            >
              <div className="relative w-7 h-7 sm:w-8 sm:h-8 shrink-0">
                <div className="w-full h-full rounded-full overflow-hidden bg-neutral-900 text-white text-xs font-bold flex items-center justify-center">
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
                  data-testid="writer-active-status-dot"
                  aria-label="Active user"
                  title="Active"
                  className="absolute -bottom-0.5 -right-0.5 w-2.5 h-2.5 bg-[#00be81] border-2 border-white rounded-full pointer-events-none shadow-xs"
                />
              </div>
              <span className="hidden sm:inline text-xs font-bold text-neutral-900 max-w-[100px] md:max-w-[140px] truncate">
                {displayName}
              </span>
              <span className="text-[10px] font-bold uppercase tracking-wider px-1.5 py-0.5 rounded bg-neutral-100 text-neutral-600 hidden md:inline">
                {user.role}
              </span>
            </button>
          </div>
        </div>
      </header>

      {toastMessage && (
        <div className="fixed bottom-6 left-4 right-4 sm:left-auto sm:right-6 bg-[#0f0f0f] text-white px-5 py-3 rounded-lg shadow-xl font-bold text-[14px] z-[999] flex items-center gap-3">
          <svg
            width="20"
            height="20"
            viewBox="0 0 24 24"
            fill="none"
            stroke="#4ade80"
            strokeWidth="3"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <polyline points="20 6 9 17 4 12" />
          </svg>
          <span>{toastMessage}</span>
        </div>
      )}

      {/* Main Content Container (Sidebar + Center White Table Card) */}
      <main className="flex-1 w-full max-w-[1640px] mx-auto px-4 sm:px-6 md:px-8 py-6 sm:py-8">
        {/* Action Row: Centered Writer Dashboard & Welcome back, Create New Post on Right */}
        <div className="relative flex flex-col sm:flex-row items-center justify-center sm:justify-between min-h-[52px] mb-6 sm:mb-7 gap-3">
          {/* Spacer for symmetry on desktop so the center heading is perfectly centered */}
          <div className="hidden sm:block sm:w-[170px]" />

          {/* Centered Heading & Subtitle */}
          <div className="sm:absolute sm:left-1/2 sm:-translate-x-1/2 flex flex-col items-center text-center">
            <h1 className="text-[24px] sm:text-[30px] md:text-[32px] font-extrabold tracking-tight text-[#141414] leading-tight">
              Writer Dashboard
            </h1>
            <p className="text-xs sm:text-sm font-medium text-neutral-600 mt-0.5">
              Welcome back, {firstName} {isContributor ? 'Contributor' : (user.writer_role || 'Writer')}!
            </p>
          </div>

          {/* Right: Account Rules (Contributor only) + Create New Post */}
          <div className="sm:ml-auto shrink-0 z-10 flex items-center gap-2.5 flex-wrap justify-center">
            {isContributor && (
              <button
                type="button"
                onClick={() => setShowRulesPage((prev) => !prev)}
                className="bg-white hover:bg-neutral-50 text-[#0f172a] border border-neutral-300 font-medium text-xs sm:text-sm px-4 py-2 rounded-full inline-flex items-center gap-1.5 transition-colors shadow-xs cursor-pointer whitespace-nowrap"
              >
                <span>{showRulesPage ? 'Back to Dashboard' : 'Account Rules'}</span>
              </button>
            )}
            <button
              type="button"
              onClick={handleCreatePostClick}
              className={`${
                isAccountOnHold
                  ? 'bg-neutral-400 cursor-not-allowed'
                  : 'bg-[#1a65d6] hover:bg-blue-700 cursor-pointer'
              } text-white font-medium text-sm px-5 py-2.5 rounded-full inline-flex items-center justify-center gap-2 transition-colors shadow-sm whitespace-nowrap`}
            >
              <Plus className="w-4 h-4 shrink-0" />
              <span>Create New Post</span>
            </button>
          </div>
        </div>

        {/* Live Contributor Countdown & Quota Banner */}
        {isContributor && !showRulesPage && (
          <div
            className={`mb-6 rounded-xl border p-4 sm:p-5 bg-white shadow-xs ${
              isAccountOnHold ? 'border-red-300 bg-red-50/40' : 'border-neutral-200'
            }`}
          >
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
              <div className="flex-1">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="text-xs font-bold uppercase tracking-widest text-[#0f172a]">
                    {isAccountOnHold ? 'Account Placed On Hold' : 'Weekly Contributor Countdown'}
                  </span>
                  <span className="text-xs font-mono font-semibold px-2 py-0.5 rounded bg-neutral-100 text-neutral-800">
                    {submittedCount} / {weeklyLimit} Submitted
                  </span>
                </div>
                {isAccountOnHold ? (
                  <p className="text-xs sm:text-sm text-red-700 font-medium mt-1.5">
                    You cannot submit articles because the weekly 5-article requirement was not met. Please contact an administrator to lift the hold.
                  </p>
                ) : (
                  <p className="text-xs sm:text-sm text-neutral-600 mt-1">
                    Submit at least <strong className="text-neutral-900">5 articles per week</strong> to keep your contributor account active.{' '}
                    <span className={remainingCount > 0 ? 'text-[#dc2626] font-semibold' : 'text-emerald-600 font-semibold'}>
                      {remainingCount > 0
                        ? `${remainingCount} more ${remainingCount === 1 ? 'article' : 'articles'} left this cycle.`
                        : 'Weekly target completed!'}
                    </span>
                  </p>
                )}
              </div>

              <div className="flex items-center gap-2.5 flex-wrap">
                {[
                  { value: countdown.days, label: 'DAYS' },
                  { value: countdown.hours, label: 'HRS' },
                  { value: countdown.mins, label: 'MIN' },
                  { value: countdown.secs, label: 'SEC' },
                ].map((unit) => (
                  <div
                    key={unit.label}
                    className="w-[58px] py-2 rounded-lg border border-neutral-200 bg-white text-center shadow-2xs"
                  >
                    <div
                      className={`text-lg font-bold leading-none tabular-nums ${
                        isAccountOnHold ? 'text-red-600' : 'text-[#0f172a]'
                      }`}
                    >
                      {unit.value}
                    </div>
                    <div className="text-[9px] font-semibold uppercase tracking-wider text-neutral-500 mt-1">
                      {unit.label}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {showRulesPage ? (
          <div className="border border-[#e2e8f0] rounded-lg bg-white overflow-hidden mb-8">
            <div className="p-6 sm:p-8 border-b border-[#e2e8f0] bg-white">
              <h2 className="text-xl sm:text-2xl font-bold text-[#0f172a] mb-1">
                {isContributor ? 'Contributor Rules & Weekly Quota' : 'Staff Author Rules & Privileges'}
              </h2>
              <p className="text-sm text-neutral-500 mb-6">
                Editorial submission policy and account standing for {displayName}.
              </p>

              {isContributor ? (
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
                  {[
                    { value: countdown.days, label: 'DAYS' },
                    { value: countdown.hours, label: 'HOURS' },
                    { value: countdown.mins, label: 'MINS' },
                    { value: countdown.secs, label: 'SECS' },
                  ].map((box) => (
                    <div
                      key={box.label}
                      className="border border-[#e2e8f0] rounded-md py-5 px-4 flex flex-col items-center justify-center bg-white shadow-[0_1px_2px_rgba(15,23,42,0.03)]"
                    >
                      <span
                        className={`text-[28px] sm:text-[32px] font-bold leading-none tabular-nums ${
                          isAccountOnHold ? 'text-[#dc2626]' : 'text-[#0f172a]'
                        }`}
                      >
                        {box.value}
                      </span>
                      <span className="text-[11px] font-medium text-[#64748b] uppercase tracking-widest mt-2">
                        {box.label}
                      </span>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
                  {[
                    { value: 'UNLIMITED', label: 'SUBMISSIONS' },
                    { value: 'ACTIVE', label: 'ACCOUNT STATUS' },
                    { value: 'NO HOLD', label: 'WEEKLY QUOTA' },
                    { value: 'STAFF', label: 'PRIVILEGE TIER' },
                  ].map((box) => (
                    <div
                      key={box.label}
                      className="border border-[#e2e8f0] rounded-md py-5 px-4 flex flex-col items-center justify-center bg-white shadow-[0_1px_2px_rgba(15,23,42,0.03)]"
                    >
                      <span className="text-[20px] sm:text-[24px] font-bold leading-none text-emerald-700">
                        {box.value}
                      </span>
                      <span className="text-[11px] font-medium text-[#64748b] uppercase tracking-widest mt-2">
                        {box.label}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="p-6 sm:p-8 bg-[#f8fafc] space-y-5">
              {isContributor && (
                <div className="border border-[#e2e8f0] rounded-md p-5 bg-white">
                  <div className="flex items-center justify-between gap-2 mb-3">
                    <span className="text-sm font-bold text-[#0f172a]">
                      Weekly Article Requirement
                    </span>
                    <span className="text-xs font-mono font-bold text-[#0f172a]">
                      {submittedCount} / {weeklyLimit} Submitted
                    </span>
                  </div>
                  <div className="w-full h-2.5 bg-neutral-100 rounded-full overflow-hidden mb-3">
                    <div
                      className={`h-full transition-all duration-300 ${
                        isAccountOnHold
                          ? 'bg-[#dc2626]'
                          : remainingCount === 0
                          ? 'bg-emerald-600'
                          : 'bg-[#1a65d6]'
                      }`}
                      style={{
                        width: `${Math.min(100, (submittedCount / weeklyLimit) * 100)}%`,
                      }}
                    />
                  </div>
                  <p className="text-xs text-neutral-600">
                    {isAccountOnHold
                      ? 'Your contributor account is currently on hold. Contact an administrator to reactivate.'
                      : remainingCount > 0
                      ? `${remainingCount} more ${remainingCount === 1 ? 'article' : 'articles'} to submit before the current 7-day cycle ends.`
                      : 'You have met your 5-article weekly quota for this cycle.'}
                  </p>
                </div>
              )}

              <div className="border border-[#e2e8f0] rounded-md p-5 bg-white">
                <h3 className="text-sm font-bold text-[#0f172a] mb-2">
                  {isContributor
                    ? 'Contributor Policy & Requirements'
                    : 'Staff Author Policy & Requirements'}
                </h3>
                {isContributor ? (
                  <p className="text-xs sm:text-sm text-neutral-600 leading-relaxed">
                    Submitted articles (pending editorial review or published) within your active 7-day window count toward your weekly requirement of{' '}
                    <strong className="text-[#0f172a]">5 articles per week</strong>. Once a contributor account is placed on hold, only an administrator can reactivate it.
                  </p>
                ) : (
                  <p className="text-xs sm:text-sm text-neutral-600 leading-relaxed">
                    As a <strong className="text-[#0f172a]">Staff Author</strong>, you can submit articles anytime with no weekly submission limit. For comparison, Contributor accounts are required to submit a minimum of{' '}
                    <strong className="text-[#0f172a]">5 articles per week</strong> (every 7 days) or article submissions are placed on hold.
                  </p>
                )}
              </div>
            </div>
          </div>
        ) : (
          <>

        {/* Two-Column Row: Reader-Format Vertical Sidebar + Original Width White Table Card */}
        <div className="flex flex-col lg:flex-row items-start">
          {/* Desktop Left Vertical Sidebar (Reader Dashboard Format) */}
          <nav
            aria-label="Writer dashboard sections"
            className="hidden lg:flex w-[280px] shrink-0 flex-col"
          >
            {WRITER_TABS.map((tab) => {
              const isActive = activeTab === tab;
              const count = tabCounts[tab];
              const Icon = WRITER_TAB_ICONS[tab];
              return (
                <button
                  key={tab}
                  type="button"
                  onClick={() => handleSelectTab(tab)}
                  className={`w-full text-left px-5 py-4 flex items-center justify-between gap-3 text-[15px] border-b border-[#d4d4d4] transition-colors cursor-pointer ${
                    isActive
                      ? 'relative z-10 bg-white text-[#141414] font-bold border-l-[4px] border-l-[#005fcc]'
                      : 'bg-[#f4f4f4] hover:bg-white/70 text-[#005fcc] font-semibold border-l-[4px] border-l-transparent'
                  }`}
                >
                  <span className="flex items-center gap-3.5 min-w-0">
                    <Icon
                      className={`w-[18px] h-[18px] shrink-0 ${
                        isActive ? 'text-[#4a4a4a]' : 'text-[#005fcc]'
                      }`}
                    />
                    <span className="truncate">{tab}</span>
                  </span>
                  <span
                    className={`text-[11px] font-bold px-2 py-0.5 rounded-full shrink-0 ${
                      isActive
                        ? 'bg-[#eef4ff] text-[#005fcc]'
                        : 'bg-[#e6e6e6] text-neutral-700'
                    }`}
                  >
                    {count}
                  </span>
                </button>
              );
            })}
          </nav>

          {/* Center White Table Card (Preserving Original Content Size & Structure) */}
          <div className="flex-1 w-full min-w-0">
            <div className="bg-white rounded-xl lg:rounded-tl-none shadow-[0_1px_4px_rgba(0,0,0,0.06)] overflow-hidden min-h-[520px] flex flex-col relative">
              {/* Pill Search Bar */}
              <div className="w-full flex justify-end p-4 border-b border-gray-100">
                <div className="relative w-full sm:w-[240px]">
                  <svg
                    width="16"
                    height="16"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="#9ca3af"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    className="absolute left-3 top-1/2 -translate-y-1/2"
                  >
                    <circle cx="11" cy="11" r="8" />
                    <line x1="21" y1="21" x2="16.65" y2="16.65" />
                  </svg>
                  <input
                    type="text"
                    placeholder="Search..."
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    className="w-full bg-[#f3f4f6] text-sm rounded-full pl-9 pr-4 py-2 outline-none focus:ring-2 focus:ring-[#1a65d6]/20 transition-shadow"
                  />
                </div>
              </div>

              {loadingPosts ? (
                <div className="flex-1 flex flex-col items-center justify-center p-12 gap-3 text-gray-500 text-sm">
                  <Spinner className="w-6 h-6 text-[#1a65d6]" />
                  <span>Loading your stories...</span>
                </div>
              ) : currentList.length > 0 ? (
                <div className="w-full overflow-x-auto custom-scrollbar-hide pb-4">
                  <div className="min-w-[1050px] lg:min-w-[860px]">
                    {/* Column Headers */}
                    <div className="flex items-center text-[10px] font-bold text-gray-400 uppercase tracking-widest border-b border-gray-100 pb-3 mb-2 mt-4 px-6">
                      <div className="flex-1 pr-10">Post Title &amp; Summary</div>
                      <div className="w-[160px]">Category</div>
                      <div className="w-[130px]">Date</div>
                      <div className="w-[120px]">Status</div>
                      <div className="w-[220px] text-right">Actions</div>
                    </div>

                    {currentList.map((item) => {
                      const enrichment = getArticleEnrichment(item as unknown as Article);
                      const rawThumb =
                        item.imageUrl ||
                        item.image_url ||
                        enrichment?.imageUrl ||
                        extractFirstImageSrc(item.content) ||
                        '/hero-lead.jpg';
                      const thumbSrc = resolveMediaUrl(rawThumb);
                      const summary =
                        extractSummaryText(item) ||
                        enrichment?.caption ||
                        enrichment?.paragraphs?.[0] ||
                        '';
                      const mainCat =
                        item.mainCategory ||
                        item.main_category ||
                        item.category ||
                        '-';
                      const readMins =
                        item.readDuration || item.read_duration || 5;
                      const isBusy = busyPostId === item.id;
                      const editMode =
                        item.status === 'pending' ? 'edit_pending' : 'edit';

                      return (
                        <div
                          key={item.id}
                          className="flex items-center px-6 py-5 border-b border-gray-100 hover:bg-gray-50 transition-colors group"
                        >
                          <div className="flex-1 flex gap-4 pr-10 min-w-0">
                            <div className="w-[60px] h-[60px] rounded overflow-hidden flex-shrink-0 border border-gray-200 bg-gray-100 flex items-center justify-center">
                              {thumbSrc ? (
                                <img
                                  src={thumbSrc}
                                  alt={item.title || 'Article thumbnail'}
                                  className="w-full h-full object-cover"
                                  onError={(e) => {
                                    (e.currentTarget as HTMLImageElement).src =
                                      '/hero-lead.jpg';
                                  }}
                                />
                              ) : (
                                <FileText className="w-5 h-5 text-gray-400" />
                              )}
                            </div>
                            <div className="flex flex-col min-w-0">
                              <h3 className="font-bold text-[#0f0f0f] text-[15px] mb-1 leading-tight line-clamp-1">
                                {item.title ||
                                  (activeTab === 'Drafts'
                                    ? 'Untitled Draft'
                                    : 'Untitled Post')}
                              </h3>
                              {summary && (
                                <p className="text-[13px] text-gray-600 leading-snug line-clamp-2">
                                  {summary}
                                </p>
                              )}
                              <span className="text-[11px] text-gray-400 font-sans mt-2">
                                {readMins} min read
                              </span>
                            </div>
                          </div>

                          <div className="w-[160px] pr-3">
                            {activeTab === 'Published' ? (
                              <span className="text-[10px] font-bold uppercase text-[#E3120B] line-clamp-2">
                                {mainCat}
                              </span>
                            ) : (
                              <span className="text-[13px] font-bold text-gray-800 line-clamp-2">
                                {mainCat}
                              </span>
                            )}
                          </div>

                          <div className="w-[130px] text-[13px] text-gray-500 font-medium">
                            {formatDate(
                              activeTab === 'Published'
                                ? item.published_at ||
                                    item.updated_at ||
                                    item.created_at ||
                                    item.date
                                : item.updated_at || item.created_at || item.date
                            )}
                          </div>

                          <div className="w-[120px]">
                            {activeTab === 'Published' && (
                              <span className="inline-flex items-center px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider bg-green-100 text-green-800">
                                Published
                              </span>
                            )}
                            {activeTab === 'Drafts' && (
                              <span className="bg-gray-100 text-gray-800 text-[10px] font-bold uppercase tracking-widest px-2.5 py-1 rounded">
                                Draft
                              </span>
                            )}
                            {activeTab === 'Pending review' && (
                              <span className="bg-yellow-50 text-yellow-600 text-[10px] font-bold uppercase tracking-widest px-2.5 py-1 rounded">
                                PENDING
                              </span>
                            )}
                            {activeTab === 'Rejected' && (
                              <span className="bg-red-50 text-red-600 text-[10px] font-bold uppercase tracking-widest px-2.5 py-1 rounded">
                                REJECTED
                              </span>
                            )}
                            {activeTab === 'Trash' && (
                              <span className="bg-red-50 text-red-600 text-[10px] font-bold uppercase tracking-widest px-2.5 py-1 rounded">
                                TRASH
                              </span>
                            )}
                          </div>

                          <div className="w-[220px] flex items-center justify-end gap-3">
                            {activeTab === 'Published' && (
                              <div className="flex justify-end gap-3 opacity-100 md:opacity-0 md:group-hover:opacity-100 transition-opacity">
                                <Link
                                  href={`/news/articles/${encodeURIComponent(
                                    item.slug || item.id
                                  )}`}
                                  target="_blank"
                                  className="text-[#1a65d6] hover:text-blue-800 text-[13px] font-bold"
                                >
                                  View
                                </Link>
                              </div>
                            )}

                            {(activeTab === 'Drafts' ||
                              activeTab === 'Pending review' ||
                              activeTab === 'Rejected') && (
                              <>
                                {((activeTab === 'Rejected' &&
                                    Boolean(
                                      (item.rejection_reason || item.rejectionReason)?.trim()
                                    )) ||
                                  (activeTab === 'Pending review' &&
                                    Boolean(
                                      (item.rejection_reason || item.rejectionReason)?.trim()
                                    ))) && (
                                  <button
                                    type="button"
                                    onClick={() => setReasonModalPost(item)}
                                    className="bg-[#e3120b] text-white px-3 py-1 rounded text-[11px] font-bold uppercase tracking-wider hover:bg-red-800 transition-colors cursor-pointer"
                                  >
                                    Reason
                                  </button>
                                )}
                                <Link
                                  href={`/writer/new-post?mode=${editMode}&id=${encodeURIComponent(
                                    item.id
                                  )}`}
                                  className="text-[#1a65d6] hover:text-blue-800 text-[13px] font-bold"
                                >
                                  Edit Post
                                </Link>
                                <button
                                  type="button"
                                  disabled={isBusy}
                                  onClick={() =>
                                    handleStatusChange(item, 'trash')
                                  }
                                  title="Move to Trash"
                                  className="text-gray-400 hover:text-red-500 transition-colors cursor-pointer disabled:opacity-40"
                                >
                                  <svg
                                    width="16"
                                    height="16"
                                    viewBox="0 0 24 24"
                                    fill="none"
                                    stroke="currentColor"
                                    strokeWidth="2"
                                    strokeLinecap="round"
                                    strokeLinejoin="round"
                                  >
                                    <polyline points="3 6 5 6 21 6" />
                                    <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" />
                                  </svg>
                                </button>
                              </>
                            )}

                            {activeTab === 'Trash' && (
                              <>
                                <button
                                  type="button"
                                  disabled={isBusy}
                                  onClick={() =>
                                    handleStatusChange(item, 'draft')
                                  }
                                  className="text-gray-800 hover:text-[#1a65d6] text-[13px] font-bold cursor-pointer disabled:opacity-40"
                                >
                                  Restore
                                </button>
                                <button
                                  type="button"
                                  disabled={isBusy}
                                  onClick={() => setDeleteConfirmPost(item)}
                                  className="text-gray-800 hover:text-[#e3120b] text-[13px] font-bold cursor-pointer disabled:opacity-40"
                                >
                                  Delete Permanently
                                </button>
                              </>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              ) : (
                /* Empty State Illustration (Exact Economist Clone Style) */
                <div className="flex-1 flex flex-col items-center justify-center p-8 text-center">
                  <div className="relative w-[120px] h-[120px] mb-6 flex items-center justify-center">
                    <div className="absolute top-2 left-0 w-4 h-4 bg-[#1f2937] rounded-sm transform -rotate-12" />
                    <div className="absolute right-0 top-6 w-16 h-16 border-t-2 border-r-2 border-[#fbcfe8] rounded-tr-full" />
                    <div className="absolute bottom-4 left-6 w-12 h-6 bg-[#fbbf24] rounded-b-full" />
                    <div className="absolute right-2 bottom-8 w-3 h-3 bg-[#34d399] rounded-full" />
                    <div className="absolute top-4 right-8 w-1 h-1 bg-[#1f2937] rounded-full" />
                    <div className="absolute bottom-6 right-12 w-1 h-1 bg-[#1f2937] rounded-full" />

                    <div className="relative z-10 w-12 h-12 bg-[#1a65d6] rounded-xl flex items-center justify-center shadow-lg shadow-blue-500/30 transform rotate-6">
                      <svg
                        width="20"
                        height="20"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="white"
                        strokeWidth="2.5"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      >
                        <line x1="12" y1="5" x2="12" y2="19" />
                        <line x1="5" y1="12" x2="19" y2="12" />
                      </svg>
                    </div>
                  </div>

                  <h3 className="text-xl font-bold text-[#0f0f0f] mb-2">
                    Share what&apos;s on your mind
                  </h3>
                  <p className="text-gray-500 text-sm mb-6">
                    Create or import posts to start publishing.
                  </p>

                  <button
                    type="button"
                    onClick={() => router.push('/writer/new-post?mode=new')}
                    className="text-[#1a65d6] hover:text-blue-800 font-medium text-sm flex items-center gap-1 transition-colors cursor-pointer"
                  >
                    <svg
                      width="14"
                      height="14"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2.5"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    >
                      <line x1="12" y1="5" x2="12" y2="19" />
                      <line x1="5" y1="12" x2="19" y2="12" />
                    </svg>
                    Create Post
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
          </>
        )}
      </main>

      {/* Rejection Reason Modal */}
      {reasonModalPost && (
        <div className="fixed inset-0 bg-black/60 z-[300] flex items-center justify-center p-4">
          <div className="bg-white p-6 max-w-md w-full shadow-xl border-t-4 border-[#e3120b] rounded-md">
            <h2 className="text-xl font-bold mb-1 font-serif uppercase tracking-widest text-[#e3120b]">
              Rejection Reason
            </h2>
            <p className="text-xs text-gray-500 mb-4 line-clamp-1">
              {reasonModalPost.title}
            </p>
            <div className="p-4 bg-gray-50 border border-gray-200 text-gray-700 text-[14px] leading-relaxed mb-6 whitespace-pre-wrap">
              {reasonModalPost.rejection_reason ||
                reasonModalPost.rejectionReason ||
                'No reasons provided by admin.'}
            </div>
            <div className="flex justify-end gap-3">
              <button
                type="button"
                onClick={() => setReasonModalPost(null)}
                className="px-6 py-2 bg-gray-200 text-gray-800 font-bold hover:bg-gray-300 uppercase tracking-wider text-[13px] transition-colors cursor-pointer"
              >
                Close
              </button>
              <Link
                href={`/writer/new-post?mode=edit&id=${encodeURIComponent(
                  reasonModalPost.id
                )}`}
                className="px-5 py-2 bg-[#1a65d6] text-white font-bold hover:bg-blue-700 uppercase tracking-wider text-[13px] transition-colors"
              >
                Edit Post
              </Link>
            </div>
          </div>
        </div>
      )}

      {/* Permanent Delete Modal */}
      {deleteConfirmPost && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-[300] flex items-center justify-center p-4">
          <div className="bg-white rounded-xl max-w-[440px] w-full p-6 shadow-2xl border border-gray-200">
            <h3 className="text-lg font-serif font-bold text-[#141414] mb-2">
              Delete Permanently?
            </h3>
            <p className="text-xs text-neutral-600 leading-relaxed mb-5">
              This will permanently remove{' '}
              <strong className="text-black">
                {deleteConfirmPost.title || 'this draft'}
              </strong>{' '}
              from the database. This action cannot be undone.
            </p>
            <div className="flex items-center justify-end gap-2.5">
              <button
                type="button"
                disabled={Boolean(busyPostId)}
                onClick={() => setDeleteConfirmPost(null)}
                className="px-4 py-2 border border-gray-300 rounded text-xs font-bold text-neutral-700 hover:bg-gray-50 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={Boolean(busyPostId)}
                onClick={handlePermanentDelete}
                className="px-4 py-2 bg-[#e3120b] text-white rounded text-xs font-bold hover:bg-red-700 flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
              >
                {busyPostId === deleteConfirmPost.id ? (
                  <Spinner className="w-3.5 h-3.5" />
                ) : null}
                <span>Delete Forever</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Settings Modal */}
      <ReaderProfileSettingsModal
        isOpen={isSettingsOpen}
        onClose={() => setIsSettingsOpen(false)}
        onProfileUpdate={(newProfile) => {
          setProfileData((prev) => ({
            ...prev,
            ...newProfile,
            fullName: newProfile.fullName || prev.fullName,
            photo: newProfile.photo || prev.photo,
            bio: newProfile.bio !== undefined ? newProfile.bio : prev.bio,
            linkedin:
              newProfile.linkedin !== undefined
                ? newProfile.linkedin
                : prev.linkedin,
          }));
          showToast('Profile Settings saved successfully');
        }}
      />

      {/* Profile Slide Drawer */}
      <ProfileDrawer
        isOpen={isProfileOpen}
        onClose={() => setIsProfileOpen(false)}
        user={user}
        profileData={profileData}
        onOpenSettings={() => setIsSettingsOpen(true)}
        onSignOut={handleSignOut}
        onWriterTabSelect={(tab) => {
          const matched = WRITER_TABS.find(
            (t) => t.toLowerCase() === tab.toLowerCase()
          );
          if (matched) handleSelectTab(matched);
        }}
      />
    </div>
  );
}

export default function WriterDashboardPage() {
  return (
    <Suspense fallback={<SkeletonPage />}>
      <WriterDashboardContent />
    </Suspense>
  );
}

'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import { Check, MapPin, Plus } from 'lucide-react';
import Header from '../../../components/Header';
import Footer from '../../../components/Footer';
import AdBanner from '../../../components/AdBanner';
import SearchModal from '../../../components/SearchModal';
import MobileMenu from '../../../components/MobileMenu';
import SignInModal from '../../../components/SignInModal';
import { SkeletonArticleCard, Spinner } from '../../../components/Skeletons';
import { API_BASE_URL, resolveMediaUrl } from '../../../lib/api';
import { authHeaders, getAuthToken, getStoredUser } from '../../../lib/auth';
import { getCategorySlugByName } from '../../../data/editorialConfig';
import { Article, AuthUser, EditorialPost } from '../../../types';

interface AuthorProfileData {
  id: number;
  name: string;
  writer_role?: string | null;
  profile_picture?: string | null;
  bio?: string | null;
  linkedin_url?: string | null;
  country?: string | null;
}

interface AuthorCategoryCount {
  name: string;
  count: number;
}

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

export default function AuthorProfilePage() {
  const params = useParams();
  const router = useRouter();
  const rawId =
    typeof params?.id === 'string' ? decodeURIComponent(params.id) : '';

  const [author, setAuthor] = useState<AuthorProfileData | null>(null);
  const [posts, setPosts] = useState<EditorialPost[]>([]);
  const [topRead, setTopRead] = useState<EditorialPost[]>([]);
  const [categories, setCategories] = useState<AuthorCategoryCount[]>([]);
  const [queryState, setQueryState] = useState<{
    rawId: string;
    page: number;
    category: string;
    failedAvatarKey: string;
  }>({
    rawId,
    page: 1,
    category: '',
    failedAvatarKey: '',
  });
  const [total, setTotal] = useState(0);
  const [totalStories, setTotalStories] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [isFollowing, setIsFollowing] = useState(false);
  const [followerCount, setFollowerCount] = useState(0);
  const [followLoading, setFollowLoading] = useState(false);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);
  const [currentUser, setCurrentUser] = useState<AuthUser | null>(null);

  const page = queryState.rawId === rawId ? queryState.page : 1;
  const selectedCategory =
    queryState.rawId === rawId ? queryState.category : '';
  const avatarError =
    queryState.failedAvatarKey === `${rawId}:${author?.profile_picture || ''}`;

  const [isSearchOpen, setIsSearchOpen] = useState(false);
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const [isSignInOpen, setIsSignInOpen] = useState(false);

  useEffect(() => {
    const syncAuth = () => setCurrentUser(getStoredUser());
    syncAuth();
    window.addEventListener('authUpdated', syncAuth);
    window.addEventListener('userProfileUpdated', syncAuth);
    return () => {
      window.removeEventListener('authUpdated', syncAuth);
      window.removeEventListener('userProfileUpdated', syncAuth);
    };
  }, []);

  useEffect(() => {
    if (author?.name && /^\d+$/.test(rawId)) {
      const slug =
        author.name.toLowerCase() === 'bbc news staff'
          ? 'bbc-news-staff'
          : author.name.trim().replace(/\s+/g, '-');
      if (slug) {
        window.history.replaceState(
          null,
          '',
          `/author/${encodeURIComponent(slug)}`
        );
      }
    }
  }, [author?.name, rawId]);

  useEffect(() => {
    let cancelled = false;

    const timer = window.setTimeout(async () => {
      if (!rawId) {
        if (!cancelled) {
          setNotFound(true);
          setLoading(false);
        }
        return;
      }

      if (!cancelled) {
        setLoading(true);
        setNotFound(false);
      }

      try {
        const queryParams = new URLSearchParams({
          page: String(page),
          limit: '8',
        });
        if (selectedCategory) {
          queryParams.set('category', selectedCategory);
        }

        const headers = authHeaders();
        const [userRes, postsRes] = await Promise.all([
          fetch(`${API_BASE_URL}/users/${encodeURIComponent(rawId)}`, {
            cache: 'no-store',
            headers,
          }),
          fetch(
            `${API_BASE_URL}/author/${encodeURIComponent(rawId)}/posts?${queryParams.toString()}`,
            {
              cache: 'no-store',
              headers,
            }
          ),
        ]);

        if (cancelled) return;

        if (postsRes.status === 404 && userRes.status === 404) {
          setNotFound(true);
          return;
        }

        const postsData = postsRes.ok ? await postsRes.json() : null;
        const userData = userRes.ok ? await userRes.json() : null;

        if (cancelled) return;

        if (postsData?.success) {
          if (postsData.author) {
            setAuthor(postsData.author);
          } else if (userData?.success && userData.user) {
            setAuthor(userData.user);
          }
          const loadedPosts = Array.isArray(postsData.posts)
            ? postsData.posts
            : [];
          setPosts(loadedPosts);
          setTopRead(
            Array.isArray(postsData.topRead) && postsData.topRead.length > 0
              ? postsData.topRead
              : [...loadedPosts]
                  .sort((a, b) => Number(b.views || 0) - Number(a.views || 0))
                  .slice(0, 5)
          );
          setCategories(
            Array.isArray(postsData.categories)
              ? postsData.categories.slice(0, 8)
              : []
          );
          const paginatedTotal = Number(postsData.pagination?.total ?? 0);
          setTotal(paginatedTotal);
          setTotalStories(Number(postsData.totalStories ?? paginatedTotal));
          setTotalPages(Number(postsData.pagination?.totalPages ?? 1));
          setIsFollowing(Boolean(postsData.isFollowing));
          setFollowerCount(Number(postsData.followerCount ?? 0));
        } else if (userData?.success && userData.user) {
          setAuthor(userData.user);
          setPosts([]);
          setTopRead([]);
          setCategories([]);
          setTotal(0);
          setTotalStories(0);
          setTotalPages(1);
          setIsFollowing(false);
          setFollowerCount(0);
        } else {
          setNotFound(true);
        }
      } catch {
        if (!cancelled) setNotFound(true);
      } finally {
        if (!cancelled) setLoading(false);
      }
    }, 0);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [rawId, page, selectedCategory, currentUser?.id]);

  const handleToggleFollow = async () => {
    if (!rawId || followLoading) return;

    const token = getAuthToken();
    const user = getStoredUser();
    if (!token || !user) {
      const currentPath =
        typeof window !== 'undefined' ? window.location.pathname : '/';
      sessionStorage.setItem('redirectAfterLogin', currentPath);
      router.push(`/login?redirect=${encodeURIComponent(currentPath)}`);
      return;
    }

    setFollowLoading(true);
    try {
      const res = await fetch(
        `${API_BASE_URL}/author/${encodeURIComponent(rawId)}/follow`,
        {
          method: 'POST',
          headers: authHeaders({ 'Content-Type': 'application/json' }),
        }
      );
      if (res.status === 401) {
        router.push(
          `/login?redirect=${encodeURIComponent(window.location.pathname)}`
        );
        return;
      }
      const data = await res.json();
      if (res.ok && data?.success) {
        setIsFollowing(Boolean(data.following));
        setFollowerCount(Number(data.followerCount ?? 0));
      }
    } catch (err) {
      console.error('Failed to update follow status', err);
    } finally {
      setFollowLoading(false);
    }
  };

  const handleSelectSearchArticle = (art: Article) => {
    setIsSearchOpen(false);
    router.push(`/news/articles/${encodeURIComponent(art.slug || art.id)}`);
  };

  const avatarSrc = resolveMediaUrl(author?.profile_picture);

  return (
    <div className="min-h-screen bg-white text-[#121212] flex flex-col font-sans antialiased">
      <Header
        onOpenSearch={() => setIsSearchOpen(true)}
        onOpenMenu={() => setIsMenuOpen(true)}
        onOpenSignIn={() => setIsSignInOpen(true)}
      />

      <main className="flex-1 pt-6 sm:pt-8 pb-16">
        <div className="max-w-[1280px] mx-auto px-4 sm:px-6 md:px-8">
          {loading ? (
            <div className="space-y-8">
              <div className="bg-[#f8f9fa] border-t-[3px] border-black border-x border-b border-neutral-200 p-8 flex items-center gap-4">
                <Spinner className="w-6 h-6 text-black" />
                <span className="text-sm text-neutral-600 font-medium">
                  Loading correspondent profile...
                </span>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                <SkeletonArticleCard />
                <SkeletonArticleCard />
                <SkeletonArticleCard />
              </div>
            </div>
          ) : notFound || !author ? (
            <div className="bg-[#f8f9fa] border-t-[3px] border-black border-x border-b border-neutral-200 p-12 text-center max-w-xl mx-auto my-8">
              <h1 className="text-2xl font-serif font-bold text-[#121212] mb-2">
                Author Profile Not Found
              </h1>
              <p className="text-sm text-neutral-600 mb-6">
                The requested journalist profile could not be located.
              </p>
              <Link
                href="/"
                className="inline-block px-5 py-2.5 bg-black text-white text-xs font-bold uppercase tracking-wider hover:bg-neutral-800 transition-colors"
              >
                Return to BBC Home
              </Link>
            </div>
          ) : (
            <>
              {/* Economist Clone Editorial Author Masthead */}
              <section className="border-t-[3px] border-black bg-[#f8f9fa] border-x border-b border-neutral-200 p-6 sm:p-8 lg:p-10 mb-8">
                <div className="flex flex-col md:flex-row md:items-start gap-6 lg:gap-8">
                  {/* Author Portrait */}
                  <div className="w-24 h-24 sm:w-28 sm:h-28 lg:w-32 lg:h-32 rounded-full overflow-hidden bg-[#131a26] text-white font-serif font-bold text-3xl sm:text-4xl flex items-center justify-center border-2 border-white shadow-sm flex-shrink-0">
                    {avatarSrc && !avatarError ? (
                      <img
                        src={avatarSrc}
                        alt={author.name || 'Correspondent'}
                        onError={() =>
                          setQueryState((prev) => ({
                            ...prev,
                            failedAvatarKey: `${rawId}:${author?.profile_picture || ''}`,
                          }))
                        }
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <span>{(author.name || 'B').charAt(0).toUpperCase()}</span>
                    )}
                  </div>

                  {/* Author Details & Actions */}
                  <div className="flex-1 min-w-0">
                    {/* Name + Follow + Social/Writer Actions Row */}
                    <div className="flex flex-wrap items-center justify-between gap-4">
                      <div className="flex flex-wrap items-center gap-3.5">
                        <h1 className="text-3xl sm:text-4xl lg:text-[42px] font-serif font-bold tracking-tight text-[#121212] leading-[1.12]">
                          {author.name || 'BBC News Staff'}
                        </h1>

                        {/* Economist-style Follow Button */}
                        <button
                          type="button"
                          onClick={handleToggleFollow}
                          disabled={followLoading}
                          aria-pressed={isFollowing}
                          className={`inline-flex items-center gap-1.5 px-4 py-1.5 rounded-full text-xs font-bold tracking-wide transition-colors cursor-pointer disabled:opacity-60 border ${
                            isFollowing
                              ? 'bg-[#e3120b] text-white border-[#e3120b] hover:bg-[#c20f09]'
                              : 'bg-[#121212] text-white border-[#121212] hover:bg-neutral-800'
                          }`}
                        >
                          {isFollowing ? (
                            <>
                              <Check className="w-3.5 h-3.5 stroke-[2.5]" />
                              <span>Following</span>
                            </>
                          ) : (
                            <>
                              <Plus className="w-3.5 h-3.5 stroke-[2.5]" />
                              <span>Follow</span>
                            </>
                          )}
                        </button>

                        {author.linkedin_url && (
                          <a
                            href={
                              author.linkedin_url.startsWith('http')
                                ? author.linkedin_url
                                : `https://${author.linkedin_url}`
                            }
                            target="_blank"
                            rel="noopener noreferrer"
                            aria-label={`${author.name} on LinkedIn`}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-white border border-neutral-300 text-xs font-bold text-[#0077b5] hover:border-[#0077b5] transition-colors"
                          >
                            <svg
                              width="13"
                              height="13"
                              viewBox="0 0 24 24"
                              fill="currentColor"
                            >
                              <path d="M19 0h-14c-2.761 0-5 2.239-5 5v14c0 2.761 2.239 5 5 5h14c2.762 0 5-2.239 5-5v-14c0-2.761-2.238-5-5-5zm-11 19h-3v-11h3v11zm-1.5-12.268c-.966 0-1.75-.79-1.75-1.764s.784-1.764 1.75-1.764 1.75.79 1.75 1.764-.783 1.764-1.75-1.764zm13.5 12.268h-3v-5.604c0-3.368-4-3.113-4 0v5.604h-3v-11h3v1.765c1.396-2.586 7-2.777 7 2.476v6.759z" />
                            </svg>
                            <span>LinkedIn</span>
                          </a>
                        )}
                      </div>
                    </div>

                    {/* Clean Metadata Row Below Writer Name */}
                    <div className="flex flex-wrap items-center gap-2.5 mt-2">
                      {author.id > 0 && author.writer_role && (
                        <>
                          <span className="text-xs font-bold uppercase tracking-wider text-[#e3120b]">
                            {author.writer_role}
                          </span>
                          <span className="text-xs text-neutral-300">|</span>
                        </>
                      )}
                      <span className="text-xs font-semibold text-neutral-600">
                        {totalStories}{' '}
                        {totalStories === 1
                          ? 'Published Article'
                          : 'Published Articles'}
                      </span>
                      {followerCount > 0 && (
                        <>
                          <span className="text-xs text-neutral-300">|</span>
                          <span className="text-xs font-semibold text-neutral-600">
                            {followerCount}{' '}
                            {followerCount === 1 ? 'Follower' : 'Followers'}
                          </span>
                        </>
                      )}
                      {author.country && (
                        <>
                          <span className="text-xs text-neutral-300">|</span>
                          <span className="inline-flex items-center gap-1 text-xs font-medium text-neutral-600">
                            <MapPin className="w-3.5 h-3.5 text-neutral-400" />
                            {author.country}
                          </span>
                        </>
                      )}
                    </div>

                    {author.bio?.trim() ? (
                      <p className="mt-3.5 text-[15px] sm:text-base text-neutral-700 leading-relaxed max-w-3xl line-clamp-3 sm:line-clamp-4">
                        {author.bio.trim()}
                      </p>
                    ) : null}

                    {/* Topic Coverage Filter Strip */}
                    {categories.length > 0 && (
                      <div className="mt-5 pt-4 border-t border-neutral-200/80 flex flex-wrap items-center gap-2">
                        <span className="text-[11px] font-bold uppercase tracking-wider text-neutral-500 mr-1">
                          Beats:
                        </span>
                        <button
                          type="button"
                          onClick={() =>
                            setQueryState((prev) => ({
                              ...prev,
                              rawId,
                              page: 1,
                              category: '',
                            }))
                          }
                          className={`px-3 py-1 text-xs font-bold border transition-colors cursor-pointer ${
                            selectedCategory === ''
                              ? 'bg-[#121212] text-white border-[#121212]'
                              : 'bg-white text-neutral-700 border-neutral-300 hover:border-black'
                          }`}
                        >
                          All ({totalStories})
                        </button>
                        {categories.map((cat) => (
                          <button
                            key={cat.name}
                            type="button"
                            onClick={() =>
                              setQueryState((prev) => ({
                                ...prev,
                                rawId,
                                page: 1,
                                category: cat.name,
                              }))
                            }
                            className={`px-3 py-1 text-xs font-bold border transition-colors cursor-pointer ${
                              selectedCategory === cat.name
                                ? 'bg-[#e3120b] text-white border-[#e3120b]'
                                : 'bg-white text-neutral-700 border-neutral-300 hover:border-black'
                            }`}
                          >
                            {cat.name} ({cat.count})
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              </section>

              {/* Main 8/4 Economist Editorial Split */}
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
                {/* Left 8 Cols: Uniform Horizontal Story List */}
                <div className="lg:col-span-8 min-w-0">
                  <div className="border-t-2 border-black pt-2.5 mb-6 flex items-center justify-between gap-4">
                    <h2 className="text-xs sm:text-[13px] font-black uppercase tracking-wider text-[#121212]">
                      {selectedCategory
                        ? `${selectedCategory.toUpperCase()} BY ${author.name.toUpperCase()}`
                        : `LATEST REPORTING BY ${author.name.toUpperCase()}`}
                    </h2>
                    <span className="text-xs font-medium text-neutral-500">
                      {total} {total === 1 ? 'story' : 'stories'}
                    </span>
                  </div>

                  {posts.length === 0 ? (
                    <div className="border border-neutral-200 bg-[#f8f9fa] p-10 text-center">
                      <p className="font-serif text-lg font-bold text-[#121212] mb-1.5">
                        No published stories yet
                      </p>
                      <p className="text-sm text-neutral-600 max-w-md mx-auto">
                        {selectedCategory
                          ? `${author.name} does not have any published articles in ${selectedCategory} yet.`
                          : `Published reporting by ${author.name} will appear here once articles go live.`}
                      </p>
                      {selectedCategory ? (
                        <button
                          type="button"
                          onClick={() =>
                            setQueryState((prev) => ({
                              ...prev,
                              rawId,
                              page: 1,
                              category: '',
                            }))
                          }
                          className="mt-5 px-4 py-2 bg-black text-white text-xs font-bold uppercase tracking-wider cursor-pointer"
                        >
                          Show All Beats
                        </button>
                      ) : null}
                    </div>
                  ) : (
                    <div className="divide-y divide-neutral-200">
                      {posts.map((post) => {
                        const articleHref = `/news/articles/${encodeURIComponent(
                          post.slug || post.id
                        )}`;
                        const catName =
                          post.mainCategory ||
                          post.main_category ||
                          post.category ||
                          'World News';
                        const catHref = `/${getCategorySlugByName(catName)}`;
                        const thumbSrc = resolveMediaUrl(
                          post.imageUrl || post.image_url,
                          '/hero-lead.jpg'
                        );

                        return (
                          <article
                            key={post.id}
                            className="py-6 first:pt-0 flex flex-col sm:flex-row gap-5 items-start group"
                          >
                            <Link
                              href={articleHref}
                              className="w-full sm:w-56 aspect-[16/10] bg-neutral-100 overflow-hidden flex-shrink-0"
                            >
                              <img
                                src={thumbSrc}
                                alt={post.title}
                                onError={(e) => {
                                  (e.currentTarget as HTMLImageElement).src =
                                    '/hero-lead.jpg';
                                }}
                                className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                              />
                            </Link>

                            <div className="flex-1 min-w-0">
                              <div className="flex flex-wrap items-center gap-2 mb-1.5">
                                <Link
                                  href={catHref}
                                  className="text-[11px] font-bold uppercase tracking-wider text-[#e3120b] hover:underline"
                                >
                                  {catName}
                                </Link>
                                <span className="text-xs text-neutral-300">
                                  ·
                                </span>
                                <span className="text-xs text-neutral-500">
                                  {formatDate(
                                    post.published_at || post.created_at
                                  )}
                                </span>
                                {post.readDuration || post.read_duration ? (
                                  <>
                                    <span className="text-xs text-neutral-300">
                                      ·
                                    </span>
                                    <span className="text-xs text-neutral-500">
                                      {post.readDuration || post.read_duration}{' '}
                                      min read
                                    </span>
                                  </>
                                ) : null}
                              </div>

                              <Link href={articleHref}>
                                <h3 className="font-serif font-bold text-xl leading-snug text-[#121212] group-hover:underline line-clamp-2 sm:line-clamp-3">
                                  {post.title}
                                </h3>
                              </Link>

                              {(post.cardSummary ||
                                post.summary ||
                                post.subtitle) && (
                                <p className="mt-2 text-sm text-neutral-600 line-clamp-2 leading-relaxed">
                                  {post.cardSummary ||
                                    post.summary ||
                                    post.subtitle}
                                </p>
                              )}
                            </div>
                          </article>
                        );
                      })}
                    </div>
                  )}

                  {/* Pagination */}
                  {totalPages > 1 && (
                    <div className="mt-8 pt-6 border-t border-neutral-200 flex items-center justify-between text-xs">
                      <button
                        type="button"
                        disabled={page <= 1}
                        onClick={() => {
                          setQueryState((prev) => ({
                            ...prev,
                            rawId,
                            page: Math.max(1, page - 1),
                          }));
                          window.scrollTo({ top: 0, behavior: 'smooth' });
                        }}
                        className="px-4 py-2 border border-neutral-300 font-bold uppercase tracking-wider hover:border-black disabled:opacity-40 cursor-pointer"
                      >
                        ← Previous
                      </button>
                      <span className="font-semibold text-neutral-600">
                        Page {page} of {totalPages}
                      </span>
                      <button
                        type="button"
                        disabled={page >= totalPages}
                        onClick={() => {
                          setQueryState((prev) => ({
                            ...prev,
                            rawId,
                            page: Math.min(totalPages, page + 1),
                          }));
                          window.scrollTo({ top: 0, behavior: 'smooth' });
                        }}
                        className="px-4 py-2 border border-neutral-300 font-bold uppercase tracking-wider hover:border-black disabled:opacity-40 cursor-pointer"
                      >
                        Next →
                      </button>
                    </div>
                  )}
                </div>

                {/* Right 4 Cols: Sticky Economist Most Read + Advertisement (follows scroll) */}
                <aside className="lg:col-span-4 lg:sticky lg:top-[84px] self-start space-y-6">
                  <div className="border-t-2 border-black pt-2.5">
                    <h2 className="text-xs font-black uppercase tracking-wider text-[#121212] mb-4">
                      MOST READ BY {author.name.toUpperCase()}
                    </h2>

                    {topRead.length === 0 ? (
                      <p className="text-xs text-neutral-500">
                        No stories available yet.
                      </p>
                    ) : (
                      <ol className="divide-y divide-neutral-200">
                        {topRead.map((story, idx) => (
                          <li
                            key={story.id}
                            className="py-3 first:pt-0 last:pb-0"
                          >
                            <Link
                              href={`/news/articles/${encodeURIComponent(
                                story.slug || story.id
                              )}`}
                              className="flex items-start gap-3.5 group"
                            >
                              <span className="font-sans font-extrabold text-[22px] text-[#e3120b] leading-none mt-0.5 tabular-nums w-4 shrink-0">
                                {idx + 1}
                              </span>
                              <div className="min-w-0">
                                <h4 className="font-serif font-bold text-[15px] leading-snug text-[#121212] group-hover:underline line-clamp-2">
                                  {story.title}
                                </h4>
                                <span className="text-[11px] text-neutral-500 mt-1 block">
                                  {story.mainCategory ||
                                    story.category ||
                                    'BBC News'}{' '}
                                  · {(story.views || 0).toLocaleString()} views
                                </span>
                              </div>
                            </Link>
                          </li>
                        ))}
                      </ol>
                    )}
                  </div>

                  {/* Editorial Advertisement */}
                  <div className="border-t border-neutral-200 pt-2">
                    <div className="text-[10px] font-sans font-medium uppercase tracking-[0.2em] text-[#7e7e7e] text-right mb-2.5">
                      ADVERTISEMENT
                    </div>
                    <div className="w-full bg-[#f9f9f9] border border-[#ebebeb] h-[250px] flex items-center justify-center select-none">
                      <span className="text-sm font-sans font-medium text-[#767676] tracking-wide">
                        300 x 250
                      </span>
                    </div>
                  </div>
                </aside>
              </div>
            </>
          )}
        </div>
      </main>

      <AdBanner slotId="author-banner-1" type="placeholder" sizeText="1000 x 350" />

      <Footer />

      <SearchModal
        isOpen={isSearchOpen}
        onClose={() => setIsSearchOpen(false)}
        onSelectArticle={handleSelectSearchArticle}
      />

      <MobileMenu
        isOpen={isMenuOpen}
        onClose={() => setIsMenuOpen(false)}
        onOpenSearch={() => setIsSearchOpen(true)}
        onOpenSignIn={() => setIsSignInOpen(true)}
      />

      <SignInModal
        isOpen={isSignInOpen}
        onClose={() => setIsSignInOpen(false)}
      />
    </div>
  );
}

'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { API_BASE_URL } from '../lib/api';
import { usePathname, useRouter } from 'next/navigation';
import { Menu, Search } from 'lucide-react';
import { navCategories } from '../data/bbcData';
import { findCategoryBySlug } from '../data/categoriesData';
import { AuthUser } from '../types';
import {
  clearAuthSession,
  getDisplayName,
  getStoredUser,
} from '../lib/auth';
import { resolveMediaUrl } from '../lib/api';
import ProfileDrawer from './ProfileDrawer';
import ReaderProfileSettingsModal from './ReaderProfileSettingsModal';
import BrandLogo from './BrandLogo';

interface HeaderProps {
  onOpenSearch?: () => void;
  onOpenMenu?: () => void;
  onOpenSignIn?: () => void;
  onProfileClick?: () => void;
  hideCategoryBar?: boolean;
}

export default function Header({
  onOpenSearch,
  onOpenMenu,
  onOpenSignIn,
  onProfileClick,
  hideCategoryBar = false,
}: HeaderProps) {
  const pathname = usePathname() || '/';
  const router = useRouter();

  const decodedPath = decodeURIComponent(pathname);
  const currentSlug = decodedPath.replace(/^\//, '');

  const resolvedCategory = findCategoryBySlug(currentSlug);
  const activeMainCategory = resolvedCategory?.main || null;
  const activeSubcategory =
    resolvedCategory && !resolvedCategory.isMain ? resolvedCategory.sub : null;

  const [selectedMainSlug, setSelectedMainSlug] = useState<string | null>(null);
  const [prevPathname, setPrevPathname] = useState(pathname);

  if (prevPathname !== pathname) {
    setPrevPathname(pathname);
    setSelectedMainSlug(activeMainCategory ? activeMainCategory.slug : null);
  }

  const [user, setUser] = useState<AuthUser | null>(null);
  const [isDrawerOpen, setIsDrawerOpen] = useState(false);
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);

  useEffect(() => {
    const syncAuth = () => {
      setUser(getStoredUser());
    };
    syncAuth();
    window.addEventListener('authUpdated', syncAuth);
    window.addEventListener('userProfileUpdated', syncAuth);
    window.addEventListener('storage', syncAuth);
    return () => {
      window.removeEventListener('authUpdated', syncAuth);
      window.removeEventListener('userProfileUpdated', syncAuth);
      window.removeEventListener('storage', syncAuth);
    };
  }, []);

  const displayedCategory = selectedMainSlug
    ? findCategoryBySlug(selectedMainSlug)?.main || activeMainCategory
    : activeMainCategory;

  const subcategoriesToDisplay = displayedCategory?.subcategories || [];

  const handleSignOut = () => {
    clearAuthSession();
    setUser(null);
    setIsDrawerOpen(false);
    router.push('/');
  };

  const displayName = getDisplayName(user);
  const userPhoto = resolveMediaUrl(user?.profile_picture);

  const handleLogoClick = (e: React.MouseEvent) => {
    setSelectedMainSlug(null);
    if (pathname === '/' || pathname === '') {
      e.preventDefault();
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } else {
      window.scrollTo({ top: 0, behavior: 'instant' });
    }
  };

  const [scrolled, setScrolled] = useState(false);
  const [returningTop, setReturningTop] = useState(false);
  const tickerRef = React.useRef<HTMLDivElement>(null);

  const DEFAULT_MARKET_TICKER_ITEMS = [
    { name: 'Nikkei', value: '61,060.46', change: '+0.50% ↑', up: true },
    { name: 'Hang Seng', value: '22,723.81', change: '+1.01% ↑', up: true },
    { name: 'Shanghai', value: '3,583.57', change: '+0.59% ↑', up: true },
    { name: 'S&P 500', value: '7,356.81', change: '-0.49% ↓', up: false },
    { name: 'NASDAQ', value: '24,777.27', change: '-0.64% ↓', up: false },
    { name: 'BSE Sensex', value: '81,642.69', change: '-0.66% ↓', up: false },
    { name: 'Gold', value: '$3,546.20', change: '-0.51% ↓', up: false },
    { name: 'Crude Oil', value: '$76.85', change: '-2.63% ↓', up: false },
    { name: 'Bitcoin', value: '$48,736.37', change: '+1.23% ↑', up: true },
    { name: 'Ethereum', value: '$1,572.62', change: '+2.02% ↑', up: true },
  ];

  const [MARKET_TICKER_ITEMS, setMarketTickerItems] = useState(DEFAULT_MARKET_TICKER_ITEMS);

  useEffect(() => {
    let active = true;
    const loadMarkets = () => {
      fetch(`${API_BASE_URL}/markets`)
        .then((r) => (r.ok ? r.json() : null))
        .then((data) => {
          if (!active || !data?.success || !Array.isArray(data.markets) || data.markets.length === 0) return;
          const filtered = data.markets
            .filter((m: any) => m.key !== 'dow')
            .map((m: any) => ({
              name: m.name,
              value: m.value,
              change: m.change,
              up: Boolean(m.up),
            }));
          if (filtered.length > 0) setMarketTickerItems(filtered);
        })
        .catch(() => {});
    };
    loadMarkets();
    const id = setInterval(loadMarkets, 60000);
    return () => {
      active = false;
      clearInterval(id);
    };
  }, []);

  const scrollTicker = (dir: 'left' | 'right') => {
    if (!tickerRef.current) return;
    tickerRef.current.scrollBy({ left: dir === 'left' ? -220 : 220, behavior: 'smooth' });
  };

  useEffect(() => {
    const onScroll = () => {
      const y = window.scrollY;
      setScrolled((prev) => {
        if (!prev && y > 230) return true;
        if (prev && y < 120) {
          setReturningTop(true);
          setTimeout(() => setReturningTop(false), 380);
          return false;
        }
        return prev;
      });
    };
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  return (
    <>
      <div className={scrolled ? 'h-[106px] sm:h-[114px]' : 'h-0'} />
      <div className={`w-full ${scrolled ? 'fixed top-0 left-0 right-0 z-50 animate-slide-down' : `relative z-50 ${returningTop ? 'animate-slide-down' : ''}`}`}>
      {/* Top LIVE Market Ticker Bar */}
      <div className="w-full bg-white border-b border-neutral-200 text-[11.5px] font-sans">
        <div className="w-full px-4 sm:px-6 md:px-8 h-9 sm:h-10 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2 shrink-0 pr-2 border-r border-neutral-200">
            <span className="w-2 h-2 bg-[#0b8a4e] inline-block" />
            <span className="font-bold text-[#0b8a4e] tracking-wider uppercase text-[10.5px]">LIVE</span>
          </div>

          <div
            ref={tickerRef}
            className="flex-1 flex items-center gap-5 overflow-x-auto no-scrollbar whitespace-nowrap"
          >
            {MARKET_TICKER_ITEMS.map((item) => (
              <div key={item.name} className="inline-flex items-center gap-1.5 shrink-0">
                <span className="font-bold text-neutral-900">{item.name}</span>
                <span className={item.up ? 'text-[#0b8a4e] font-medium' : 'text-[#b91c1c] font-medium'}>
                  {item.value} {item.change}
                </span>
              </div>
            ))}
          </div>

          <div className="hidden sm:flex items-center gap-1 shrink-0 pl-2">
            <button
              type="button"
              onClick={() => scrollTicker('left')}
              className="px-1.5 py-0.5 text-base sm:text-lg leading-none font-bold text-neutral-600 hover:text-black cursor-pointer"
              aria-label="Scroll markets left"
            >
              ‹
            </button>
            <button
              type="button"
              onClick={() => scrollTicker('right')}
              className="px-1.5 py-0.5 text-base sm:text-lg leading-none font-bold text-neutral-600 hover:text-black cursor-pointer"
              aria-label="Scroll markets right"
            >
              ›
            </button>
          </div>
        </div>
      </div>

      <nav className="w-full bg-white border-b border-neutral-200 shadow-[0_1px_2px_rgba(0,0,0,0.03)]">
        <div className="w-full px-4 sm:px-6 md:px-8 h-[74px] sm:h-[82px] flex items-center justify-between relative">
          {/* Left Side: Menu Hamburger & Search Icons */}
          <div className="flex items-center gap-2 sm:gap-3">
            {onOpenMenu ? (
              <button
                type="button"
                onClick={onOpenMenu}
                className="p-1.5 hover:bg-neutral-100 rounded-sm text-neutral-900 transition cursor-pointer flex items-center justify-center"
                aria-label="Open navigation menu"
                title="Menu"
              >
                <Menu className="w-5 h-5 sm:w-6 sm:h-6 stroke-[2.2]" />
              </button>
            ) : (
              <Link
                href="/"
                onClick={handleLogoClick}
                className="p-1.5 hover:bg-neutral-100 rounded-sm text-neutral-900 transition cursor-pointer flex items-center justify-center"
                aria-label="BBC Home"
                title="Home"
              >
                <Menu className="w-5 h-5 sm:w-6 sm:h-6 stroke-[2.2]" />
              </Link>
            )}

            {onOpenSearch && (
              <button
                type="button"
                onClick={onOpenSearch}
                className="hidden md:flex p-1.5 hover:bg-neutral-100 rounded-sm text-neutral-900 transition cursor-pointer items-center justify-center"
                aria-label="Search BBC"
                title="Search"
              >
                <Search className="w-5 h-5 sm:w-6 sm:h-6 stroke-[2.2]" />
              </button>
            )}
          </div>

          {/* Center: Washington States News Logo (Main at top, Scroll Down on scroll) */}
          <div className="absolute left-1/2 -translate-x-1/2 flex items-center">
            <Link
              href="/"
              scroll={true}
              onClick={handleLogoClick}
              className="flex items-center cursor-pointer"
              aria-label="Washington States News Home"
            >
              <BrandLogo
                swapOnScroll
                mainClassName="h-[20px] sm:h-[28px] md:h-[34px] max-w-[54vw] sm:max-w-none"
                scrollClassName="h-[17px] sm:h-[22px] md:h-[26px] max-w-[54vw] sm:max-w-none"
              />
            </Link>
          </div>

          {/* Right Side: Newsletter Signup + Signed-In Profile Pill OR Register & Sign In */}
          <div className="flex items-center gap-3 sm:gap-4">
            <Link
              href="/newsletter"
              className="hidden sm:inline-flex items-center text-[13px] md:text-[14px] font-bold text-neutral-900 hover:underline whitespace-nowrap pr-3 border-r border-neutral-300"
            >
              Newsletter Signup
            </Link>
            {user ? (
              <button
                type="button"
                onClick={() => {
                  if (onProfileClick) {
                    onProfileClick();
                  } else {
                    setIsDrawerOpen(true);
                  }
                }}
                className="flex items-center gap-2.5 pl-1.5 pr-3 py-1 rounded-full border border-neutral-200 hover:border-neutral-400 bg-white transition cursor-pointer"
                aria-label="Open account menu"
              >
                <div className="relative flex-shrink-0">
                  <div className="w-7 h-7 rounded-full overflow-hidden bg-neutral-900 text-white text-xs font-bold flex items-center justify-center">
                    {userPhoto ? (
                      <img
                        src={userPhoto}
                        alt={displayName}
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <span>{displayName.charAt(0).toUpperCase()}</span>
                    )}
                  </div>
                  {/* Green color Active circle for all logged-in users */}
                  <span
                    data-testid="active-status-dot"
                    aria-label="Active user"
                    title="Active"
                    className="absolute -bottom-0.5 -right-0.5 w-2.5 h-2.5 bg-[#00be81] border-2 border-white rounded-full pointer-events-none shadow-xs"
                  />
                </div>
                <span className="hidden sm:inline text-xs font-bold text-neutral-900 max-w-[130px] truncate">
                  {displayName}
                </span>
                <span className="text-[10px] font-bold uppercase tracking-wider px-1.5 py-0.5 rounded bg-neutral-100 text-neutral-600 hidden md:inline">
                  {user.role}
                </span>
              </button>
            ) : (
              <>
                <Link
                  href="/register"
                  className="hidden md:inline-flex bg-black hover:bg-neutral-800 text-white text-[11px] sm:text-xs font-bold px-3.5 sm:px-4 py-1.5 transition cursor-pointer items-center"
                >
                  Register
                </Link>

                <Link
                  href="/login"
                  className="text-neutral-900 hover:underline font-bold text-xs transition cursor-pointer"
                >
                  Sign In
                </Link>
              </>
            )}
          </div>
        </div>
      </nav>
      </div>

      {/* Categories Bar */}
      {!hideCategoryBar && (
        <div className="w-full bg-white border-b border-neutral-200 relative z-40">
          <div className="max-w-[1640px] mx-auto px-3 sm:px-6 md:px-8 flex items-center justify-start md:justify-center">
            <ul className="w-full md:w-auto flex items-center space-x-3 sm:space-x-6 text-[14px] font-bold py-1.5 sm:py-2 whitespace-nowrap overflow-x-auto no-scrollbar">
              {navCategories.map((cat) => {
                const isHome = cat.href === '/';
                let isActive = false;

                if (isHome) {
                  isActive = pathname === '/' && !selectedMainSlug;
                } else if (displayedCategory) {
                  const catClean = cat.name
                    .toLowerCase()
                    .replace(/[^a-z0-9]/g, '');
                  const dispClean = displayedCategory.name
                    .toLowerCase()
                    .replace(/[^a-z0-9]/g, '');
                  isActive = catClean === dispClean;
                } else {
                  isActive =
                    decodedPath.toLowerCase() === cat.href.toLowerCase();
                }

                return (
                  <li key={cat.name} className="relative py-1">
                    <Link
                      href={cat.href}
                      onClick={(e) => {
                        if (isHome) {
                          setSelectedMainSlug(null);
                          if (pathname === '/' || pathname === '') {
                            e.preventDefault();
                            window.scrollTo({ top: 0, behavior: 'smooth' });
                          } else {
                            window.scrollTo({ top: 0, behavior: 'instant' });
                          }
                        } else {
                          setSelectedMainSlug(cat.slug);
                        }
                      }}
                      className={`transition cursor-pointer inline-block ${
                        isActive
                          ? 'text-black'
                          : 'text-neutral-800 hover:text-black hover:underline'
                      }`}
                    >
                      {cat.name}
                      {isActive && (
                        <span className="absolute -bottom-1 left-0 right-0 h-[2.5px] bg-black" />
                      )}
                    </Link>
                  </li>
                );
              })}
            </ul>
          </div>
        </div>
      )}

      {/* Subcategories Bar */}
      {!hideCategoryBar && subcategoriesToDisplay.length > 0 && (
        <div className="w-full bg-white border-b border-neutral-200 relative z-30 animate-in fade-in duration-150">
          <div className="max-w-[1640px] mx-auto px-4 sm:px-6 md:px-8 flex items-center justify-center">
            <ul className="flex items-center space-x-5 sm:space-x-7 text-[12px] sm:text-[12.5px] font-normal py-2.5 whitespace-nowrap overflow-x-auto no-scrollbar text-neutral-800">
              {subcategoriesToDisplay.map((sub) => {
                const subClean = sub.slug
                  .toLowerCase()
                  .replace(/[^a-z0-9]/g, '');
                const pathClean = currentSlug
                  .toLowerCase()
                  .replace(/[^a-z0-9]/g, '');
                const isSubActive =
                  subClean === pathClean ||
                  (activeSubcategory && activeSubcategory.slug === sub.slug);

                return (
                  <li key={sub.slug} className="relative py-0.5">
                    <Link
                      href={encodeURI(`/${sub.slug}`)}
                      className={`transition cursor-pointer inline-block ${
                        isSubActive
                          ? 'text-black font-bold'
                          : 'text-neutral-700 hover:text-black hover:underline'
                      }`}
                    >
                      {sub.name}
                      {isSubActive && (
                        <span className="absolute -bottom-1 left-0 right-0 h-[2px] bg-black" />
                      )}
                    </Link>
                  </li>
                );
              })}
            </ul>
          </div>
        </div>
      )}

      {!onProfileClick && (
        <>
          <ProfileDrawer
            isOpen={isDrawerOpen}
            onClose={() => setIsDrawerOpen(false)}
            user={user}
            profileData={{ fullName: displayName, photo: userPhoto }}
            onOpenSettings={() => {
              setIsDrawerOpen(false);
              setIsSettingsOpen(true);
            }}
            onSignOut={handleSignOut}
          />
          <ReaderProfileSettingsModal
            isOpen={isSettingsOpen}
            onClose={() => setIsSettingsOpen(false)}
            onProfileUpdate={() => {
              setUser(getStoredUser());
            }}
          />
        </>
      )}
    </>
  );
}

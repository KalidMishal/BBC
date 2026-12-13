'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { X, Search, ChevronDown, ChevronUp } from 'lucide-react';
import { mainCategories } from '../data/categoriesData';
import BrandLogo from './BrandLogo';

interface MobileMenuProps {
  isOpen: boolean;
  onClose: () => void;
  onOpenSearch: () => void;
  onOpenSignIn?: () => void;
}

export default function MobileMenu({
  isOpen,
  onClose,
  onOpenSearch,
}: MobileMenuProps) {
  const router = useRouter();
  const pathname = usePathname() || '/';
  const [openCategories, setOpenCategories] = useState<Record<string, boolean>>({});

  if (!isOpen) return null;

  const handleLogoClick = (e: React.MouseEvent) => {
    onClose();
    if (pathname === '/' || pathname === '') {
      e.preventDefault();
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } else {
      window.scrollTo({ top: 0, behavior: 'instant' });
    }
  };

  const toggleCategory = (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    setOpenCategories((prev) => ({
      ...prev,
      [id]: !prev[id],
    }));
  };

  const handleNavigate = (slug: string) => {
    onClose();
    if (typeof window !== 'undefined') {
      window.location.href = encodeURI(`/${slug}`);
    } else {
      router.push(encodeURI(`/${slug}`));
    }
  };

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-50 bg-black/70 backdrop-blur-xs flex justify-start animate-in fade-in duration-200 cursor-pointer"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="bg-[#121212] text-white w-full sm:max-w-[460px] h-full overflow-y-auto flex flex-col justify-between p-5 sm:p-6 shadow-2xl animate-in slide-in-from-left duration-200 cursor-default"
      >
        <div>
          {/* Header Bar */}
          <div className="flex items-center justify-between pb-5 border-b border-neutral-800">
            <div className="w-9 h-9 shrink-0 md:hidden" aria-hidden="true" />
            <Link
              href="/"
              scroll={true}
              onClick={handleLogoClick}
              className="flex items-center cursor-pointer"
              aria-label="Washington States News Home"
            >
              <BrandLogo onDark mainClassName="h-6 sm:h-7 max-w-[60vw] sm:max-w-none" />
            </Link>
            <button
              type="button"
              onClick={onClose}
              className="text-neutral-400 hover:text-white p-1.5 rounded hover:bg-neutral-800 transition cursor-pointer"
              aria-label="Close menu"
            >
              <X className="w-6 h-6 stroke-[2]" />
            </button>
          </div>

          {/* Search Trigger */}
          <div className="py-4 border-b border-neutral-800">
            <button
              type="button"
              onClick={() => {
                onClose();
                onOpenSearch();
              }}
              className="w-full flex items-center space-x-3 bg-neutral-900 hover:bg-neutral-800 text-neutral-300 px-4 py-2.5 rounded text-sm transition cursor-pointer"
            >
              <Search className="w-4 h-4 text-neutral-400" />
              <span>Search BBC</span>
            </button>
          </div>

          {/* 15 Main Categories & 84 Subcategories */}
          <div className="py-4">
            <ul className="divide-y divide-neutral-800/80">
              {mainCategories.map((category) => {
                const isCatOpen = !!openCategories[category.id];
                const hasSubcategories = category.subcategories.length > 0;

                return (
                  <li key={category.id} className="py-1">
                    <div className="flex items-center justify-between group rounded hover:bg-neutral-900 transition">
                      <button
                        type="button"
                        onClick={() => handleNavigate(category.slug)}
                        className="flex-1 text-left py-2.5 px-2 text-neutral-100 hover:text-white font-bold text-[15px] sm:text-base transition cursor-pointer flex items-center space-x-2"
                      >
                        <span className="group-hover:translate-x-0.5 transition-transform">
                          {category.name}
                        </span>
                      </button>

                      {hasSubcategories && (
                        <button
                          type="button"
                          onClick={(e) => toggleCategory(category.id, e)}
                          className="p-2 text-neutral-400 hover:text-white rounded hover:bg-neutral-800 transition cursor-pointer"
                          aria-label={`Toggle ${category.name} subcategories`}
                          title={`Toggle ${category.name} subcategories`}
                        >
                          {isCatOpen ? (
                            <ChevronUp className="w-4 h-4 text-neutral-200 stroke-[2.5]" />
                          ) : (
                            <ChevronDown className="w-4 h-4 text-neutral-400 group-hover:text-white stroke-[2.2]" />
                          )}
                        </button>
                      )}
                    </div>

                    {hasSubcategories && isCatOpen && (
                      <div className="mt-1 mb-2 ml-4 pl-1 animate-in fade-in slide-in-from-top-1 duration-150">
                        <ul className="space-y-1">
                          {category.subcategories.map((sub) => (
                            <li key={sub.slug}>
                              <button
                                type="button"
                                onClick={() => handleNavigate(sub.slug)}
                                className="w-full text-left py-1.5 px-2 text-[13.5px] text-neutral-300 hover:text-white hover:bg-neutral-900/90 rounded transition cursor-pointer"
                              >
                                {sub.name}
                              </button>
                            </li>
                          ))}
                        </ul>
                      </div>
                    )}
                  </li>
                );
              })}
            </ul>
          </div>
        </div>
      </div>
    </div>
  );
}

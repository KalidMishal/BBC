'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { Mail, Check } from 'lucide-react';
import Header from '../../components/Header';
import MobileMenu from '../../components/MobileMenu';
import Footer from '../../components/Footer';
import { mainCategories } from '../../data/categoriesData';
import { API_BASE_URL } from '../../lib/api';

export default function NewsletterPage() {
  const [selectedCategories, setSelectedCategories] = useState<string[]>([]);
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const [email, setEmail] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [isSubscribedSuccess, setIsSubscribedSuccess] = useState(false);
  const [statusMessage, setStatusMessage] = useState<{
    type: 'success' | 'error';
    text: string;
    requiresLogin?: boolean;
  } | null>(null);

  const allCategoryNames = mainCategories.map((c) => c.name);
  const allSelected =
    allCategoryNames.length > 0 &&
    allCategoryNames.every((name) => selectedCategories.includes(name));

  const toggleCategory = (name: string) => {
    setSelectedCategories((prev) =>
      prev.includes(name) ? prev.filter((item) => item !== name) : [...prev, name]
    );
  };

  const handleToggleAll = () => {
    if (allSelected) {
      setSelectedCategories([]);
    } else {
      setSelectedCategories(allCategoryNames);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setStatusMessage(null);

    const trimmedEmail = email.trim();
    if (!trimmedEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
      setStatusMessage({ type: 'error', text: 'Please enter a valid email address.' });
      return;
    }

    if (selectedCategories.length === 0) {
      setStatusMessage({
        type: 'error',
        text: 'Please select at least one newsletter category.',
      });
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch(`${API_BASE_URL}/newsletter/subscribe`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: trimmedEmail,
          categories: selectedCategories,
        }),
      });
      const data = await res.json();
      if (res.ok && data.success) {
        setIsSubscribedSuccess(true);
        setEmail('');
      } else {
        setStatusMessage({
          type: 'error',
          text: data.error || 'Failed to subscribe. Please try again.',
          requiresLogin: Boolean(data.requiresLogin),
        });
      }
    } catch {
      setStatusMessage({
        type: 'error',
        text: 'Network error. Please try again.',
      });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-white text-[#141414]">
      <Header onOpenMenu={() => setIsMenuOpen(true)} />
      <MobileMenu isOpen={isMenuOpen} onClose={() => setIsMenuOpen(false)} onOpenSearch={() => {}} />

      <main className="flex-1 w-full">
        {isSubscribedSuccess ? (
          <section className="max-w-[540px] mx-auto px-4 py-20 sm:py-28 text-center">
            <div className="w-16 h-16 rounded-full border-2 border-emerald-500 text-emerald-500 flex items-center justify-center mx-auto mb-6">
              <Check className="w-8 h-8 stroke-[2.5]" />
            </div>
            <h1 className="text-3xl sm:text-4xl font-extrabold text-[#141414] tracking-tight mb-3">
              You&apos;re all signed up!
            </h1>
            <p className="text-sm text-neutral-500 leading-relaxed max-w-[400px] mx-auto mb-8">
              Thanks for subscribing. Check your inbox to confirm your subscription and start
              receiving the best of our reporting.
            </p>
            <Link
              href="/"
              className="inline-flex items-center justify-center bg-[#cc0000] hover:bg-[#a80000] text-white text-[11px] font-bold tracking-[0.08em] uppercase px-7 py-3 rounded-[2px] transition-colors"
            >
              BACK TO HOME
            </Link>
          </section>
        ) : (
          <>
            {/* Top Banner */}
        <section className="border-b border-gray-200 bg-[#fafafa] py-12 sm:py-16 px-4 text-center">
          <h1 className="font-serif text-3xl sm:text-4xl md:text-[42px] font-bold tracking-[0.22em] text-[#bb1919] uppercase">
            NEWSLETTERS
          </h1>
          <div className="w-16 h-[2px] bg-[#bb1919] mx-auto my-4" />
          <p className="text-xs sm:text-sm text-neutral-500">
            Stay up to date with our daily newsletter
          </p>
        </section>

        {/* Main Form Container */}
        <section className="max-w-[780px] mx-auto px-4 sm:px-6 py-12 sm:py-14">
          <div className="text-center mb-8">
            <h2 className="font-serif text-2xl sm:text-[28px] font-normal text-[#141414] mb-3">
              Let the best of Washington States News come to you.
            </h2>
            <p className="text-xs sm:text-[13px] text-neutral-500 max-w-[540px] mx-auto leading-relaxed">
              Select any of the free newsletters below. Then, enter your email address and click
              &ldquo;Sign Up.&rdquo; Your newsletter subscriptions with us are subject to Washington
              States News&apos;s{' '}
              <Link href="/terms" className="text-[#bb1919] underline hover:opacity-80">
                Terms and Conditions
              </Link>{' '}
              and{' '}
              <Link href="/privacy" className="text-[#bb1919] underline hover:opacity-80">
                Privacy Policy
              </Link>
              .
            </p>

            <button
              type="button"
              onClick={handleToggleAll}
              className="mt-6 inline-flex items-center justify-center bg-[#cc0000] hover:bg-[#a80000] text-white text-[11px] font-bold tracking-[0.08em] uppercase px-6 py-3 rounded-[2px] transition-colors cursor-pointer"
            >
              {allSelected ? 'DESELECT ALL NEWSLETTERS' : 'SELECT ALL NEWSLETTERS'}
            </button>
          </div>

          <hr className="border-gray-200 mb-8" />

          {/* 2-Column Category Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-10 gap-y-7 mb-10">
            {mainCategories.map((cat) => {
              const checked = selectedCategories.includes(cat.name);
              const subList = cat.subcategories.map((s) => s.name).join(', ');
              return (
                <label
                  key={cat.id}
                  className="flex items-start gap-3 cursor-pointer group select-none"
                >
                  <button
                    type="button"
                    role="checkbox"
                    aria-checked={checked}
                    onClick={() => toggleCategory(cat.name)}
                    className={`mt-0.5 w-4 h-4 shrink-0 rounded-[2px] border flex items-center justify-center transition-colors cursor-pointer ${
                      checked
                        ? 'bg-[#cc0000] border-[#cc0000] text-white'
                        : 'bg-white border-gray-400 group-hover:border-gray-600'
                    }`}
                  >
                    {checked && <Check className="w-3 h-3 stroke-[3]" />}
                  </button>
                  <div onClick={() => toggleCategory(cat.name)} className="flex-1">
                    <div className="font-serif text-[15px] font-bold text-[#141414] leading-snug">
                      {cat.name}
                    </div>
                    {subList && (
                      <div className="text-[11px] text-neutral-500 leading-relaxed mt-1">
                        {subList}
                      </div>
                    )}
                  </div>
                </label>
              );
            })}
          </div>

          <hr className="border-gray-200 mb-8" />

          {/* Email + Sign Up Now */}
          <form
            onSubmit={handleSubmit}
            className="flex flex-col sm:flex-row items-stretch sm:items-center justify-center gap-2.5 max-w-[480px] mx-auto"
          >
            <div className="relative flex-1">
              <Mail className="w-4 h-4 text-neutral-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="Enter your email"
                className="w-full h-11 pl-9 pr-3 border border-gray-300 rounded-[2px] text-sm text-[#141414] placeholder:text-neutral-400 focus:outline-none focus:border-[#141414]"
              />
            </div>
            <button
              type="submit"
              disabled={submitting}
              className="h-11 px-6 bg-[#cc0000] hover:bg-[#a80000] disabled:opacity-60 text-white text-[11px] font-bold tracking-[0.08em] uppercase rounded-[2px] transition-colors cursor-pointer shrink-0"
            >
              {submitting ? 'SIGNING UP...' : 'SIGN UP NOW'}
            </button>
          </form>

          {statusMessage && (
            <div
              className={`mt-4 text-center text-xs sm:text-sm font-medium ${
                statusMessage.type === 'success' ? 'text-emerald-700' : 'text-[#bb1919]'
              }`}
            >
              <span>{statusMessage.text}</span>
              {statusMessage.requiresLogin && (
                <span className="ml-2">
                  <Link href="/login" className="underline font-bold text-[#141414] hover:text-[#bb1919]">
                    Sign In &rarr;
                  </Link>
                </span>
              )}
            </div>
          )}
        </section>
          </>
        )}
      </main>

      <Footer />
    </div>
  );
}

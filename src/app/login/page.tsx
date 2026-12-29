'use client';

import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { Eye, EyeOff } from 'lucide-react';
import { Spinner } from '@/components/Skeletons';
import BrandLogo from '@/components/BrandLogo';
import { loginApi } from '@/lib/api';
import { getRoleDashboardPath, saveAuthSession } from '@/lib/auth';

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  React.useEffect(() => {
    if (typeof window === 'undefined') return;
    const params = new URLSearchParams(window.location.search);
    const googleToken = params.get('google_token');
    const googleErr = params.get('error');
    if (googleErr) {
      setError('Google sign-in failed. Please try again.');
      window.history.replaceState({}, '', '/login');
      return;
    }
    if (!googleToken) return;
    setLoading(true);
    fetch(`${process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000/api'}/auth/me`, {
      headers: { Authorization: `Bearer ${googleToken}` },
    })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (data?.user) {
          saveAuthSession(googleToken, data.user);
          router.push('/');
        } else {
          setError('Failed to complete Google sign-in.');
        }
      })
      .catch(() => setError('Failed to complete Google sign-in.'))
      .finally(() => setLoading(false));
  }, [router]);

  const getRedirectDestination = (role?: string) => {
    if (typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search);
      const redirectParam = params.get('redirect');
      if (redirectParam && redirectParam.startsWith('/')) {
        return redirectParam;
      }
      const sessionRedirect = sessionStorage.getItem('redirectAfterLogin');
      if (sessionRedirect && sessionRedirect.startsWith('/')) {
        sessionStorage.removeItem('redirectAfterLogin');
        return sessionRedirect;
      }
    }
    return getRoleDashboardPath(role);
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);

    try {
      const data = await loginApi(email, password);
      if (data.success && data.user) {
        saveAuthSession(data.token, data.user);
        router.push(getRedirectDestination(data.user.role));
      } else {
        setError(data.error || data.message || 'Sign in failed');
      }
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Network error, please try again.'
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#f6f6f6] flex flex-col justify-center py-10 px-4">
      <div className="max-w-[460px] w-full mx-auto flex flex-col items-center">
        {/* Brand Logo */}
        <Link
          href="/"
          scroll={true}
          onClick={() => window.scrollTo({ top: 0, behavior: 'instant' })}
          className="flex items-center mb-4 cursor-pointer"
          aria-label="Washington States News Home"
        >
          <BrandLogo mainClassName="h-8 sm:h-9" />
        </Link>
        <div className="w-10 h-[3px] bg-[#bb1919] mb-4" />

        <h1 className="text-[28px] sm:text-[32px] font-serif font-bold text-[#141414] mb-1.5 text-center leading-tight">
          Sign in to your WSN Account
        </h1>
        <p className="text-sm text-neutral-600 mb-6 text-center">
          Don&apos;t have an account?{' '}
          <Link
            href="/register"
            className="text-[#bb1919] font-bold underline underline-offset-2 hover:text-[#991515]"
          >
            Register now
          </Link>
        </p>

        {/* White Card Container */}
        <div className="w-full bg-white rounded-xl shadow-sm border border-neutral-200 p-6 sm:p-8 flex flex-col">
          {error && (
            <div className="mb-4 p-3 bg-red-50 text-red-700 text-xs sm:text-sm rounded border border-red-200 font-medium">
              {error}
            </div>
          )}

          <form onSubmit={handleLogin} className="flex flex-col space-y-4">
            <div className="flex flex-col">
              <label className="text-xs font-bold uppercase tracking-wider text-neutral-700 mb-1.5">
                Email Address
              </label>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="name@example.com"
                className="w-full border border-neutral-300 rounded-md px-4 py-3 text-sm focus:outline-none focus:border-black focus:ring-1 focus:ring-black transition-all bg-white"
                required
              />
            </div>

            <div className="flex flex-col">
              <label className="text-xs font-bold uppercase tracking-wider text-neutral-700 mb-1.5">
                Password
              </label>
              <div className="relative">
                <input
                  type={showPassword ? 'text' : 'password'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter your password"
                  className="w-full border border-neutral-300 rounded-md px-4 py-3 pr-11 text-sm focus:outline-none focus:border-black focus:ring-1 focus:ring-black transition-all bg-white"
                  required
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-3.5 top-1/2 -translate-y-1/2 text-neutral-400 hover:text-black transition-colors cursor-pointer"
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full py-3 mt-2 text-white font-bold text-sm uppercase tracking-wider bg-black hover:bg-neutral-800 transition-colors rounded-md shadow-sm flex items-center justify-center gap-2 disabled:opacity-70 cursor-pointer"
            >
              {loading ? <Spinner /> : null}
              {loading ? 'Signing in...' : 'Sign In'}
            </button>
          </form>

          <div className="my-6 flex items-center gap-3">
            <div className="h-px flex-1 bg-neutral-200" />
            <span className="text-xs text-neutral-500 font-medium">Or continue with</span>
            <div className="h-px flex-1 bg-neutral-200" />
          </div>

          <button
            type="button"
            onClick={() => {
              window.location.href = `${process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000/api'}/auth/google`;
            }}
            className="w-full py-2.5 px-4 border border-neutral-300 rounded-md bg-white hover:bg-neutral-50 text-sm font-medium text-neutral-700 flex items-center justify-center gap-2.5 transition-colors cursor-pointer shadow-2xs"
          >
            <svg className="w-4 h-4" viewBox="0 0 24 24">
              <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" />
              <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" />
              <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" />
              <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" />
            </svg>
            <span>Sign in with Google</span>
          </button>

          <div className="mt-6 pt-5 border-t border-neutral-100 text-center">
            <Link
              href="/"
              className="text-xs font-bold text-neutral-600 hover:text-black transition-colors"
            >
              ← Return to WSN Home
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}

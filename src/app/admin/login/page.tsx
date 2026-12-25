'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { ArrowRight, Loader2, Lock } from 'lucide-react';

export default function AdminLoginPage() {
  const [email, setEmail] = useState('admin@aurelstudio.com');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'same-origin',
        cache: 'no-store',
        body: JSON.stringify({ email: email.trim(), password }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.error || `Sign-in failed (${res.status}).`);
        setLoading(false);
        return;
      }
      window.location.assign('/admin');
    } catch {
      setError('Network error. Please try again.');
      setLoading(false);
    }
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-charcoal px-6 text-ivory">
      <div className="grid w-full max-w-4xl grid-cols-1 overflow-hidden border border-ivory/15 bg-ivory text-charcoal md:grid-cols-2">
        <div className="relative hidden md:block">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/images/studio-photographer.jpg"
            alt="Kathaq"
            className="h-full w-full object-cover"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-charcoal/70 via-charcoal/15 to-transparent" />
          <div className="absolute bottom-8 left-8 right-8 text-ivory">
            <p className="font-serif text-3xl tracking-[0.22em]">KATHAQ</p>
            <p className="mt-2 text-xs leading-relaxed text-ivory/75">
              Private studio workspace for enquiries, client gallery delivery, editorial publishing, and quotations.
            </p>
          </div>
        </div>

        <div className="flex flex-col justify-center p-10 md:p-12">
          <div className="flex items-center gap-2 text-[10px] uppercase tracking-[0.22em] text-olive">
            <Lock className="h-3.5 w-3.5" /> Studio Access
          </div>
          <h1 className="mt-3 font-serif text-4xl font-light text-charcoal">Welcome back.</h1>
          <p className="mt-2 text-sm text-muted">Sign in to manage commissions, galleries, and content.</p>

          <form onSubmit={handleSubmit} className="mt-8 space-y-5">
            <div>
              <label htmlFor="email" className="block text-[10px] uppercase tracking-[0.2em] text-olive">
                Email
              </label>
              <input
                id="email"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="mt-1 w-full border-b border-stone bg-transparent py-2.5 text-sm focus:border-charcoal focus:outline-none"
              />
            </div>
            <div>
              <label htmlFor="password" className="block text-[10px] uppercase tracking-[0.2em] text-olive">
                Password
              </label>
              <input
                id="password"
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Enter password"
                className="mt-1 w-full border-b border-stone bg-transparent py-2.5 text-sm focus:border-charcoal focus:outline-none"
              />
            </div>

            {error && <p className="text-xs text-red-700">{error}</p>}

            <button
              type="submit"
              disabled={loading}
              className="inline-flex w-full items-center justify-center gap-2 bg-charcoal px-6 py-3.5 text-[11px] uppercase tracking-[0.22em] text-ivory transition-colors hover:bg-olive disabled:opacity-60"
            >
              {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <>Sign In <ArrowRight className="h-3.5 w-3.5" /></>}
            </button>
          </form>

          <div className="mt-8 border-t border-stone pt-5 text-xs text-muted">
            <p className="font-medium text-charcoal">Demo Admin Credentials:</p>
            <p className="mt-1 font-mono text-[11px]">admin@aurelstudio.com / aurel2026</p>
            <Link href="/" className="editorial-link mt-4 text-[10px] uppercase tracking-[0.2em] text-charcoal">
              Return to Public Site
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}

'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { Lock, ArrowRight, Loader2 } from 'lucide-react';

interface GalleryPasswordGateProps {
  slug: string;
  title: string;
  eventName: string | null;
  eventDate: string | null;
  location: string | null;
  coverUrl: string;
}

export function GalleryPasswordGate({
  slug,
  title,
  eventName,
  eventDate,
  location,
  coverUrl,
}: GalleryPasswordGateProps) {
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function handleUnlock(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const res = await fetch(`/api/galleries/public/${encodeURIComponent(slug)}/unlock`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ password }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Incorrect password.');
        setLoading(false);
        return;
      }
      window.location.reload();
    } catch {
      setError('Connection error. Please try again.');
      setLoading(false);
    }
  }

  return (
    <div className="relative flex min-h-screen items-center justify-center overflow-hidden bg-charcoal text-ivory">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={coverUrl}
        alt={title}
        className="absolute inset-0 h-full w-full scale-105 object-cover opacity-35 blur-sm"
      />
      <div className="absolute inset-0 bg-charcoal/55" />

      <div className="relative z-10 w-full max-w-md border border-ivory/20 bg-charcoal/85 p-10 text-center backdrop-blur-md md:p-12">
        <Link href="/" className="font-serif text-xl tracking-[0.26em] text-ivory/80">
          KATHAQ
        </Link>

        <div className="mx-auto mt-8 flex h-11 w-11 items-center justify-center border border-ivory/25">
          <Lock className="h-4 w-4 stroke-[1.5] text-ivory/80" />
        </div>

        <p className="mt-6 text-[10px] uppercase tracking-[0.26em] text-ivory/60">
          Private Client Gallery
        </p>
        <h1 className="mt-2 font-serif text-4xl font-light text-ivory">{title}</h1>
        <p className="mt-2 text-xs text-ivory/65">
          {[eventName, location, eventDate].filter(Boolean).join(' · ')}
        </p>

        <form onSubmit={handleUnlock} className="mt-8 space-y-4">
          <input
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="Enter gallery password"
            required
            aria-label="Gallery password"
            className="w-full border border-ivory/25 bg-transparent px-4 py-3 text-center text-sm tracking-widest text-ivory placeholder:text-ivory/40 focus:border-ivory focus:outline-none"
          />
          {error && <p className="text-xs text-red-300">{error}</p>}
          <button
            type="submit"
            disabled={loading}
            className="inline-flex w-full items-center justify-center gap-2 bg-ivory px-6 py-3.5 text-[11px] uppercase tracking-[0.22em] text-charcoal transition-colors hover:bg-stone disabled:opacity-60"
          >
            {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <>Enter Gallery <ArrowRight className="h-3.5 w-3.5" /></>}
          </button>
        </form>

        {slug === 'elena-and-matteo-2026' && (
          <p className="mt-6 text-[10px] uppercase tracking-[0.18em] text-ivory/45">
            Demo access password: <span className="text-ivory/80">aurel</span>
          </p>
        )}
      </div>
    </div>
  );
}

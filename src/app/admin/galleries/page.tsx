'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { Lock, Plus, ExternalLink, Heart, Check, Archive, X } from 'lucide-react';
import type { ClientGalleryRecord } from '@/lib/types';
import { formatDateShort } from '@/lib/utils';

export default function AdminGalleriesPage() {
  const [galleries, setGalleries] = useState<ClientGalleryRecord[]>([]);
  const [createOpen, setCreateOpen] = useState(false);
  const [form, setForm] = useState({
    title: '',
    couple_or_client: '',
    event_name: '',
    event_date: '',
    location: '',
    password: '',
    expires_at: '',
    watermark_enabled: false,
    allow_downloads: true,
  });

  async function load() {
    const res = await fetch('/api/galleries');
    if (res.ok) {
      const data = await res.json();
      setGalleries(data.galleries || []);
    }
  }

  useEffect(() => {
    load();
  }, []);

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch('/api/galleries', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(form),
    });
    if (res.ok) {
      setCreateOpen(false);
      setForm({
        title: '', couple_or_client: '', event_name: '', event_date: '',
        location: '', password: '', expires_at: '', watermark_enabled: false, allow_downloads: true,
      });
      load();
    }
  }

  async function toggleArchive(g: ClientGalleryRecord) {
    const nextStatus = g.status === 'archived' ? 'active' : 'archived';
    await fetch(`/api/galleries/${g.id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status: nextStatus }),
    });
    load();
  }

  return (
    <div className="mx-auto max-w-6xl space-y-8">
      <div className="flex flex-col justify-between gap-4 border-b border-stone pb-6 sm:flex-row sm:items-end">
        <div>
          <p className="text-[10px] uppercase tracking-[0.22em] text-olive">Private Delivery</p>
          <h1 className="mt-2 font-serif text-4xl font-light md:text-5xl">Client Galleries</h1>
        </div>
        <button
          type="button"
          onClick={() => setCreateOpen(true)}
          className="inline-flex items-center gap-2 bg-charcoal px-5 py-3 text-[10px] uppercase tracking-[0.2em] text-ivory hover:bg-olive"
        >
          <Plus className="h-3.5 w-3.5" /> New Gallery
        </button>
      </div>

      <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
        {galleries.map((g) => (
          <div key={g.id} className="flex flex-col border border-stone bg-surface">
            <Link href={`/admin/galleries/${g.id}`} className="relative block aspect-[16/10] overflow-hidden bg-stone/30">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={g.cover_fallback_url || '/images/hero-1.jpg'}
                alt={g.title}
                className="h-full w-full object-cover transition-transform duration-700 hover:scale-[1.03]"
              />
              <div className="absolute left-3 top-3 flex gap-1.5">
                <span className="bg-charcoal/80 px-2.5 py-1 text-[10px] uppercase tracking-wider text-ivory">
                  {g.status}
                </span>
                {g.has_password && (
                  <span className="flex items-center gap-1 bg-ivory/90 px-2 py-1 text-[10px] text-charcoal">
                    <Lock className="h-3 w-3" /> Protected
                  </span>
                )}
              </div>
            </Link>

            <div className="flex flex-1 flex-col p-5">
              <h2 className="font-serif text-2xl font-light text-charcoal">{g.title}</h2>
              <p className="mt-1 text-xs text-muted">
                {g.location || 'Studio'} · {formatDateShort(g.event_date)}
              </p>

              <div className="mt-4 flex flex-wrap gap-4 border-y border-stone/70 py-3 text-[11px] text-muted">
                <span>{g.photo_count ?? 0} photos</span>
                <span className="inline-flex items-center gap-1"><Heart className="h-3 w-3 text-olive" /> {g.favourite_count ?? 0}</span>
                <span className="inline-flex items-center gap-1"><Check className="h-3 w-3 text-olive" /> {g.selection_count ?? 0}</span>
                <span>{g.view_count} views</span>
              </div>

              {g.selection_submitted && (
                <p className="mt-3 text-[10px] uppercase tracking-[0.16em] text-olive">
                  ✓ Client Selection Submitted
                </p>
              )}

              <div className="mt-auto flex items-center justify-between pt-5 text-[10px] uppercase tracking-[0.18em]">
                <Link href={`/admin/galleries/${g.id}`} className="text-charcoal underline underline-offset-4 hover:text-olive">
                  Manage Gallery
                </Link>
                <div className="flex items-center gap-3">
                  <Link href={`/gallery/${g.slug}`} target="_blank" className="text-muted hover:text-charcoal" title="Open client view">
                    <ExternalLink className="h-4 w-4" />
                  </Link>
                  <button
                    type="button"
                    onClick={() => toggleArchive(g)}
                    className="text-muted hover:text-charcoal"
                    title={g.status === 'archived' ? 'Restore gallery' : 'Archive gallery'}
                  >
                    <Archive className="h-4 w-4" />
                  </button>
                </div>
              </div>
            </div>
          </div>
        ))}
      </div>

      {createOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-charcoal/60 p-4 backdrop-blur-sm">
          <form onSubmit={handleCreate} className="w-full max-w-lg space-y-4 border border-stone bg-ivory p-8">
            <div className="flex items-center justify-between">
              <h2 className="font-serif text-3xl font-light">Create Client Gallery</h2>
              <button type="button" onClick={() => setCreateOpen(false)}><X className="h-4 w-4" /></button>
            </div>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <input required placeholder="Gallery Title *" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} className="border border-stone bg-surface px-3 py-2 text-xs" />
              <input required placeholder="Couple / Client Name *" value={form.couple_or_client} onChange={(e) => setForm({ ...form, couple_or_client: e.target.value })} className="border border-stone bg-surface px-3 py-2 text-xs" />
              <input placeholder="Event Name" value={form.event_name} onChange={(e) => setForm({ ...form, event_name: e.target.value })} className="border border-stone bg-surface px-3 py-2 text-xs" />
              <input placeholder="Location" value={form.location} onChange={(e) => setForm({ ...form, location: e.target.value })} className="border border-stone bg-surface px-3 py-2 text-xs" />
              <input type="date" value={form.event_date} onChange={(e) => setForm({ ...form, event_date: e.target.value })} className="border border-stone bg-surface px-3 py-2 text-xs" />
              <input type="password" placeholder="Optional Password" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} className="border border-stone bg-surface px-3 py-2 text-xs" />
              <input type="date" title="Expiration Date" value={form.expires_at} onChange={(e) => setForm({ ...form, expires_at: e.target.value })} className="border border-stone bg-surface px-3 py-2 text-xs" />
            </div>
            <div className="flex flex-wrap gap-5 text-xs">
              <label className="flex items-center gap-2">
                <input type="checkbox" checked={form.allow_downloads} onChange={(e) => setForm({ ...form, allow_downloads: e.target.checked })} /> Allow downloads
              </label>
              <label className="flex items-center gap-2">
                <input type="checkbox" checked={form.watermark_enabled} onChange={(e) => setForm({ ...form, watermark_enabled: e.target.checked })} /> Enable preview watermark
              </label>
            </div>
            <div className="flex justify-end gap-3 pt-4">
              <button type="button" onClick={() => setCreateOpen(false)} className="border border-stone px-4 py-2 text-[10px] uppercase tracking-widest">Cancel</button>
              <button type="submit" className="bg-charcoal px-6 py-2 text-[10px] uppercase tracking-widest text-ivory hover:bg-olive">Create Gallery</button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}

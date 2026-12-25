'use client';

import React, { useState } from 'react';
import { Plus, Save, Trash2, Edit3, X } from 'lucide-react';
import { MediaField } from '../MediaField';
import type { FilmRecord } from '@/lib/types';

interface FilmEditorPanelProps {
  films: FilmRecord[];
  onReload: () => void;
  onFlash: (msg: string) => void;
}

const EMPTY_FILM: Partial<FilmRecord> = {
  title: '',
  subtitle: '',
  category: 'Wedding Film',
  location: '',
  event_date: '',
  duration: '04:00',
  provider: 'youtube',
  video_url: 'https://www.youtube.com/watch?v=',
  thumbnail_url: '/images/film-still.jpg',
  description: '',
  is_featured: false,
  status: 'published',
  sort_order: 10,
};

export function FilmEditorPanel({ films, onReload, onFlash }: FilmEditorPanelProps) {
  const [editing, setEditing] = useState<Partial<FilmRecord> | null>(null);
  const [saving, setSaving] = useState(false);

  async function saveFilm(e: React.FormEvent) {
    e.preventDefault();
    if (!editing) return;
    setSaving(true);
    const method = editing.id ? 'PATCH' : 'POST';
    const res = await fetch('/api/admin/content', {
      method,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ type: 'film', ...editing }),
    });
    setSaving(false);
    if (res.ok) {
      setEditing(null);
      onReload();
      onFlash(editing.id ? 'Film updated.' : 'Film added.');
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex justify-end">
        <button
          type="button"
          onClick={() => setEditing({ ...EMPTY_FILM })}
          className="inline-flex items-center gap-2 bg-charcoal px-5 py-2.5 text-[10px] uppercase tracking-widest text-ivory hover:bg-olive"
        >
          <Plus className="h-3.5 w-3.5" /> Add New Film
        </button>
      </div>

      {editing && (
        <form onSubmit={saveFilm} className="space-y-4 border border-charcoal bg-surface p-6">
          <div className="flex items-center justify-between border-b border-stone pb-3">
            <h3 className="font-serif text-2xl font-light">{editing.id ? 'Edit Film' : 'New Film'}</h3>
            <button type="button" onClick={() => setEditing(null)}><X className="h-4 w-4" /></button>
          </div>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <input required placeholder="Title *" value={editing.title || ''} onChange={(e) => setEditing({ ...editing, title: e.target.value })} className="border border-stone bg-ivory px-3 py-2 text-xs" />
            <input placeholder="Subtitle" value={editing.subtitle || ''} onChange={(e) => setEditing({ ...editing, subtitle: e.target.value })} className="border border-stone bg-ivory px-3 py-2 text-xs" />
            <input placeholder="Category" value={editing.category || ''} onChange={(e) => setEditing({ ...editing, category: e.target.value })} className="border border-stone bg-ivory px-3 py-2 text-xs" />
            <input placeholder="Location" value={editing.location || ''} onChange={(e) => setEditing({ ...editing, location: e.target.value })} className="border border-stone bg-ivory px-3 py-2 text-xs" />
            <input placeholder="Date (e.g. Oct 2026)" value={editing.event_date || ''} onChange={(e) => setEditing({ ...editing, event_date: e.target.value })} className="border border-stone bg-ivory px-3 py-2 text-xs" />
            <input placeholder="Duration (e.g. 08:42)" value={editing.duration || ''} onChange={(e) => setEditing({ ...editing, duration: e.target.value })} className="border border-stone bg-ivory px-3 py-2 text-xs" />
            <select value={editing.provider || 'youtube'} onChange={(e) => setEditing({ ...editing, provider: e.target.value as 'youtube' | 'vimeo' })} className="border border-stone bg-ivory px-3 py-2 text-xs">
              <option value="youtube">YouTube</option>
              <option value="vimeo">Vimeo</option>
            </select>
            <input required placeholder="YouTube or Vimeo URL *" value={editing.video_url || ''} onChange={(e) => setEditing({ ...editing, video_url: e.target.value })} className="border border-stone bg-ivory px-3 py-2 text-xs" />
          </div>
          <MediaField
            label="Thumbnail Image"
            value={editing.thumbnail_url || ''}
            onChange={(url) => setEditing({ ...editing, thumbnail_url: url })}
          />
          <textarea rows={3} placeholder="Description" value={editing.description || ''} onChange={(e) => setEditing({ ...editing, description: e.target.value })} className="w-full border border-stone bg-ivory p-3 text-xs" />
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-5 text-xs">
              <label className="flex items-center gap-2">
                <input type="checkbox" checked={Boolean(editing.is_featured)} onChange={(e) => setEditing({ ...editing, is_featured: e.target.checked })} /> Featured on Homepage
              </label>
              <select value={editing.status || 'published'} onChange={(e) => setEditing({ ...editing, status: e.target.value as 'draft' | 'published' })} className="border border-stone bg-ivory px-2.5 py-1 text-xs">
                <option value="published">Published</option>
                <option value="draft">Draft</option>
              </select>
            </div>
            <button type="submit" disabled={saving} className="inline-flex items-center gap-2 bg-charcoal px-6 py-2 text-[10px] uppercase tracking-widest text-ivory hover:bg-olive">
              <Save className="h-3.5 w-3.5" /> {saving ? 'Saving...' : 'Save Film'}
            </button>
          </div>
        </form>
      )}

      <div className="grid grid-cols-1 gap-5 md:grid-cols-3">
        {films.map((f) => (
          <div key={f.id} className="border border-stone bg-surface">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={f.thumbnail_url} alt={f.title} className="aspect-video w-full object-cover" />
            <div className="p-4">
              <div className="flex items-baseline justify-between gap-2">
                <p className="font-serif text-xl">{f.title}</p>
                {f.is_featured && <span className="bg-olive px-2 py-0.5 text-[9px] uppercase text-ivory">Featured</span>}
              </div>
              <p className="text-[11px] text-muted">{f.provider} · {f.duration} · {f.status}</p>
              <div className="mt-4 flex items-center justify-between border-t border-stone/60 pt-3 text-[10px] uppercase tracking-wider">
                <button type="button" onClick={() => setEditing(f)} className="inline-flex items-center gap-1 hover:text-olive">
                  <Edit3 className="h-3.5 w-3.5" /> Edit
                </button>
                <button
                  type="button"
                  onClick={async () => {
                    await fetch(`/api/admin/content?type=film&id=${f.id}`, { method: 'DELETE' });
                    onReload();
                    onFlash('Film removed.');
                  }}
                  className="text-red-700"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

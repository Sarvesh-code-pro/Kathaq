'use client';

import React, { useState } from 'react';
import { Edit3, Plus, Save, Trash2, X } from 'lucide-react';
import { MediaField } from '../MediaField';
import type { TestimonialRecord } from '@/lib/types';

interface TestimonialEditorPanelProps {
  testimonials: TestimonialRecord[];
  onReload: () => void;
  onFlash: (msg: string) => void;
}

const EMPTY_TEST: Partial<TestimonialRecord> = {
  client_name: '',
  event_label: '',
  location: '',
  quote: '',
  photo_url: '/images/story-arch.jpg',
  is_demo: false,
  status: 'published',
  sort_order: 10,
};

export function TestimonialEditorPanel({ testimonials, onReload, onFlash }: TestimonialEditorPanelProps) {
  const [editing, setEditing] = useState<Partial<TestimonialRecord> | null>(null);

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    if (!editing) return;
    const method = editing.id ? 'PATCH' : 'POST';
    const res = await fetch('/api/admin/content', {
      method,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ type: 'testimonial', ...editing }),
    });
    if (res.ok) {
      setEditing(null);
      onReload();
      onFlash(editing.id ? 'Testimonial updated.' : 'Testimonial added.');
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex justify-end">
        <button
          type="button"
          onClick={() => setEditing({ ...EMPTY_TEST })}
          className="inline-flex items-center gap-2 bg-charcoal px-5 py-2.5 text-[10px] uppercase tracking-widest text-ivory hover:bg-olive"
        >
          <Plus className="h-3.5 w-3.5" /> Add Testimonial
        </button>
      </div>

      {editing && (
        <form onSubmit={handleSave} className="space-y-4 border border-charcoal bg-surface p-6">
          <div className="flex items-center justify-between border-b border-stone pb-3">
            <h3 className="font-serif text-2xl font-light">{editing.id ? 'Edit Testimonial' : 'New Testimonial'}</h3>
            <button type="button" onClick={() => setEditing(null)}><X className="h-4 w-4" /></button>
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <input required placeholder="Client Name *" value={editing.client_name || ''} onChange={(e) => setEditing({ ...editing, client_name: e.target.value })} className="border border-stone bg-ivory px-3 py-2 text-xs" />
            <input placeholder="Event Type" value={editing.event_label || ''} onChange={(e) => setEditing({ ...editing, event_label: e.target.value })} className="border border-stone bg-ivory px-3 py-2 text-xs" />
            <input placeholder="Location" value={editing.location || ''} onChange={(e) => setEditing({ ...editing, location: e.target.value })} className="border border-stone bg-ivory px-3 py-2 text-xs" />
          </div>
          <textarea required rows={3} placeholder="Client quote..." value={editing.quote || ''} onChange={(e) => setEditing({ ...editing, quote: e.target.value })} className="w-full border border-stone bg-ivory p-3 text-xs" />
          <MediaField compact label="Optional Photo" value={editing.photo_url || ''} onChange={(url) => setEditing({ ...editing, photo_url: url })} />
          <div className="flex flex-wrap items-center justify-between gap-4 text-xs">
            <div className="flex items-center gap-5">
              <label className="flex items-center gap-2">
                <input type="checkbox" checked={Boolean(editing.is_demo)} onChange={(e) => setEditing({ ...editing, is_demo: e.target.checked })} /> Mark as Demo
              </label>
              <select value={editing.status || 'published'} onChange={(e) => setEditing({ ...editing, status: e.target.value as 'draft' | 'published' })} className="border border-stone bg-ivory px-2.5 py-1">
                <option value="published">Published</option>
                <option value="draft">Draft</option>
              </select>
            </div>
            <button type="submit" className="inline-flex items-center gap-2 bg-charcoal px-6 py-2 text-[10px] uppercase tracking-widest text-ivory hover:bg-olive">
              <Save className="h-3.5 w-3.5" /> Save Testimonial
            </button>
          </div>
        </form>
      )}

      <div className="space-y-4">
        {testimonials.map((t) => (
          <div key={t.id} className="flex flex-wrap items-start justify-between gap-4 border border-stone bg-surface p-5">
            <div className="flex gap-4">
              {t.photo_url && (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={t.photo_url} alt={t.client_name} className="h-14 w-14 shrink-0 object-cover" />
              )}
              <div>
                <p className="font-serif text-xl italic">“{t.quote}”</p>
                <p className="mt-1.5 text-xs text-muted">
                  {t.client_name} · {t.event_label} · {t.location} {t.is_demo ? '(Demo)' : ''}
                </p>
              </div>
            </div>
            <div className="flex items-center gap-3 text-[10px] uppercase tracking-wider">
              <button type="button" onClick={() => setEditing(t)} className="inline-flex items-center gap-1 border border-stone px-3 py-1.5 hover:border-charcoal">
                <Edit3 className="h-3 w-3" /> Edit
              </button>
              <button
                type="button"
                onClick={async () => {
                  await fetch(`/api/admin/content?type=testimonial&id=${t.id}`, { method: 'DELETE' });
                  onReload();
                  onFlash('Testimonial removed.');
                }}
                className="text-red-700"
              >
                <Trash2 className="h-4 w-4" />
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

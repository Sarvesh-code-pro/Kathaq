'use client';

import React, { useState } from 'react';
import { Edit3, Plus, Save, Trash2, X } from 'lucide-react';
import { MediaField } from '../MediaField';
import type { ServiceRecord } from '@/lib/types';

interface ServiceEditorPanelProps {
  services: ServiceRecord[];
  onReload: () => void;
  onFlash: (msg: string) => void;
}

const EMPTY_SERVICE: Partial<ServiceRecord> = {
  title: '',
  tagline: '',
  description: '',
  cover_image: '/images/hero-1.jpg',
  starting_price: 2000,
  inclusions: [''],
  faqs: [],
  sort_order: 10,
  status: 'published',
};

export function ServiceEditorPanel({ services, onReload, onFlash }: ServiceEditorPanelProps) {
  const [editing, setEditing] = useState<Partial<ServiceRecord> | null>(null);
  const [saving, setSaving] = useState(false);

  async function saveService(e: React.FormEvent) {
    e.preventDefault();
    if (!editing) return;
    setSaving(true);
    const method = editing.id ? 'PATCH' : 'POST';
    const res = await fetch('/api/admin/content', {
      method,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        type: 'service',
        ...editing,
        inclusions: (editing.inclusions || []).map((i) => i.trim()).filter(Boolean),
        faqs: (editing.faqs || []).filter((f) => f.question.trim() && f.answer.trim()),
      }),
    });
    setSaving(false);
    if (res.ok) {
      setEditing(null);
      onReload();
      onFlash(editing.id ? 'Service updated.' : 'Service created.');
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex justify-end">
        <button
          type="button"
          onClick={() => setEditing({ ...EMPTY_SERVICE })}
          className="inline-flex items-center gap-2 bg-charcoal px-5 py-2.5 text-[10px] uppercase tracking-widest text-ivory hover:bg-olive"
        >
          <Plus className="h-3.5 w-3.5" /> Add Service
        </button>
      </div>

      {editing && (
        <form onSubmit={saveService} className="space-y-5 border border-charcoal bg-surface p-6">
          <div className="flex items-center justify-between border-b border-stone pb-3">
            <h3 className="font-serif text-2xl font-light">{editing.id ? 'Edit Service' : 'New Service'}</h3>
            <button type="button" onClick={() => setEditing(null)}><X className="h-4 w-4" /></button>
          </div>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <input required placeholder="Service Title *" value={editing.title || ''} onChange={(e) => setEditing({ ...editing, title: e.target.value })} className="border border-stone bg-ivory px-3 py-2 text-xs" />
            <input placeholder="Short Tagline" value={editing.tagline || ''} onChange={(e) => setEditing({ ...editing, tagline: e.target.value })} className="border border-stone bg-ivory px-3 py-2 text-xs" />
            <input type="number" placeholder="Starting Price ($)" value={editing.starting_price ?? ''} onChange={(e) => setEditing({ ...editing, starting_price: Number(e.target.value) || null })} className="border border-stone bg-ivory px-3 py-2 text-xs" />
          </div>
          <MediaField
            label="Cover Photograph"
            value={editing.cover_image || ''}
            onChange={(url) => setEditing({ ...editing, cover_image: url })}
          />
          <textarea rows={3} placeholder="Full description" value={editing.description || ''} onChange={(e) => setEditing({ ...editing, description: e.target.value })} className="w-full border border-stone bg-ivory p-3 text-xs" />

          {/* Inclusions */}
          <div>
            <div className="mb-2 flex items-center justify-between">
              <p className="text-[10px] uppercase tracking-[0.18em] text-olive">What&apos;s Included</p>
              <button type="button" onClick={() => setEditing({ ...editing, inclusions: [...(editing.inclusions || []), ''] })} className="text-[10px] underline">
                + Add item
              </button>
            </div>
            <div className="space-y-2">
              {(editing.inclusions || []).map((inc, idx) => (
                <div key={idx} className="flex gap-2">
                  <input
                    value={inc}
                    onChange={(e) => {
                      const copy = [...(editing.inclusions || [])];
                      copy[idx] = e.target.value;
                      setEditing({ ...editing, inclusions: copy });
                    }}
                    className="flex-1 border border-stone bg-ivory px-3 py-1.5 text-xs"
                  />
                  <button
                    type="button"
                    onClick={() => setEditing({ ...editing, inclusions: (editing.inclusions || []).filter((_, i) => i !== idx) })}
                    className="text-red-700"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              ))}
            </div>
          </div>

          {/* FAQs */}
          <div>
            <div className="mb-2 flex items-center justify-between">
              <p className="text-[10px] uppercase tracking-[0.18em] text-olive">FAQs</p>
              <button type="button" onClick={() => setEditing({ ...editing, faqs: [...(editing.faqs || []), { question: '', answer: '' }] })} className="text-[10px] underline">
                + Add FAQ
              </button>
            </div>
            <div className="space-y-3">
              {(editing.faqs || []).map((faq, idx) => (
                <div key={idx} className="space-y-2 border border-stone bg-ivory/60 p-3">
                  <div className="flex gap-2">
                    <input
                      placeholder="Question"
                      value={faq.question}
                      onChange={(e) => {
                        const copy = [...(editing.faqs || [])];
                        copy[idx].question = e.target.value;
                        setEditing({ ...editing, faqs: copy });
                      }}
                      className="flex-1 border border-stone bg-surface px-2.5 py-1.5 text-xs"
                    />
                    <button type="button" onClick={() => setEditing({ ...editing, faqs: (editing.faqs || []).filter((_, i) => i !== idx) })} className="text-red-700">
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                  <textarea
                    rows={2}
                    placeholder="Answer"
                    value={faq.answer}
                    onChange={(e) => {
                      const copy = [...(editing.faqs || [])];
                      copy[idx].answer = e.target.value;
                      setEditing({ ...editing, faqs: copy });
                    }}
                    className="w-full border border-stone bg-surface p-2 text-xs"
                  />
                </div>
              ))}
            </div>
          </div>

          <div className="flex items-center justify-between">
            <select value={editing.status || 'published'} onChange={(e) => setEditing({ ...editing, status: e.target.value as 'draft' | 'published' })} className="border border-stone bg-ivory px-3 py-1.5 text-xs">
              <option value="published">Published</option>
              <option value="draft">Draft</option>
            </select>
            <button type="submit" disabled={saving} className="inline-flex items-center gap-2 bg-charcoal px-6 py-2 text-[10px] uppercase tracking-widest text-ivory hover:bg-olive">
              <Save className="h-3.5 w-3.5" /> {saving ? 'Saving...' : 'Save Service'}
            </button>
          </div>
        </form>
      )}

      <div className="divide-y divide-stone border border-stone bg-surface">
        {services.map((s) => (
          <div key={s.id} className="flex flex-wrap items-center justify-between gap-4 p-4">
            <div className="flex items-center gap-4">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={s.cover_image || '/images/hero-1.jpg'} alt={s.title} className="h-14 w-20 object-cover" />
              <div>
                <p className="font-serif text-xl">{s.title}</p>
                <p className="text-[11px] text-muted">From ${s.starting_price?.toLocaleString() || 'Custom'} · {s.inclusions.length} inclusions · {s.faqs.length} FAQs</p>
              </div>
            </div>
            <div className="flex items-center gap-3 text-[10px] uppercase tracking-wider">
              <button type="button" onClick={() => setEditing(s)} className="inline-flex items-center gap-1 border border-stone px-3 py-1.5 hover:border-charcoal">
                <Edit3 className="h-3 w-3" /> Edit
              </button>
              <button
                type="button"
                onClick={async () => {
                  await fetch(`/api/admin/content?type=service&id=${s.id}`, { method: 'DELETE' });
                  onReload();
                  onFlash('Service deleted.');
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

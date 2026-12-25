'use client';

import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { Search, X, ArrowRight } from 'lucide-react';
import type { EnquiryRecord, EnquiryStatus } from '@/lib/types';
import { formatDateShort } from '@/lib/utils';

const PIPELINE: { key: EnquiryStatus; label: string }[] = [
  { key: 'new', label: 'New Enquiry' },
  { key: 'contacted', label: 'Contacted' },
  { key: 'quotation_sent', label: 'Quotation Sent' },
  { key: 'confirmed', label: 'Confirmed' },
  { key: 'in_progress', label: 'In Progress' },
  { key: 'delivered', label: 'Delivered' },
];

export default function AdminCrmPage() {
  const [enquiries, setEnquiries] = useState<EnquiryRecord[]>([]);
  const [search, setSearch] = useState('');
  const [selected, setSelected] = useState<EnquiryRecord | null>(null);
  const [notesDraft, setNotesDraft] = useState('');
  const [followUpDraft, setFollowUpDraft] = useState('');
  const [saving, setSaving] = useState(false);

  async function load() {
    const res = await fetch('/api/enquiries');
    if (res.ok) {
      const data = await res.json();
      setEnquiries(data.enquiries || []);
    }
  }

  useEffect(() => {
    load();
  }, []);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return enquiries;
    return enquiries.filter((e) =>
      `${e.name} ${e.email} ${e.event_type} ${e.location ?? ''}`.toLowerCase().includes(q)
    );
  }, [enquiries, search]);

  async function updateStatus(id: number, status: EnquiryStatus) {
    setEnquiries((prev) => prev.map((e) => (e.id === id ? { ...e, status } : e)));
    if (selected?.id === id) setSelected((s) => (s ? { ...s, status } : s));
    await fetch(`/api/enquiries/${id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status }),
    });
  }

  async function saveDetails() {
    if (!selected) return;
    setSaving(true);
    await fetch(`/api/enquiries/${selected.id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        internal_notes: notesDraft,
        follow_up_date: followUpDraft || null,
      }),
    });
    setEnquiries((prev) =>
      prev.map((e) =>
        e.id === selected.id
          ? { ...e, internal_notes: notesDraft, follow_up_date: followUpDraft || null }
          : e
      )
    );
    setSaving(false);
    setSelected(null);
  }

  return (
    <div className="space-y-8">
      <div className="flex flex-col justify-between gap-4 border-b border-stone pb-6 sm:flex-row sm:items-end">
        <div>
          <p className="text-[10px] uppercase tracking-[0.22em] text-olive">Client Pipeline</p>
          <h1 className="mt-2 font-serif text-4xl font-light md:text-5xl">Enquiries & CRM</h1>
        </div>
        <div className="relative w-full sm:w-72">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search clients, locations..."
            className="w-full border border-stone bg-surface py-2.5 pl-9 pr-3 text-xs focus:border-charcoal focus:outline-none"
          />
        </div>
      </div>

      {/* Horizontal Kanban Pipeline */}
      <div className="overflow-x-auto pb-4">
        <div className="grid min-w-[1140px] grid-cols-6 gap-4">
          {PIPELINE.map((col) => {
            const cards = filtered.filter((e) => e.status === col.key);
            return (
              <div key={col.key} className="flex flex-col border border-stone/80 bg-surface/60 p-3">
                <div className="mb-3 flex items-center justify-between border-b border-stone pb-2">
                  <h2 className="font-sans text-[11px] font-medium uppercase tracking-[0.14em] text-charcoal">
                    {col.label}
                  </h2>
                  <span className="bg-ivory px-2 py-0.5 text-[10px] text-olive">{cards.length}</span>
                </div>

                <div className="space-y-3">
                  {cards.map((card) => (
                    <div
                      key={card.id}
                      className="border border-stone bg-surface p-3.5 transition-colors hover:border-charcoal"
                    >
                      <button
                        type="button"
                        onClick={() => {
                          setSelected(card);
                          setNotesDraft(card.internal_notes || '');
                          setFollowUpDraft(card.follow_up_date || '');
                        }}
                        className="w-full text-left"
                      >
                        <p className="font-serif text-lg leading-tight text-charcoal">{card.name}</p>
                        <p className="mt-1 text-[11px] text-muted">{card.event_type}</p>
                        {card.location && <p className="text-[11px] text-muted">{card.location}</p>}
                        {card.event_date && (
                          <p className="mt-2 text-[10px] uppercase tracking-[0.14em] text-olive">
                            {formatDateShort(card.event_date)}
                          </p>
                        )}
                      </button>

                      <select
                        value={card.status}
                        aria-label={`Move ${card.name} status`}
                        onChange={(e) => updateStatus(card.id, e.target.value as EnquiryStatus)}
                        className="mt-3 w-full border border-stone bg-ivory px-2 py-1 text-[10px] uppercase tracking-wider text-charcoal focus:outline-none"
                      >
                        {PIPELINE.map((opt) => (
                          <option key={opt.key} value={opt.key}>{opt.label}</option>
                        ))}
                      </select>
                    </div>
                  ))}
                  {cards.length === 0 && (
                    <p className="py-6 text-center text-[11px] italic text-muted">Empty</p>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Client Detail Slide-over */}
      {selected && (
        <div
          className="fixed inset-0 z-50 flex justify-end bg-charcoal/50 backdrop-blur-[2px]"
          onClick={() => setSelected(null)}
        >
          <div
            className="flex h-full w-full max-w-md flex-col overflow-y-auto bg-ivory p-8 text-charcoal shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between">
              <div>
                <p className="text-[10px] uppercase tracking-[0.22em] text-olive">Client Enquiry</p>
                <h2 className="mt-2 font-serif text-3xl font-light">{selected.name}</h2>
              </div>
              <button type="button" onClick={() => setSelected(null)} aria-label="Close">
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-6 space-y-3 border-y border-stone py-5 text-xs">
              <p><strong className="text-muted">Email:</strong> {selected.email}</p>
              <p><strong className="text-muted">Phone:</strong> {selected.phone || '—'}</p>
              <p><strong className="text-muted">Event:</strong> {selected.event_type}</p>
              <p><strong className="text-muted">Date:</strong> {formatDateShort(selected.event_date)}</p>
              <p><strong className="text-muted">Location:</strong> {selected.location || '—'}</p>
              <p><strong className="text-muted">Budget:</strong> {selected.estimated_budget || '—'}</p>
              <p><strong className="text-muted">Services:</strong> {selected.required_services.join(', ') || '—'}</p>
              {selected.message && (
                <p className="pt-2 leading-relaxed text-charcoal/85">“{selected.message}”</p>
              )}
            </div>

            <div className="mt-6 space-y-4">
              <div>
                <label className="block text-[10px] uppercase tracking-[0.2em] text-olive">Follow-up Date</label>
                <input
                  type="date"
                  value={followUpDraft}
                  onChange={(e) => setFollowUpDraft(e.target.value)}
                  className="mt-1 w-full border border-stone bg-surface px-3 py-2 text-xs"
                />
              </div>
              <div>
                <label className="block text-[10px] uppercase tracking-[0.2em] text-olive">Internal Notes</label>
                <textarea
                  rows={5}
                  value={notesDraft}
                  onChange={(e) => setNotesDraft(e.target.value)}
                  className="mt-1 w-full border border-stone bg-surface p-3 text-xs leading-relaxed"
                />
              </div>

              <div className="flex flex-wrap gap-3 pt-2">
                <button
                  type="button"
                  disabled={saving}
                  onClick={saveDetails}
                  className="bg-charcoal px-6 py-2.5 text-[10px] uppercase tracking-[0.2em] text-ivory hover:bg-olive disabled:opacity-50"
                >
                  {saving ? 'Saving...' : 'Save Notes'}
                </button>
                <Link
                  href={`/admin/quotations?client=${encodeURIComponent(selected.name)}&email=${encodeURIComponent(selected.email)}&event=${encodeURIComponent(selected.event_type)}`}
                  className="inline-flex items-center gap-1.5 border border-charcoal px-5 py-2.5 text-[10px] uppercase tracking-[0.2em] hover:bg-charcoal hover:text-ivory"
                >
                  Create Quote <ArrowRight className="h-3 w-3" />
                </Link>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

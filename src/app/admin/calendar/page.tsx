'use client';

import React, { useEffect, useState } from 'react';
import { addMonths, endOfMonth, format, startOfMonth, startOfWeek, endOfWeek, addDays, isSameMonth } from 'date-fns';
import { ChevronLeft, ChevronRight, Plus, X, Trash2 } from 'lucide-react';
import type { BookingCategory, BookingRecord } from '@/lib/types';

const CATEGORY_COLORS: Record<BookingCategory, string> = {
  event: 'bg-charcoal text-ivory',
  follow_up: 'bg-olive text-ivory',
  editing: 'bg-stone text-charcoal',
  delivery: 'bg-ivory border border-charcoal text-charcoal',
  meeting: 'bg-stone/60 text-charcoal',
};

export default function AdminCalendarPage() {
  const [bookings, setBookings] = useState<BookingRecord[]>([]);
  const [currentMonth, setCurrentMonth] = useState(new Date(2026, 11, 1));
  const [modalOpen, setModalOpen] = useState(false);
  const [form, setForm] = useState({
    title: '',
    category: 'event' as BookingCategory,
    event_date: '2027-01-15',
    location: '',
    notes: '',
  });

  async function load() {
    const res = await fetch('/api/admin/bookings');
    if (res.ok) setBookings((await res.json()).bookings || []);
  }

  useEffect(() => {
    load();
  }, []);

  async function handleAdd(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch('/api/admin/bookings', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(form),
    });
    if (res.ok) {
      setModalOpen(false);
      setForm({ title: '', category: 'event', event_date: '2027-01-15', location: '', notes: '' });
      load();
    }
  }

  const monthStart = startOfMonth(currentMonth);
  const monthEnd = endOfMonth(monthStart);
  const startDate = startOfWeek(monthStart, { weekStartsOn: 1 });
  const endDate = endOfWeek(monthEnd, { weekStartsOn: 1 });

  const days: Date[] = [];
  let cursor = startDate;
  while (cursor <= endDate) {
    days.push(cursor);
    cursor = addDays(cursor, 1);
  }

  return (
    <div className="mx-auto max-w-6xl space-y-8">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-stone pb-6">
        <div>
          <p className="text-[10px] uppercase tracking-[0.22em] text-olive">Production Schedule</p>
          <h1 className="mt-2 font-serif text-4xl font-light md:text-5xl">Booking Calendar</h1>
        </div>
        <div className="flex items-center gap-3">
          <div className="flex items-center border border-stone bg-surface">
            <button type="button" onClick={() => setCurrentMonth(addMonths(currentMonth, -1))} className="p-2 hover:bg-ivory">
              <ChevronLeft className="h-4 w-4" />
            </button>
            <span className="px-4 font-serif text-lg">{format(currentMonth, 'MMMM yyyy')}</span>
            <button type="button" onClick={() => setCurrentMonth(addMonths(currentMonth, 1))} className="p-2 hover:bg-ivory">
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
          <button
            type="button"
            onClick={() => setModalOpen(true)}
            className="inline-flex items-center gap-2 bg-charcoal px-4 py-2.5 text-[10px] uppercase tracking-[0.2em] text-ivory hover:bg-olive"
          >
            <Plus className="h-3.5 w-3.5" /> Add Entry
          </button>
        </div>
      </div>

      {/* Month Grid */}
      <div className="border border-stone bg-surface">
        <div className="grid grid-cols-7 border-b border-stone bg-ivory text-center text-[10px] uppercase tracking-[0.2em] text-olive">
          {['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map((d) => (
            <div key={d} className="py-2.5">{d}</div>
          ))}
        </div>
        <div className="grid grid-cols-7">
          {days.map((day) => {
            const iso = format(day, 'yyyy-MM-dd');
            const items = bookings.filter((b) => b.event_date === iso);
            return (
              <div
                key={iso}
                className={`min-h-[104px] border-b border-r border-stone/60 p-2 text-xs ${
                  isSameMonth(day, currentMonth) ? 'bg-surface' : 'bg-ivory/50 text-muted'
                }`}
              >
                <p className="text-[11px] font-medium">{format(day, 'd')}</p>
                <div className="mt-1 space-y-1">
                  {items.map((item) => (
                    <div key={item.id} className={`truncate px-1.5 py-0.5 text-[10px] ${CATEGORY_COLORS[item.category]}`}>
                      {item.title}
                    </div>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Agenda List */}
      <div className="border border-stone bg-surface p-6">
        <h2 className="mb-4 font-serif text-2xl font-light">All Scheduled Milestones</h2>
        <div className="divide-y divide-stone/60 text-sm">
          {bookings.map((b) => (
            <div key={b.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
              <div>
                <p className="font-medium text-charcoal">{b.title}</p>
                <p className="text-xs text-muted">{b.event_date} · {b.location || 'Studio'} · {b.status}</p>
              </div>
              <div className="flex items-center gap-3">
                <span className={`px-2.5 py-1 text-[10px] uppercase tracking-wider ${CATEGORY_COLORS[b.category]}`}>
                  {b.category.replace('_', ' ')}
                </span>
                <button
                  type="button"
                  onClick={async () => {
                    await fetch(`/api/admin/bookings?id=${b.id}`, { method: 'DELETE' });
                    load();
                  }}
                  className="text-muted hover:text-red-700"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>

      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-charcoal/60 p-4 backdrop-blur-sm">
          <form onSubmit={handleAdd} className="w-full max-w-md space-y-4 border border-stone bg-ivory p-8">
            <div className="flex items-center justify-between">
              <h2 className="font-serif text-3xl font-light">Schedule Entry</h2>
              <button type="button" onClick={() => setModalOpen(false)}><X className="h-4 w-4" /></button>
            </div>
            <input required placeholder="Event or milestone title *" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} className="w-full border border-stone bg-surface px-3 py-2 text-xs" />
            <div className="grid grid-cols-2 gap-3">
              <select value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value as BookingCategory })} className="border border-stone bg-surface px-3 py-2 text-xs">
                <option value="event">Event / Shoot</option>
                <option value="follow_up">Client Follow-up</option>
                <option value="editing">Editing Deadline</option>
                <option value="delivery">Gallery Delivery</option>
                <option value="meeting">Meeting</option>
              </select>
              <input type="date" required value={form.event_date} onChange={(e) => setForm({ ...form, event_date: e.target.value })} className="border border-stone bg-surface px-3 py-2 text-xs" />
            </div>
            <input placeholder="Location" value={form.location} onChange={(e) => setForm({ ...form, location: e.target.value })} className="w-full border border-stone bg-surface px-3 py-2 text-xs" />
            <textarea rows={3} placeholder="Notes" value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} className="w-full border border-stone bg-surface p-3 text-xs" />
            <div className="flex justify-end gap-3 pt-2">
              <button type="button" onClick={() => setModalOpen(false)} className="border border-stone px-4 py-2 text-[10px] uppercase tracking-wider">Cancel</button>
              <button type="submit" className="bg-charcoal px-6 py-2 text-[10px] uppercase tracking-wider text-ivory">Save</button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}

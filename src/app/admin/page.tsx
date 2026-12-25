'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { ArrowRight, Loader2 } from 'lucide-react';
import { formatBytes, formatDateShort } from '@/lib/utils';

interface OverviewData {
  metrics: {
    totalEnquiries: number;
    newEnquiries: number;
    upcomingEvents: number;
    confirmedBookings: number;
    activeGalleries: number;
    publishedProjects: number;
    storageBytes: number;
    totalPhotos: number;
  };
  recentActivity: { id: number; actor_label: string; action: string; entity_type: string; created_at: string }[];
  upcomingList: { id: number; title: string; category: string; event_date: string; location: string; status: string }[];
  recentEnquiries: { id: number; name: string; event_type: string; location: string; status: string; estimated_budget: string }[];
}

export default function AdminOverviewPage() {
  const [data, setData] = useState<OverviewData | null>(null);

  useEffect(() => {
    fetch('/api/admin/overview')
      .then((r) => r.json())
      .then(setData)
      .catch(() => null);
  }, []);

  if (!data) {
    return (
      <div className="flex h-64 items-center justify-center">
        <Loader2 className="h-5 w-5 animate-spin text-olive" />
      </div>
    );
  }

  const { metrics } = data;
  const kpis = [
    { label: 'Total Enquiries', value: metrics.totalEnquiries, sub: `${metrics.newEnquiries} new awaiting reply`, href: '/admin/crm' },
    { label: 'Upcoming Events', value: metrics.upcomingEvents, sub: `${metrics.confirmedBookings} confirmed bookings`, href: '/admin/calendar' },
    { label: 'Active Galleries', value: metrics.activeGalleries, sub: `${metrics.totalPhotos} private photos`, href: '/admin/galleries' },
    { label: 'Published Stories', value: metrics.publishedProjects, sub: 'Live on public portfolio', href: '/admin/content' },
    { label: 'Storage Used', value: formatBytes(metrics.storageBytes), sub: 'Encrypted private vault', href: '/admin/galleries' },
  ];

  return (
    <div className="mx-auto max-w-6xl space-y-10">
      <div className="flex flex-col justify-between gap-4 border-b border-stone pb-6 sm:flex-row sm:items-end">
        <div>
          <p className="text-[10px] uppercase tracking-[0.22em] text-olive">Studio Overview</p>
          <h1 className="mt-2 font-serif text-4xl font-light md:text-5xl">Good afternoon.</h1>
        </div>
        <div className="flex gap-3">
          <Link href="/admin/galleries" className="bg-charcoal px-4 py-2.5 text-[10px] uppercase tracking-[0.2em] text-ivory hover:bg-olive">
            New Gallery
          </Link>
          <Link href="/admin/quotations" className="border border-stone bg-surface px-4 py-2.5 text-[10px] uppercase tracking-[0.2em] hover:border-charcoal">
            Create Quote
          </Link>
        </div>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-5">
        {kpis.map((k) => (
          <Link
            key={k.label}
            href={k.href}
            className="border border-stone bg-surface p-5 transition-colors hover:border-charcoal"
          >
            <p className="text-[10px] uppercase tracking-[0.2em] text-muted">{k.label}</p>
            <p className="mt-3 font-serif text-4xl font-light text-charcoal">{k.value}</p>
            <p className="mt-1.5 text-[11px] text-olive">{k.sub}</p>
          </Link>
        ))}
      </div>

      {/* Three Operational Panels */}
      <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
        <div className="border border-stone bg-surface p-6 lg:col-span-7">
          <div className="mb-5 flex items-center justify-between">
            <h2 className="font-serif text-2xl font-light">Recent Enquiries</h2>
            <Link href="/admin/crm" className="inline-flex items-center gap-1 text-[10px] uppercase tracking-[0.2em] text-olive hover:text-charcoal">
              Open CRM <ArrowRight className="h-3 w-3" />
            </Link>
          </div>
          <div className="divide-y divide-stone/70">
            {data.recentEnquiries.map((e) => (
              <div key={e.id} className="flex flex-wrap items-center justify-between gap-2 py-3.5 text-sm">
                <div>
                  <p className="font-medium text-charcoal">{e.name}</p>
                  <p className="text-xs text-muted">{e.event_type} · {e.location || 'TBD'}</p>
                </div>
                <div className="flex items-center gap-3">
                  <span className="text-xs text-muted">{e.estimated_budget || '—'}</span>
                  <span className="bg-ivory px-2.5 py-1 text-[10px] uppercase tracking-[0.16em] text-olive">
                    {e.status.replace('_', ' ')}
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="border border-stone bg-surface p-6 lg:col-span-5">
          <div className="mb-5 flex items-center justify-between">
            <h2 className="font-serif text-2xl font-light">Upcoming Schedule</h2>
            <Link href="/admin/calendar" className="inline-flex items-center gap-1 text-[10px] uppercase tracking-[0.2em] text-olive hover:text-charcoal">
              Calendar <ArrowRight className="h-3 w-3" />
            </Link>
          </div>
          <div className="divide-y divide-stone/70">
            {data.upcomingList.map((b) => (
              <div key={b.id} className="py-3 text-sm">
                <div className="flex items-center justify-between gap-2">
                  <p className="font-medium text-charcoal">{b.title}</p>
                  <span className="shrink-0 text-[10px] uppercase tracking-[0.16em] text-olive">
                    {formatDateShort(b.event_date)}
                  </span>
                </div>
                <p className="mt-0.5 text-xs text-muted capitalize">{b.category.replace('_', ' ')} · {b.location || 'Studio'}</p>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Recent Audit Activity */}
      <div className="border border-stone bg-surface p-6">
        <div className="mb-5 flex items-center justify-between">
          <h2 className="font-serif text-2xl font-light">Recent Studio Activity</h2>
          <Link href="/admin/audit" className="text-[10px] uppercase tracking-[0.2em] text-olive hover:text-charcoal">
            Full Audit Log
          </Link>
        </div>
        <div className="divide-y divide-stone/60 text-xs">
          {data.recentActivity.map((log) => (
            <div key={log.id} className="flex flex-wrap items-center justify-between gap-2 py-2.5">
              <span>
                <strong className="font-medium text-charcoal">{log.actor_label}</strong>{' '}
                <span className="text-muted">performed</span>{' '}
                <code className="bg-ivory px-1.5 py-0.5 text-[11px] text-charcoal">{log.action}</code>
              </span>
              <span className="text-muted">{formatDateShort(log.created_at)}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

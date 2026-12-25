import React from 'react';
import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { getSupabaseAdminClient } from '@/lib/supabase/server';
import { hasGalleryAccess } from '@/lib/auth';
import { createSignedMediaUrl } from '@/lib/security';
import { GalleryPasswordGate } from '@/components/gallery/GalleryPasswordGate';
import { ClientGalleryExperience } from '@/components/gallery/ClientGalleryExperience';
import type { AlbumRecord, ClientGalleryRecord, PhotographRecord } from '@/lib/types';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Private Client Gallery',
  robots: { index: false, follow: false },
};

export default async function ClientGalleryPage({ params }: { params: { slug: string } }) {
  const sb = getSupabaseAdminClient();
  const { data: row } = await sb
    .from('client_galleries')
    .select('*')
    .eq('slug', params.slug)
    .maybeSingle();

  if (!row) notFound();

  const expired =
    Boolean(row.expires_at) &&
    new Date(`${row.expires_at}T23:59:59Z`).getTime() < Date.now();

  if (expired) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-ivory px-6 text-center text-charcoal">
        <div className="max-w-md border border-stone bg-surface p-12">
          <p className="text-[11px] uppercase tracking-[0.24em] text-olive">Gallery Expired</p>
          <h1 className="mt-4 font-serif text-4xl font-light">{String(row.title)}</h1>
          <p className="mt-4 text-sm text-muted">
            Access to this private gallery ended on {String(row.expires_at)}. Please contact the studio to request archival reactivation.
          </p>
        </div>
      </div>
    );
  }

  const galleryId = Number(row.id);
  const coverUrl = String(row.cover_fallback_url || '/images/hero-1.jpg');

  if (row.password_hash && !hasGalleryAccess(galleryId)) {
    return (
      <GalleryPasswordGate
        slug={String(row.slug)}
        title={String(row.title)}
        eventName={row.event_name ? String(row.event_name) : null}
        eventDate={row.event_date ? String(row.event_date) : null}
        location={row.location ? String(row.location) : null}
        coverUrl={coverUrl}
      />
    );
  }

  const [{ data: albumRows }, { data: photoRows }, { data: favRows }, { data: selRows }] = await Promise.all([
    sb.from('albums').select('*').eq('gallery_id', galleryId).order('sort_order', { ascending: true }),
    sb.from('photographs').select('*').eq('gallery_id', galleryId).order('sort_order', { ascending: true }),
    sb.from('favourites').select('photograph_id').eq('gallery_id', galleryId),
    sb.from('photograph_selections').select('photograph_id, comment, purpose').eq('gallery_id', galleryId),
  ]);

  const favSet = new Set((favRows ?? []).map((f) => Number(f.photograph_id)));
  const selMap = new Map((selRows ?? []).map((s) => [Number(s.photograph_id), s]));
  const albumCounts = new Map<number, number>();
  for (const p of photoRows ?? []) {
    if (p.album_id) albumCounts.set(Number(p.album_id), (albumCounts.get(Number(p.album_id)) ?? 0) + 1);
  }

  const albums: AlbumRecord[] = (albumRows ?? []).map((a) => ({
    ...(a as unknown as AlbumRecord),
    photo_count: albumCounts.get(Number(a.id)) ?? 0,
  }));

  const photos: PhotographRecord[] = (photoRows ?? []).map((p) => {
    const pid = Number(p.id);
    const sel = selMap.get(pid);
    return {
      ...(p as unknown as PhotographRecord),
      ai_tags: Array.isArray(p.ai_tags) ? (p.ai_tags as string[]) : [],
      is_favourite: favSet.has(pid),
      is_selected: Boolean(sel),
      selection_comment: sel?.comment ?? '',
      selection_purpose: (sel?.purpose as 'album' | 'print' | 'retouch') ?? 'album',
      preview_url: createSignedMediaUrl(pid, galleryId, {
        ttlSeconds: 3600,
        watermark: Boolean(row.watermark_enabled),
      }),
      download_url: row.allow_downloads
        ? createSignedMediaUrl(pid, galleryId, { download: true, ttlSeconds: 3600 })
        : undefined,
    };
  });

  const safeGallery: ClientGalleryRecord = {
    id: galleryId,
    slug: String(row.slug),
    client_id: row.client_id ? Number(row.client_id) : null,
    title: String(row.title),
    couple_or_client: String(row.couple_or_client),
    event_name: row.event_name ? String(row.event_name) : null,
    event_date: row.event_date ? String(row.event_date) : null,
    location: row.location ? String(row.location) : null,
    cover_photo_id: row.cover_photo_id ? Number(row.cover_photo_id) : null,
    cover_fallback_url: coverUrl,
    has_password: Boolean(row.password_hash),
    allow_downloads: Boolean(row.allow_downloads),
    allow_album_downloads: Boolean(row.allow_album_downloads),
    watermark_enabled: Boolean(row.watermark_enabled),
    watermark_text: String(row.watermark_text || 'KATHAQ'),
    expires_at: row.expires_at ? String(row.expires_at) : null,
    selection_limit: row.selection_limit ? Number(row.selection_limit) : null,
    selection_submitted: Boolean(row.selection_submitted),
    selection_submitted_at: row.selection_submitted_at ? String(row.selection_submitted_at) : null,
    selection_note: String(row.selection_note || ''),
    status: row.status as ClientGalleryRecord['status'],
    view_count: Number(row.view_count || 0),
    created_at: String(row.created_at),
    updated_at: String(row.updated_at),
  };

  const coverPhoto = safeGallery.cover_photo_id
    ? photos.find((p) => p.id === safeGallery.cover_photo_id)
    : undefined;

  return (
    <ClientGalleryExperience
      gallery={safeGallery}
      albums={albums}
      initialPhotos={photos}
      coverUrl={coverPhoto?.preview_url || coverUrl}
    />
  );
}

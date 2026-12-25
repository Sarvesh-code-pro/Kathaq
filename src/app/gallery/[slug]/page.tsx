import React from 'react';
import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { getDb, queryAll, queryOne, safeJsonParse } from '@/lib/db';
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
  const db = await getDb();
  const row = queryOne<Record<string, unknown>>(
    db,
    `SELECT * FROM client_galleries WHERE slug = ?`,
    [params.slug]
  );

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

  const albums = queryAll<AlbumRecord>(
    db,
    `SELECT a.*, (SELECT COUNT(*) FROM photographs p WHERE p.album_id = a.id) AS photo_count
     FROM albums a WHERE a.gallery_id = ? ORDER BY a.sort_order ASC, a.id ASC`,
    [galleryId]
  );

  const photos: PhotographRecord[] = queryAll<Record<string, unknown>>(
    db,
    `SELECT p.*,
      CASE WHEN f.id IS NOT NULL THEN 1 ELSE 0 END AS is_favourite,
      CASE WHEN s.id IS NOT NULL THEN 1 ELSE 0 END AS is_selected,
      s.comment AS selection_comment,
      s.purpose AS selection_purpose
     FROM photographs p
     LEFT JOIN favourites f ON f.photograph_id = p.id AND f.gallery_id = p.gallery_id
     LEFT JOIN photograph_selections s ON s.photograph_id = p.id AND s.gallery_id = p.gallery_id
     WHERE p.gallery_id = ?
     ORDER BY p.sort_order ASC, p.id ASC`,
    [galleryId]
  ).map((p) => {
    const pid = Number(p.id);
    return {
      ...(p as unknown as PhotographRecord),
      ai_tags: safeJsonParse<string[]>(p.ai_tags, []),
      is_favourite: Boolean(p.is_favourite),
      is_selected: Boolean(p.is_selected),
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

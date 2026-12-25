'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import {
  ArrowLeft,
  ArrowLeftRight,
  Check,
  Copy,
  ExternalLink,
  Heart,
  Image as ImageIcon,
  Loader2,
  RotateCcw,
  Upload,
} from 'lucide-react';
import type { AlbumRecord, ClientGalleryRecord, PhotographRecord } from '@/lib/types';
import { formatBytes } from '@/lib/utils';

interface UploadItem {
  id: string;
  file: File;
  status: 'queued' | 'uploading' | 'done' | 'error';
  message?: string;
}

export default function AdminGalleryDetailPage({ params }: { params: { id: string } }) {
  const [gallery, setGallery] = useState<ClientGalleryRecord | null>(null);
  const [albums, setAlbums] = useState<AlbumRecord[]>([]);
  const [photos, setPhotos] = useState<PhotographRecord[]>([]);
  const [selectedAlbumId, setSelectedAlbumId] = useState<string>('');
  const [newAlbumName, setNewAlbumName] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [uploads, setUploads] = useState<UploadItem[]>([]);
  const [copied, setCopied] = useState(false);
  const [tab, setTab] = useState<'photos' | 'selections' | 'settings'>('photos');
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    const res = await fetch(`/api/galleries/${params.id}`);
    if (res.ok) {
      const data = await res.json();
      setGallery(data.gallery);
      setAlbums(data.albums || []);
      setPhotos(data.photos || []);
      if (!selectedAlbumId && data.albums?.[0]) {
        setSelectedAlbumId(String(data.albums[0].id));
      }
    }
  }, [params.id, selectedAlbumId]);

  useEffect(() => {
    load();
  }, [load]);

  async function uploadSingle(item: UploadItem) {
    setUploads((prev) => prev.map((u) => (u.id === item.id ? { ...u, status: 'uploading', message: undefined } : u)));
    try {
      const fd = new FormData();
      fd.append('file', item.file);
      if (selectedAlbumId) fd.append('album_id', selectedAlbumId);
      const res = await fetch(`/api/galleries/${params.id}/upload`, { method: 'POST', body: fd });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Upload failed');
      setUploads((prev) =>
        prev.map((u) =>
          u.id === item.id
            ? { ...u, status: 'done', message: data.duplicate_warning || 'Uploaded' }
            : u
        )
      );
      load();
    } catch (err) {
      setUploads((prev) =>
        prev.map((u) =>
          u.id === item.id
            ? { ...u, status: 'error', message: err instanceof Error ? err.message : 'Failed' }
            : u
        )
      );
    }
  }

  async function handleFilesSelected(files: FileList | null) {
    if (!files || files.length === 0) return;
    const queue: UploadItem[] = Array.from(files).map((file, idx) => ({
      id: `${Date.now()}-${idx}-${file.name}`,
      file,
      status: 'queued',
    }));
    setUploads((prev) => [...queue, ...prev]);
    for (const item of queue) {
      await uploadSingle(item);
    }
  }

  async function createAlbum(e: React.FormEvent) {
    e.preventDefault();
    if (!newAlbumName.trim()) return;
    const res = await fetch(`/api/galleries/${params.id}/albums`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: newAlbumName }),
    });
    if (res.ok) {
      setNewAlbumName('');
      load();
    }
  }

  async function patchGallery(payload: Record<string, unknown>) {
    setSaving(true);
    await fetch(`/api/galleries/${params.id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    setSaving(false);
    load();
  }

  async function movePhoto(index: number, delta: -1 | 1) {
    const target = index + delta;
    if (target < 0 || target >= photos.length) return;
    const copy = [...photos];
    const [moved] = copy.splice(index, 1);
    copy.splice(target, 0, moved);
    setPhotos(copy);
    await fetch(`/api/galleries/${params.id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ photo_order: copy.map((p) => p.id) }),
    });
  }

  if (!gallery) {
    return (
      <div className="flex h-64 items-center justify-center">
        <Loader2 className="h-5 w-5 animate-spin text-olive" />
      </div>
    );
  }

  const shareUrl =
    typeof window !== 'undefined' ? `${window.location.origin}/gallery/${gallery.slug}` : `/gallery/${gallery.slug}`;
  const selectedPhotos = photos.filter((p) => p.is_selected || p.is_favourite);

  return (
    <div className="mx-auto max-w-6xl space-y-8">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-stone pb-6">
        <div>
          <Link href="/admin/galleries" className="inline-flex items-center gap-1.5 text-[10px] uppercase tracking-[0.2em] text-olive hover:text-charcoal">
            <ArrowLeft className="h-3.5 w-3.5" /> All Galleries
          </Link>
          <h1 className="mt-2 font-serif text-4xl font-light md:text-5xl">{gallery.title}</h1>
          <p className="text-xs text-muted">
            {gallery.event_name} · {photos.length} photos · {gallery.view_count} views
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => {
              navigator.clipboard?.writeText(shareUrl);
              setCopied(true);
              setTimeout(() => setCopied(false), 2000);
            }}
            className="inline-flex items-center gap-1.5 border border-stone bg-surface px-4 py-2 text-[10px] uppercase tracking-[0.18em] hover:border-charcoal"
          >
            {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
            {copied ? 'Link Copied' : 'Copy Link'}
          </button>
          <Link
            href={`/gallery/${gallery.slug}`}
            target="_blank"
            className="inline-flex items-center gap-1.5 bg-charcoal px-4 py-2 text-[10px] uppercase tracking-[0.18em] text-ivory hover:bg-olive"
          >
            <ExternalLink className="h-3.5 w-3.5" /> Open Client Gallery
          </Link>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex gap-8 border-b border-stone text-[11px] uppercase tracking-[0.2em]">
        {(['photos', 'selections', 'settings'] as const).map((t) => (
          <button
            key={t}
            type="button"
            onClick={() => setTab(t)}
            className={`pb-3 ${tab === t ? 'border-b-2 border-charcoal text-charcoal' : 'text-muted hover:text-charcoal'}`}
          >
            {t === 'photos' && `Photos & Upload (${photos.length})`}
            {t === 'selections' && `Client Selections (${selectedPhotos.length})`}
            {t === 'settings' && 'Access & Sharing'}
          </button>
        ))}
      </div>

      {tab === 'photos' && (
        <div className="space-y-8">
          {/* Upload + Album Row */}
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
            <label className="flex cursor-pointer flex-col items-center justify-center border border-dashed border-olive/60 bg-surface p-8 text-center transition-colors hover:border-charcoal lg:col-span-8">
              <Upload className="h-6 w-6 text-olive stroke-[1.5]" />
              <p className="mt-3 font-serif text-2xl font-light">Bulk Upload Photographs</p>
              <p className="mt-1 text-xs text-muted">
                JPEG, PNG, WebP, or AVIF up to 25 MB each · Verified magic bytes · Stored privately outside /public
              </p>
              <input
                type="file"
                multiple
                accept="image/jpeg,image/png,image/webp,image/avif"
                onChange={(e) => handleFilesSelected(e.target.files)}
                className="hidden"
              />
            </label>

            <div className="border border-stone bg-surface p-5 lg:col-span-4">
              <p className="text-[10px] uppercase tracking-[0.2em] text-olive">Target Album</p>
              <select
                value={selectedAlbumId}
                onChange={(e) => setSelectedAlbumId(e.target.value)}
                className="mt-2 w-full border border-stone bg-ivory px-3 py-2 text-xs"
              >
                <option value="">No album</option>
                {albums.map((a) => (
                  <option key={a.id} value={a.id}>{a.name} ({a.photo_count ?? 0})</option>
                ))}
              </select>

              <form onSubmit={createAlbum} className="mt-4 flex gap-2">
                <input
                  value={newAlbumName}
                  onChange={(e) => setNewAlbumName(e.target.value)}
                  placeholder="New album name..."
                  className="flex-1 border border-stone bg-ivory px-3 py-1.5 text-xs"
                />
                <button type="submit" className="bg-charcoal px-3 py-1.5 text-[10px] uppercase tracking-wider text-ivory">
                  Add
                </button>
              </form>
            </div>
          </div>

          {/* Upload Progress Queue */}
          {uploads.length > 0 && (
            <div className="border border-stone bg-surface p-4">
              <p className="mb-2 text-[10px] uppercase tracking-[0.2em] text-olive">Upload Queue</p>
              <div className="max-h-44 space-y-2 overflow-y-auto text-xs">
                {uploads.map((u) => (
                  <div key={u.id} className="flex items-center justify-between border-b border-stone/50 py-1.5">
                    <span className="truncate">{u.file.name} ({formatBytes(u.file.size)})</span>
                    <div className="flex items-center gap-2">
                      <span className={u.status === 'error' ? 'text-red-700' : u.status === 'done' ? 'text-olive' : 'text-muted'}>
                        {u.status === 'uploading' && 'Uploading...'}
                        {u.status !== 'uploading' && (u.message || u.status)}
                      </span>
                      {u.status === 'error' && (
                        <button type="button" onClick={() => uploadSingle(u)} className="inline-flex items-center gap-1 underline">
                          <RotateCcw className="h-3 w-3" /> Retry
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Photo Grid with Reorder & Assign Cover */}
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
            {photos.map((p, idx) => (
              <div key={p.id} className="border border-stone bg-surface p-2">
                <div className="relative aspect-[4/3] overflow-hidden bg-stone/30">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={p.preview_url} alt={p.filename} loading="lazy" className="h-full w-full object-cover" />
                  {gallery.cover_photo_id === p.id && (
                    <span className="absolute left-2 top-2 bg-charcoal px-2 py-0.5 text-[9px] uppercase tracking-wider text-ivory">
                      Cover
                    </span>
                  )}
                </div>
                <div className="mt-2 flex items-center justify-between gap-1 text-[10px] text-muted">
                  <span className="truncate">{p.filename}</span>
                  <div className="flex gap-1">
                    {p.is_favourite && <Heart className="h-3 w-3 fill-red-700 text-red-700" />}
                    {p.is_selected && <Check className="h-3 w-3 text-olive" />}
                  </div>
                </div>
                <div className="mt-2 flex items-center justify-between gap-1 border-t border-stone/60 pt-2 text-[10px]">
                  <button
                    type="button"
                    onClick={() => patchGallery({ cover_photo_id: p.id })}
                    className="inline-flex items-center gap-1 text-charcoal hover:text-olive"
                  >
                    <ImageIcon className="h-3 w-3" /> Set Cover
                  </button>
                  <div className="flex gap-1">
                    <button type="button" onClick={() => movePhoto(idx, -1)} disabled={idx === 0} className="px-1 disabled:opacity-30" title="Move earlier">
                      ←
                    </button>
                    <ArrowLeftRight className="h-3 w-3 text-muted" />
                    <button type="button" onClick={() => movePhoto(idx, 1)} disabled={idx === photos.length - 1} className="px-1 disabled:opacity-30" title="Move later">
                      →
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {tab === 'selections' && (
        <div className="space-y-6">
          {gallery.selection_submitted && (
            <div className="border border-olive/40 bg-surface p-5 text-sm">
              <p className="font-medium text-charcoal">Client Submitted Final Selection</p>
              {gallery.selection_note && <p className="mt-2 italic text-muted">“{gallery.selection_note}”</p>}
            </div>
          )}
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            {selectedPhotos.map((p) => (
              <div key={p.id} className="flex gap-4 border border-stone bg-surface p-4">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={p.preview_url} alt={p.filename} className="h-24 w-28 shrink-0 object-cover" />
                <div className="min-w-0 text-xs">
                  <p className="truncate font-medium text-charcoal">{p.filename}</p>
                  <div className="mt-1 flex gap-2 text-[10px] uppercase tracking-wider">
                    {p.is_favourite && <span className="text-red-700">♥ Favourite</span>}
                    {p.is_selected && <span className="text-olive">✓ Selected ({p.selection_purpose})</span>}
                  </div>
                  {p.selection_comment && (
                    <p className="mt-2 italic text-muted">“{p.selection_comment}”</p>
                  )}
                </div>
              </div>
            ))}
            {selectedPhotos.length === 0 && (
              <p className="text-sm text-muted">No favourites or selections recorded yet.</p>
            )}
          </div>
        </div>
      )}

      {tab === 'settings' && (
        <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
          <div className="space-y-5 border border-stone bg-surface p-6 lg:col-span-7">
            <h2 className="font-serif text-2xl font-light">Permissions & Security</h2>

            <div className="space-y-3 text-sm">
              <label className="flex items-center justify-between border-b border-stone/60 py-2">
                <span>Allow individual & full downloads</span>
                <input
                  type="checkbox"
                  checked={gallery.allow_downloads}
                  onChange={(e) => patchGallery({ allow_downloads: e.target.checked })}
                />
              </label>
              <label className="flex items-center justify-between border-b border-stone/60 py-2">
                <span>Allow album ZIP downloads</span>
                <input
                  type="checkbox"
                  checked={gallery.allow_album_downloads}
                  onChange={(e) => patchGallery({ allow_album_downloads: e.target.checked })}
                />
              </label>
              <label className="flex items-center justify-between border-b border-stone/60 py-2">
                <span>Enable preview watermark overlay</span>
                <input
                  type="checkbox"
                  checked={gallery.watermark_enabled}
                  onChange={(e) => patchGallery({ watermark_enabled: e.target.checked })}
                />
              </label>
            </div>

            <div className="grid grid-cols-1 gap-4 pt-2 sm:grid-cols-2">
              <div>
                <label className="block text-[10px] uppercase tracking-[0.2em] text-olive">Watermark Text</label>
                <input
                  defaultValue={gallery.watermark_text}
                  onBlur={(e) => patchGallery({ watermark_text: e.target.value })}
                  className="mt-1 w-full border border-stone bg-ivory px-3 py-2 text-xs"
                />
              </div>
              <div>
                <label className="block text-[10px] uppercase tracking-[0.2em] text-olive">Expiration Date</label>
                <input
                  type="date"
                  defaultValue={gallery.expires_at || ''}
                  onChange={(e) => patchGallery({ expires_at: e.target.value || null })}
                  className="mt-1 w-full border border-stone bg-ivory px-3 py-2 text-xs"
                />
              </div>
            </div>

            <div className="border-t border-stone pt-4">
              <label className="block text-[10px] uppercase tracking-[0.2em] text-olive">
                Gallery Password ({gallery.has_password ? 'Currently Protected' : 'Open Access'})
              </label>
              <div className="mt-2 flex flex-wrap gap-2">
                <input
                  type="password"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder="Enter new password..."
                  className="flex-1 border border-stone bg-ivory px-3 py-2 text-xs"
                />
                <button
                  type="button"
                  disabled={saving || !newPassword.trim()}
                  onClick={() => {
                    patchGallery({ new_password: newPassword });
                    setNewPassword('');
                  }}
                  className="bg-charcoal px-4 py-2 text-[10px] uppercase tracking-wider text-ivory"
                >
                  Update Password
                </button>
                {gallery.has_password && (
                  <button
                    type="button"
                    onClick={() => patchGallery({ remove_password: true })}
                    className="border border-stone px-4 py-2 text-[10px] uppercase tracking-wider"
                  >
                    Remove
                  </button>
                )}
              </div>
            </div>
          </div>

          <div className="border border-stone bg-surface p-6 text-center lg:col-span-5">
            <h2 className="font-serif text-2xl font-light">Share & QR Code</h2>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={`/api/galleries/public/${encodeURIComponent(gallery.slug)}/qr`}
              alt="Gallery QR Code"
              className="mx-auto my-5 h-44 w-44 border border-stone p-2"
            />
            <a
              href={`https://wa.me/?text=${encodeURIComponent(`Your private Kathaq gallery "${gallery.title}": ${shareUrl}`)}`}
              target="_blank"
              rel="noreferrer"
              className="block w-full bg-charcoal py-2.5 text-[10px] uppercase tracking-[0.2em] text-ivory hover:bg-olive"
            >
              Send via WhatsApp
            </a>
          </div>
        </div>
      )}
    </div>
  );
}

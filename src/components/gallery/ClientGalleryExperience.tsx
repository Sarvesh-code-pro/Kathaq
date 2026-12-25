'use client';

import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import {
  Check,
  Download,
  Heart,
  Share2,
  Send,
  X,
  Copy,
  CheckCircle2,
  MessageSquare,
} from 'lucide-react';
import type { AlbumRecord, ClientGalleryRecord, PhotographRecord } from '@/lib/types';
import { Lightbox, type LightboxSlide } from '@/components/ui/Lightbox';
import { cn, formatDateShort } from '@/lib/utils';

interface ClientGalleryExperienceProps {
  gallery: ClientGalleryRecord;
  albums: AlbumRecord[];
  initialPhotos: PhotographRecord[];
  coverUrl: string;
}

export function ClientGalleryExperience({
  gallery: initialGallery,
  albums,
  initialPhotos,
  coverUrl,
}: ClientGalleryExperienceProps) {
  const [gallery, setGallery] = useState(initialGallery);
  const [photos, setPhotos] = useState(initialPhotos);
  const [activeTab, setActiveTab] = useState<string>('all');
  const [lightboxIdx, setLightboxIdx] = useState<number | null>(null);
  const [shareOpen, setShareOpen] = useState(false);
  const [submitOpen, setSubmitOpen] = useState(false);
  const [submitNote, setSubmitNote] = useState(initialGallery.selection_note || '');
  const [submitting, setSubmitting] = useState(false);
  const [copied, setCopied] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 3000);
  };

  const favCount = useMemo(() => photos.filter((p) => p.is_favourite).length, [photos]);
  const selectedCount = useMemo(() => photos.filter((p) => p.is_selected).length, [photos]);

  const filtered = useMemo(() => {
    if (activeTab === 'all') return photos;
    if (activeTab === 'favourites') return photos.filter((p) => p.is_favourite);
    if (activeTab === 'selected') return photos.filter((p) => p.is_selected);
    return photos.filter((p) => String(p.album_id) === activeTab);
  }, [photos, activeTab]);

  async function toggleFavourite(photoId: number) {
    const res = await fetch(`/api/galleries/public/${encodeURIComponent(gallery.slug)}/actions`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ type: 'toggle_favourite', photograph_id: photoId }),
    });
    const data = await res.json();
    if (res.ok) {
      setPhotos((prev) =>
        prev.map((p) => (p.id === photoId ? { ...p, is_favourite: data.is_favourite } : p))
      );
      showToast(data.is_favourite ? 'Added to favourites' : 'Removed from favourites');
    }
  }

  async function toggleSelection(photoId: number) {
    const res = await fetch(`/api/galleries/public/${encodeURIComponent(gallery.slug)}/actions`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ type: 'toggle_selection', photograph_id: photoId }),
    });
    const data = await res.json();
    if (!res.ok) {
      showToast(data.error || 'Could not update selection');
      return;
    }
    setPhotos((prev) =>
      prev.map((p) => (p.id === photoId ? { ...p, is_selected: data.is_selected } : p))
    );
    showToast(data.is_selected ? 'Selected for print/album' : 'Removed from selection');
  }

  async function saveComment(photoId: number, comment: string, purpose: 'album' | 'print' | 'retouch') {
    const res = await fetch(`/api/galleries/public/${encodeURIComponent(gallery.slug)}/actions`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        type: 'update_selection_comment',
        photograph_id: photoId,
        comment,
        purpose,
      }),
    });
    if (res.ok) {
      setPhotos((prev) =>
        prev.map((p) =>
          p.id === photoId
            ? { ...p, is_selected: true, selection_comment: comment, selection_purpose: purpose }
            : p
        )
      );
      showToast('Note saved for studio');
    }
  }

  async function handleSubmitSelections() {
    setSubmitting(true);
    const res = await fetch(`/api/galleries/public/${encodeURIComponent(gallery.slug)}/actions`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ type: 'submit_selections', note: submitNote }),
    });
    setSubmitting(false);
    if (res.ok) {
      setGallery((g) => ({ ...g, selection_submitted: true, selection_note: submitNote }));
      setSubmitOpen(false);
      showToast('Final selection submitted to the studio!');
    }
  }

  const galleryShareUrl =
    typeof window !== 'undefined'
      ? `${window.location.origin}/gallery/${gallery.slug}`
      : `/gallery/${gallery.slug}`;

  const whatsappUrl = `https://wa.me/?text=${encodeURIComponent(
    `View our private photography gallery "${gallery.title}": ${galleryShareUrl}`
  )}`;

  const slides: LightboxSlide[] = useMemo(
    () =>
      filtered.map((p) => ({
        id: p.id,
        src: p.preview_url || '',
        alt: p.caption || p.filename,
        caption: p.caption || p.filename,
        meta: p.ai_category || undefined,
        extra: (
          <div className="flex flex-wrap items-center gap-2">
            <input
              key={`${p.id}-${p.selection_comment || ''}`}
              type="text"
              defaultValue={p.selection_comment || ''}
              placeholder="Add note (e.g. framed print, warm edit)..."
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  saveComment(p.id, e.currentTarget.value, p.selection_purpose || 'album');
                }
              }}
              onBlur={(e) => {
                if (e.target.value !== (p.selection_comment || '')) {
                  saveComment(p.id, e.target.value, p.selection_purpose || 'album');
                }
              }}
              className="w-64 border border-ivory/25 bg-transparent px-3 py-1.5 text-xs text-ivory placeholder:text-ivory/45 focus:border-ivory focus:outline-none"
            />
            <select
              value={p.selection_purpose || 'album'}
              onChange={(e) =>
                saveComment(
                  p.id,
                  p.selection_comment || '',
                  e.target.value as 'album' | 'print' | 'retouch'
                )
              }
              className="border border-ivory/25 bg-charcoal px-2.5 py-1.5 text-xs text-ivory focus:outline-none"
            >
              <option value="album">Album</option>
              <option value="print">Print</option>
              <option value="retouch">Retouch</option>
            </select>
          </div>
        ),
      })),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [filtered]
  );

  return (
    <div className="min-h-screen bg-ivory text-charcoal">
      {/* Toast notification */}
      {toast && (
        <div className="fixed bottom-6 left-1/2 z-[120] -translate-x-1/2 bg-charcoal px-5 py-2.5 text-xs tracking-wide text-ivory shadow-lg">
          {toast}
        </div>
      )}

      {/* Personalised Editorial Cover */}
      <header className="relative h-[68svh] min-h-[460px] w-full overflow-hidden bg-charcoal text-ivory">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={coverUrl} alt={gallery.title} className="h-full w-full object-cover opacity-80" />
        <div className="absolute inset-0 bg-gradient-to-t from-charcoal/80 via-charcoal/25 to-charcoal/35" />

        <div className="relative z-10 mx-auto flex h-full max-w-[1440px] flex-col justify-between px-6 py-8 md:px-12">
          <div className="flex items-center justify-between">
            <Link href="/" className="font-serif text-xl tracking-[0.26em] text-ivory">
              KATHAQ
            </Link>
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => setShareOpen(true)}
                className="inline-flex items-center gap-2 border border-ivory/40 px-4 py-2 text-[10px] uppercase tracking-[0.2em] text-ivory hover:bg-ivory hover:text-charcoal"
              >
                <Share2 className="h-3.5 w-3.5" /> Share
              </button>
              {gallery.allow_downloads && (
                <a
                  href={`/api/galleries/public/${encodeURIComponent(gallery.slug)}/download?scope=all`}
                  className="inline-flex items-center gap-2 bg-ivory px-4 py-2 text-[10px] uppercase tracking-[0.2em] text-charcoal hover:bg-stone"
                >
                  <Download className="h-3.5 w-3.5" /> Download All
                </a>
              )}
            </div>
          </div>

          <div className="pb-6">
            <p className="text-[11px] uppercase tracking-[0.24em] text-ivory/75">
              Private Gallery · {gallery.event_name || 'Commission'}
            </p>
            <h1 className="mt-3 font-serif text-[clamp(3rem,6.5vw,5.5rem)] font-light leading-[0.98]">
              {gallery.title}
            </h1>
            <p className="mt-3 text-xs uppercase tracking-[0.2em] text-ivory/70">
              {gallery.location} {gallery.event_date ? `· ${formatDateShort(gallery.event_date)}` : ''} · {photos.length} Photographs
            </p>
          </div>
        </div>
      </header>

      {/* Sticky Gallery Navigation & Selection Bar */}
      <div className="sticky top-0 z-30 border-b border-stone bg-ivory/95 backdrop-blur-sm">
        <div className="mx-auto flex max-w-[1440px] flex-wrap items-center justify-between gap-4 px-6 py-4 md:px-12">
          <div className="flex flex-wrap items-center gap-x-6 gap-y-2">
            <button
              type="button"
              onClick={() => setActiveTab('all')}
              className={cn(
                'text-[11px] uppercase tracking-[0.18em] transition-colors',
                activeTab === 'all' ? 'text-charcoal underline underline-offset-8' : 'text-muted hover:text-charcoal'
              )}
            >
              All ({photos.length})
            </button>
            {albums.map((a) => (
              <button
                key={a.id}
                type="button"
                onClick={() => setActiveTab(String(a.id))}
                className={cn(
                  'text-[11px] uppercase tracking-[0.18em] transition-colors',
                  activeTab === String(a.id)
                    ? 'text-charcoal underline underline-offset-8'
                    : 'text-muted hover:text-charcoal'
                )}
              >
                {a.name} ({a.photo_count ?? 0})
              </button>
            ))}
            <button
              type="button"
              onClick={() => setActiveTab('favourites')}
              className={cn(
                'inline-flex items-center gap-1.5 text-[11px] uppercase tracking-[0.18em]',
                activeTab === 'favourites'
                  ? 'text-charcoal underline underline-offset-8'
                  : 'text-muted hover:text-charcoal'
              )}
            >
              <Heart className="h-3.5 w-3.5" /> Favourites ({favCount})
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('selected')}
              className={cn(
                'inline-flex items-center gap-1.5 text-[11px] uppercase tracking-[0.18em]',
                activeTab === 'selected'
                  ? 'text-charcoal underline underline-offset-8'
                  : 'text-muted hover:text-charcoal'
              )}
            >
              <Check className="h-3.5 w-3.5" /> Selected ({selectedCount}
              {gallery.selection_limit ? `/${gallery.selection_limit}` : ''})
            </button>
          </div>

          <div className="flex items-center gap-3">
            {gallery.allow_album_downloads && activeTab !== 'all' && activeTab !== 'favourites' && activeTab !== 'selected' && (
              <a
                href={`/api/galleries/public/${encodeURIComponent(gallery.slug)}/download?scope=album&albumId=${activeTab}`}
                className="inline-flex items-center gap-1.5 border border-stone px-3.5 py-2 text-[10px] uppercase tracking-[0.18em] text-charcoal hover:border-charcoal"
              >
                <Download className="h-3.5 w-3.5" /> Album ZIP
              </a>
            )}
            {gallery.allow_downloads && activeTab === 'selected' && selectedCount > 0 && (
              <a
                href={`/api/galleries/public/${encodeURIComponent(gallery.slug)}/download?scope=selected`}
                className="inline-flex items-center gap-1.5 border border-stone px-3.5 py-2 text-[10px] uppercase tracking-[0.18em] text-charcoal hover:border-charcoal"
              >
                <Download className="h-3.5 w-3.5" /> Selected ZIP
              </a>
            )}
            <button
              type="button"
              onClick={() => setSubmitOpen(true)}
              className="inline-flex items-center gap-2 bg-charcoal px-4 py-2 text-[10px] uppercase tracking-[0.18em] text-ivory hover:bg-olive"
            >
              <Send className="h-3 w-3" />
              {gallery.selection_submitted ? 'Update Final Selection' : 'Submit Selection'}
            </button>
          </div>
        </div>
      </div>

      {/* Main Photo Grid */}
      <main className="mx-auto max-w-[1440px] px-6 py-14 md:px-12">
        {gallery.selection_submitted && (
          <div className="mb-10 flex items-center gap-3 border border-olive/30 bg-surface px-5 py-3.5 text-sm text-charcoal">
            <CheckCircle2 className="h-4 w-4 shrink-0 text-olive" />
            <span>
              Your final selection ({selectedCount} photographs) has been submitted to the studio. You may still adjust favourites or add notes.
            </span>
          </div>
        )}

        {filtered.length === 0 ? (
          <div className="py-24 text-center">
            <p className="font-serif text-3xl text-muted">No photographs in this view yet.</p>
          </div>
        ) : (
          <div className="masonry-grid">
            {filtered.map((photo, idx) => (
              <div key={photo.id} className="masonry-item group relative overflow-hidden bg-stone/30">
                <button
                  type="button"
                  onClick={() => setLightboxIdx(idx)}
                  className="block w-full text-left"
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={photo.preview_url}
                    alt={photo.caption || photo.filename}
                    loading="lazy"
                    className="img-editorial w-full object-cover group-hover:scale-[1.02]"
                  />
                  {gallery.watermark_enabled && (
                    <div className="pointer-events-none absolute inset-0 flex items-center justify-center overflow-hidden">
                      <span className="-rotate-12 select-none font-serif text-2xl tracking-[0.3em] text-white/30">
                        {gallery.watermark_text || 'KATHAQ'}
                      </span>
                    </div>
                  )}
                </button>

                {/* Subtle status badges */}
                <div className="absolute left-3 top-3 flex gap-1.5">
                  {photo.is_selected && (
                    <span className="flex h-7 items-center gap-1 bg-olive px-2 text-[10px] uppercase tracking-wider text-ivory">
                      <Check className="h-3 w-3" /> Selected
                    </span>
                  )}
                  {photo.selection_comment && (
                    <span className="flex h-7 w-7 items-center justify-center bg-charcoal/80 text-ivory" title={photo.selection_comment}>
                      <MessageSquare className="h-3 w-3" />
                    </span>
                  )}
                </div>

                {/* Hover / mobile controls */}
                <div className="absolute bottom-3 right-3 flex items-center gap-1.5 opacity-95 transition-opacity md:opacity-0 md:group-hover:opacity-100">
                  <button
                    type="button"
                    onClick={() => toggleFavourite(photo.id)}
                    aria-label={photo.is_favourite ? 'Remove favourite' : 'Mark favourite'}
                    className={cn(
                      'flex h-9 w-9 items-center justify-center backdrop-blur-[2px] transition-colors',
                      photo.is_favourite
                        ? 'bg-ivory text-red-700'
                        : 'bg-charcoal/70 text-ivory hover:bg-ivory hover:text-charcoal'
                    )}
                  >
                    <Heart className={cn('h-4 w-4', photo.is_favourite && 'fill-current')} />
                  </button>
                  <button
                    type="button"
                    onClick={() => toggleSelection(photo.id)}
                    aria-label={photo.is_selected ? 'Unselect photograph' : 'Select for print/album'}
                    className={cn(
                      'flex h-9 w-9 items-center justify-center backdrop-blur-[2px] transition-colors',
                      photo.is_selected
                        ? 'bg-olive text-ivory'
                        : 'bg-charcoal/70 text-ivory hover:bg-olive'
                    )}
                  >
                    <Check className="h-4 w-4" />
                  </button>
                  {gallery.allow_downloads && photo.download_url && (
                    <a
                      href={photo.download_url}
                      aria-label={`Download ${photo.filename}`}
                      className="flex h-9 w-9 items-center justify-center bg-charcoal/70 text-ivory backdrop-blur-[2px] hover:bg-ivory hover:text-charcoal"
                    >
                      <Download className="h-4 w-4" />
                    </a>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </main>

      {/* Lightbox with live fav/select/comment controls */}
      <Lightbox
        slides={slides}
        index={lightboxIdx}
        onClose={() => setLightboxIdx(null)}
        onNavigate={(next) => setLightboxIdx(next)}
        watermarkText={gallery.watermark_enabled ? gallery.watermark_text || 'KATHAQ' : null}
        renderToolbar={(slide) => {
          const p = photos.find((item) => item.id === slide.id);
          if (!p) return null;
          return (
            <>
              <button
                type="button"
                onClick={() => toggleFavourite(p.id)}
                className={cn(
                  'flex h-10 w-10 items-center justify-center border border-ivory/20 transition-colors',
                  p.is_favourite ? 'bg-ivory text-red-700' : 'text-ivory hover:bg-ivory hover:text-charcoal'
                )}
                aria-label="Favourite"
              >
                <Heart className={cn('h-4 w-4', p.is_favourite && 'fill-current')} />
              </button>
              <button
                type="button"
                onClick={() => toggleSelection(p.id)}
                className={cn(
                  'flex h-10 items-center gap-1.5 border border-ivory/20 px-3 text-[10px] uppercase tracking-[0.18em] transition-colors',
                  p.is_selected ? 'bg-olive text-ivory border-olive' : 'text-ivory hover:bg-olive'
                )}
              >
                <Check className="h-3.5 w-3.5" /> {p.is_selected ? 'Selected' : 'Select'}
              </button>
              {gallery.allow_downloads && p.download_url && (
                <a
                  href={p.download_url}
                  className="flex h-10 w-10 items-center justify-center border border-ivory/20 text-ivory hover:bg-ivory hover:text-charcoal"
                  aria-label="Download original"
                >
                  <Download className="h-4 w-4" />
                </a>
              )}
            </>
          );
        }}
      />

      {/* Share Modal (Link + QR + WhatsApp) */}
      {shareOpen && (
        <div
          className="fixed inset-0 z-[110] flex items-center justify-center bg-charcoal/70 p-4 backdrop-blur-sm"
          onClick={() => setShareOpen(false)}
        >
          <div
            className="w-full max-w-md border border-stone bg-ivory p-8 text-center text-charcoal"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <p className="text-[11px] uppercase tracking-[0.22em] text-olive">Share Gallery</p>
              <button type="button" onClick={() => setShareOpen(false)} aria-label="Close share modal">
                <X className="h-4 w-4" />
              </button>
            </div>
            <h2 className="mt-2 font-serif text-3xl font-light">{gallery.title}</h2>

            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={`/api/galleries/public/${encodeURIComponent(gallery.slug)}/qr`}
              alt="Gallery QR Code"
              className="mx-auto my-6 h-44 w-44 border border-stone bg-ivory p-2"
            />

            <div className="flex gap-2">
              <input
                readOnly
                value={galleryShareUrl}
                className="flex-1 border border-stone bg-surface px-3 py-2.5 text-xs text-muted"
              />
              <button
                type="button"
                onClick={() => {
                  navigator.clipboard?.writeText(galleryShareUrl);
                  setCopied(true);
                  setTimeout(() => setCopied(false), 2000);
                }}
                className="inline-flex items-center gap-1.5 bg-charcoal px-4 py-2.5 text-[10px] uppercase tracking-[0.18em] text-ivory hover:bg-olive"
              >
                {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                {copied ? 'Copied' : 'Copy'}
              </button>
            </div>

            <div className="mt-4 grid grid-cols-2 gap-3">
              <a
                href={whatsappUrl}
                target="_blank"
                rel="noreferrer"
                className="border border-charcoal px-4 py-2.5 text-[10px] uppercase tracking-[0.18em] hover:bg-charcoal hover:text-ivory"
              >
                Share via WhatsApp
              </a>
              <a
                href={`/api/galleries/public/${encodeURIComponent(gallery.slug)}/qr`}
                download={`${gallery.slug}-qr.png`}
                className="border border-stone px-4 py-2.5 text-[10px] uppercase tracking-[0.18em] hover:border-charcoal"
              >
                Download QR
              </a>
            </div>
          </div>
        </div>
      )}

      {/* Submit Selections Modal */}
      {submitOpen && (
        <div
          className="fixed inset-0 z-[110] flex items-center justify-center bg-charcoal/70 p-4 backdrop-blur-sm"
          onClick={() => setSubmitOpen(false)}
        >
          <div
            className="w-full max-w-lg border border-stone bg-ivory p-8 text-charcoal"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <p className="text-[11px] uppercase tracking-[0.22em] text-olive">Final Selection</p>
              <button type="button" onClick={() => setSubmitOpen(false)}>
                <X className="h-4 w-4" />
              </button>
            </div>
            <h2 className="mt-3 font-serif text-3xl font-light">
              Submit {selectedCount} Selected Photographs
            </h2>
            <p className="mt-2 text-sm text-muted">
              Our studio will receive your selected frames along with any individual print or retouching comments you added.
            </p>
            <textarea
              rows={4}
              value={submitNote}
              onChange={(e) => setSubmitNote(e.target.value)}
              placeholder="Optional note about album cover fabric, print sizes, or retouch requests..."
              className="mt-5 w-full border border-stone bg-surface p-3 text-sm focus:border-charcoal focus:outline-none"
            />
            <div className="mt-6 flex justify-end gap-3">
              <button
                type="button"
                onClick={() => setSubmitOpen(false)}
                className="border border-stone px-5 py-2.5 text-[10px] uppercase tracking-[0.2em]"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={submitting || selectedCount === 0}
                onClick={handleSubmitSelections}
                className="bg-charcoal px-6 py-2.5 text-[10px] uppercase tracking-[0.2em] text-ivory hover:bg-olive disabled:opacity-50"
              >
                {submitting ? 'Submitting...' : 'Confirm & Submit'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

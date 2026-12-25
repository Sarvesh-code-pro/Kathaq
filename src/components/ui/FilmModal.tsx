'use client';

import React, { useEffect } from 'react';
import { X } from 'lucide-react';
import { getSafeVideoEmbedUrl } from '@/lib/security-client';

interface FilmModalProps {
  open: boolean;
  title: string;
  subtitle?: string | null;
  videoUrl: string;
  provider?: 'youtube' | 'vimeo';
  onClose: () => void;
}

export function FilmModal({ open, title, subtitle, videoUrl, provider, onClose }: FilmModalProps) {
  useEffect(() => {
    if (!open) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = prev;
      window.removeEventListener('keydown', onKey);
    };
  }, [open, onClose]);

  if (!open) return null;
  const embedUrl = getSafeVideoEmbedUrl(videoUrl, provider);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={title}
      className="fixed inset-0 z-[100] flex flex-col justify-center bg-charcoal/[0.97] p-4 text-ivory md:p-10"
      onClick={onClose}
    >
      <div
        className="mx-auto w-full max-w-6xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-4 flex items-center justify-between">
          <div>
            <p className="font-serif text-2xl md:text-3xl">{title}</p>
            {subtitle && <p className="text-xs uppercase tracking-[0.18em] text-ivory/60">{subtitle}</p>}
          </div>
          <button
            type="button"
            onClick={onClose}
            className="flex h-10 w-10 items-center justify-center border border-ivory/25 text-ivory hover:bg-ivory hover:text-charcoal"
            aria-label="Close film viewer"
          >
            <X className="h-4 w-4 stroke-[1.5]" />
          </button>
        </div>

        <div className="relative aspect-video w-full overflow-hidden bg-black">
          {embedUrl ? (
            <iframe
              src={embedUrl}
              title={title}
              className="h-full w-full"
              allow="autoplay; fullscreen; picture-in-picture"
              allowFullScreen
            />
          ) : (
            <div className="flex h-full items-center justify-center text-sm text-ivory/70">
              Video preview URL is unavailable.
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

'use client';

import React, { useEffect, useRef } from 'react';
import { ChevronLeft, ChevronRight, X } from 'lucide-react';

export interface LightboxSlide {
  id: string | number;
  src: string;
  alt: string;
  caption?: string;
  meta?: string;
  extra?: React.ReactNode;
}

interface LightboxProps {
  slides: LightboxSlide[];
  index: number | null;
  onClose: () => void;
  onNavigate: (nextIndex: number) => void;
  watermarkText?: string | null;
  renderToolbar?: (slide: LightboxSlide) => React.ReactNode;
}

export function Lightbox({
  slides,
  index,
  onClose,
  onNavigate,
  watermarkText,
  renderToolbar,
}: LightboxProps) {
  const touchStartX = useRef<number | null>(null);

  useEffect(() => {
    if (index === null) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
      if (e.key === 'ArrowRight') onNavigate((index + 1) % slides.length);
      if (e.key === 'ArrowLeft') onNavigate((index - 1 + slides.length) % slides.length);
    };
    window.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKey);
    };
  }, [index, slides.length, onClose, onNavigate]);

  if (index === null || !slides[index]) return null;
  const slide = slides[index];

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={slide.alt || 'Photograph viewer'}
      className="fixed inset-0 z-[100] flex flex-col bg-charcoal/[0.97] text-ivory"
      onTouchStart={(e) => {
        touchStartX.current = e.touches[0]?.clientX ?? null;
      }}
      onTouchEnd={(e) => {
        if (touchStartX.current === null) return;
        const delta = (e.changedTouches[0]?.clientX ?? 0) - touchStartX.current;
        if (delta > 50) onNavigate((index - 1 + slides.length) % slides.length);
        if (delta < -50) onNavigate((index + 1) % slides.length);
        touchStartX.current = null;
      }}
    >
      {/* Top bar */}
      <div className="flex items-center justify-between px-5 py-4 md:px-10">
        <div className="text-[11px] uppercase tracking-[0.2em] text-ivory/65">
          {String(index + 1).padStart(2, '0')} / {String(slides.length).padStart(2, '0')}
          {slide.meta ? ` · ${slide.meta}` : ''}
        </div>
        <div className="flex items-center gap-3">
          {renderToolbar && renderToolbar(slide)}
          <button
            type="button"
            onClick={onClose}
            className="flex h-10 w-10 items-center justify-center border border-ivory/20 text-ivory transition-colors hover:bg-ivory hover:text-charcoal"
            aria-label="Close lightbox"
          >
            <X className="h-4 w-4 stroke-[1.5]" />
          </button>
        </div>
      </div>

      {/* Main Image Area */}
      <div className="relative flex flex-1 items-center justify-center overflow-hidden px-4 pb-6 md:px-16">
        {slides.length > 1 && (
          <button
            type="button"
            onClick={() => onNavigate((index - 1 + slides.length) % slides.length)}
            className="absolute left-3 z-10 flex h-11 w-11 items-center justify-center bg-charcoal/50 text-ivory transition-colors hover:bg-ivory hover:text-charcoal md:left-6"
            aria-label="Previous photograph"
          >
            <ChevronLeft className="h-5 w-5 stroke-[1.5]" />
          </button>
        )}

        <div className="relative flex max-h-full max-w-full items-center justify-center">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={slide.src}
            alt={slide.alt}
            className="max-h-[76vh] max-w-full select-none object-contain"
          />
          {watermarkText && (
            <div className="pointer-events-none absolute inset-0 flex items-center justify-center overflow-hidden">
              <span className="-rotate-12 select-none font-serif text-4xl tracking-[0.35em] text-white/25 md:text-6xl">
                {watermarkText}
              </span>
            </div>
          )}
        </div>

        {slides.length > 1 && (
          <button
            type="button"
            onClick={() => onNavigate((index + 1) % slides.length)}
            className="absolute right-3 z-10 flex h-11 w-11 items-center justify-center bg-charcoal/50 text-ivory transition-colors hover:bg-ivory hover:text-charcoal md:right-6"
            aria-label="Next photograph"
          >
            <ChevronRight className="h-5 w-5 stroke-[1.5]" />
          </button>
        )}
      </div>

      {/* Bottom caption / extra controls */}
      {(slide.caption || slide.extra) && (
        <div className="border-t border-ivory/10 px-6 py-4 md:px-12">
          <div className="mx-auto flex max-w-5xl flex-col items-center justify-between gap-4 sm:flex-row">
            {slide.caption && (
              <p className="font-serif text-lg italic text-ivory/85">{slide.caption}</p>
            )}
            {slide.extra}
          </div>
        </div>
      )}
    </div>
  );
}

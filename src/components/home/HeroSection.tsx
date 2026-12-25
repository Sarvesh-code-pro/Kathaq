'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import type { HeroSlide } from '@/lib/types';
import { cn } from '@/lib/utils';

interface HeroSectionProps {
  slides: HeroSlide[];
  defaultHeadline: string;
  defaultSupporting: string;
}

export function HeroSection({ slides, defaultHeadline, defaultSupporting }: HeroSectionProps) {
  const [active, setActive] = useState(0);
  const [preloadOthers, setPreloadOthers] = useState(false);

  useEffect(() => {
    // Only fetch secondary hero slides after initial page paint completes
    const t = setTimeout(() => setPreloadOthers(true), 1800);
    return () => clearTimeout(t);
  }, []);

  useEffect(() => {
    if (slides.length <= 1) return;
    const timer = setInterval(() => {
      setActive((prev) => (prev + 1) % slides.length);
    }, 6500);
    return () => clearInterval(timer);
  }, [slides.length]);

  const current = slides[active];
  const headline = current?.headline || defaultHeadline || 'Life, beautifully remembered.';
  const supporting = current?.supporting_text || defaultSupporting;

  return (
    <section className="relative h-[88svh] min-h-[540px] w-full overflow-hidden bg-charcoal text-ivory">
      {slides.map((slide, idx) => {
        const shouldRenderImg = idx === 0 || idx === active || preloadOthers;
        return (
          <div
            key={slide.id || idx}
            className={cn(
              'absolute inset-0 transition-opacity duration-700',
              idx === active ? 'opacity-100' : 'pointer-events-none opacity-0'
            )}
          >
            {shouldRenderImg && (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={slide.image_url}
                alt={slide.alt}
                decoding="async"
                loading={idx === 0 ? 'eager' : 'lazy'}
                // @ts-expect-error React 18 fetchPriority attr
                fetchpriority={idx === 0 ? 'high' : 'low'}
                className="h-full w-full object-cover object-center"
              />
            )}
            <div className="absolute inset-0 bg-charcoal/35" />
          </div>
        );
      })}

      <div className="relative z-10 mx-auto flex h-full max-w-6xl flex-col items-center justify-center px-6 text-center">
        <h1 className="max-w-3xl font-serif text-[clamp(2.8rem,6.5vw,5.4rem)] font-light leading-[1.05] text-ivory">
          {headline}
        </h1>
        <p className="mt-5 max-w-lg text-sm leading-relaxed text-ivory/90 md:text-base">
          {supporting}
        </p>
        <div className="mt-8 flex flex-wrap items-center justify-center gap-4">
          <Link
            href="/portfolio"
            className="bg-ivory px-7 py-3 text-xs uppercase tracking-[0.18em] text-charcoal transition-colors hover:bg-stone"
          >
            View Portfolio
          </Link>
          <Link
            href="/contact"
            className="border border-ivory/70 px-7 py-3 text-xs uppercase tracking-[0.18em] text-ivory transition-colors hover:bg-ivory hover:text-charcoal"
          >
            Get in Touch
          </Link>
        </div>

        {slides.length > 1 && (
          <div className="absolute bottom-8 flex items-center gap-2.5">
            {slides.map((s, idx) => (
              <button
                key={s.id || idx}
                type="button"
                onClick={() => setActive(idx)}
                aria-label={`Slide ${idx + 1}`}
                className={cn(
                  'h-1.5 rounded-full transition-all',
                  idx === active ? 'w-8 bg-ivory' : 'w-2 bg-ivory/50 hover:bg-ivory/80'
                )}
              />
            ))}
          </div>
        )}
      </div>
    </section>
  );
}

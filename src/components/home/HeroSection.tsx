'use client';

import React, { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import type { HeroSlide } from '@/lib/types';
import { cn } from '@/lib/utils';
import { MagneticWrap } from '@/components/ui/Motion';

interface HeroSectionProps {
  slides: HeroSlide[];
  defaultHeadline: string;
  defaultSupporting: string;
}

export function HeroSection({ slides, defaultHeadline, defaultSupporting }: HeroSectionProps) {
  const [active, setActive] = useState(0);
  const [preloadOthers, setPreloadOthers] = useState(false);
  const parallaxRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const t = setTimeout(() => setPreloadOthers(true), 1600);
    return () => clearTimeout(t);
  }, []);

  useEffect(() => {
    if (slides.length <= 1) return;
    const timer = setInterval(() => {
      setActive((prev) => (prev + 1) % slides.length);
    }, 6800);
    return () => clearInterval(timer);
  }, [slides.length]);

  // Smooth rAF scroll parallax on hero backdrop
  useEffect(() => {
    const el = parallaxRef.current;
    if (!el) return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    let rafId = 0;
    const update = () => {
      const y = Math.min(window.scrollY * 0.28, 220);
      el.style.transform = `translate3d(0, ${y.toFixed(1)}px, 0)`;
      rafId = 0;
    };
    const onScroll = () => {
      if (!rafId) rafId = requestAnimationFrame(update);
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => {
      window.removeEventListener('scroll', onScroll);
      if (rafId) cancelAnimationFrame(rafId);
    };
  }, []);

  const current = slides[active];
  const headline = current?.headline || defaultHeadline || 'Life, beautifully remembered.';
  const supporting = current?.supporting_text || defaultSupporting;

  return (
    <section className="relative h-[92svh] min-h-[560px] w-full overflow-hidden bg-charcoal text-ivory">
      {/* Parallax backdrop with Ken Burns zoom */}
      <div ref={parallaxRef} className="absolute inset-0 will-change-transform">
        {slides.map((slide, idx) => {
          const isActive = idx === active;
          const shouldRenderImg = idx === 0 || isActive || preloadOthers;
          return (
            <div
              key={slide.id || idx}
              className={cn(
                'absolute inset-0 transition-opacity duration-[1100ms] ease-editorial',
                isActive ? 'opacity-100' : 'pointer-events-none opacity-0'
              )}
            >
              {shouldRenderImg && (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  key={`${slide.id || idx}-${isActive ? 'on' : 'off'}`}
                  src={slide.image_url}
                  alt={slide.alt}
                  decoding="async"
                  loading={idx === 0 ? 'eager' : 'lazy'}
                  // @ts-expect-error React 18 fetchPriority attr
                  fetchpriority={idx === 0 ? 'high' : 'low'}
                  className={cn(
                    'h-full w-full object-cover object-center will-change-transform',
                    isActive && 'animate-ken-burns'
                  )}
                />
              )}
              <div className="absolute inset-0 bg-gradient-to-t from-charcoal/55 via-charcoal/30 to-charcoal/25" />
            </div>
          );
        })}
      </div>

      {/* Masked editorial typography entrance */}
      <div className="relative z-10 mx-auto flex h-full max-w-6xl flex-col items-center justify-center px-6 text-center">
        <div className="overflow-hidden">
          <h1
            key={`h-${active}`}
            className="max-w-3xl font-serif text-[clamp(2.9rem,6.8vw,5.6rem)] font-light leading-[1.04] text-ivory animate-mask-rise"
          >
            {headline}
          </h1>
        </div>

        <div className="overflow-hidden">
          <p
            key={`p-${active}`}
            style={{ animationDelay: '160ms' }}
            className="mt-5 max-w-lg text-sm leading-relaxed text-ivory/90 md:text-base animate-mask-rise"
          >
            {supporting}
          </p>
        </div>

        <div
          style={{ animationDelay: '300ms' }}
          className="mt-9 flex flex-wrap items-center justify-center gap-4 animate-mask-rise"
        >
          <MagneticWrap>
            <Link
              href="/portfolio"
              className="btn-sheen inline-block bg-ivory px-7 py-3 text-xs uppercase tracking-[0.18em] text-charcoal transition-colors hover:bg-stone"
            >
              View Portfolio
            </Link>
          </MagneticWrap>
          <MagneticWrap>
            <Link
              href="/contact"
              className="btn-sheen inline-block border border-ivory/75 px-7 py-3 text-xs uppercase tracking-[0.18em] text-ivory transition-colors hover:bg-ivory hover:text-charcoal"
            >
              Get in Touch
            </Link>
          </MagneticWrap>
        </div>

        {slides.length > 1 && (
          <div className="absolute bottom-9 flex items-center gap-3">
            {slides.map((s, idx) => (
              <button
                key={s.id || idx}
                type="button"
                onClick={() => setActive(idx)}
                aria-label={`Slide ${idx + 1}`}
                className={cn(
                  'h-[2px] transition-all duration-500 ease-editorial',
                  idx === active ? 'w-12 bg-ivory' : 'w-5 bg-ivory/40 hover:bg-ivory/75'
                )}
              />
            ))}
          </div>
        )}
      </div>

      {/* Subtle animated scroll indicator */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute bottom-6 right-8 hidden flex-col items-center gap-2 md:flex"
      >
        <span className="h-10 w-[1px] origin-top bg-ivory/55 animate-float-line" />
      </div>
    </section>
  );
}

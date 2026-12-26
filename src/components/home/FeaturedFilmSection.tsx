'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { Play } from 'lucide-react';
import type { FilmRecord } from '@/lib/types';
import { FilmModal } from '@/components/ui/FilmModal';
import { ImageCurtain, Reveal } from '@/components/ui/Motion';

interface FeaturedFilmSectionProps {
  film: FilmRecord;
}

export function FeaturedFilmSection({ film }: FeaturedFilmSectionProps) {
  const [open, setOpen] = useState(false);

  return (
    <section className="mx-auto max-w-6xl px-6 py-16 md:py-24">
      <Reveal>
        <div className="mb-8 flex items-end justify-between gap-4">
          <h2 className="font-serif text-3xl font-light md:text-4xl">Featured Film</h2>
          <Link href="/films" className="editorial-link text-xs uppercase tracking-[0.16em] text-muted hover:text-charcoal">
            All Films
          </Link>
        </div>
      </Reveal>

      <ImageCurtain>
        <button
          type="button"
          onClick={() => setOpen(true)}
          data-cursor="Play Film"
          className="group relative block aspect-[16/9] w-full overflow-hidden bg-charcoal text-left"
          aria-label={`Play ${film.title}`}
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={film.thumbnail_url}
            alt={film.title}
            loading="lazy"
            decoding="async"
            className="h-full w-full object-cover opacity-90 transition-transform duration-[1100ms] ease-editorial group-hover:scale-[1.04]"
          />
          <div className="absolute inset-0 bg-charcoal/25 transition-colors duration-500 group-hover:bg-charcoal/35" />

          {/* Pulsing play ring */}
          <span className="absolute left-1/2 top-1/2 flex h-16 w-16 -translate-x-1/2 -translate-y-1/2 items-center justify-center md:h-20 md:w-20">
            <span className="absolute inset-0 rounded-full border border-ivory/70 animate-pulse-ring" />
            <span className="relative flex h-full w-full items-center justify-center rounded-full bg-ivory text-charcoal transition-transform duration-500 ease-editorial group-hover:scale-110">
              <Play className="ml-1 h-5 w-5 fill-current md:h-6 md:w-6" />
            </span>
          </span>
        </button>
      </ImageCurtain>

      <Reveal delay={120}>
        <div className="mt-4 flex flex-wrap items-baseline justify-between gap-2">
          <p className="font-serif text-2xl font-light">{film.title}</p>
          <p className="text-xs text-muted">{film.location} · {film.duration || '08:42'}</p>
        </div>
      </Reveal>

      <FilmModal
        open={open}
        title={film.title}
        subtitle={film.subtitle}
        videoUrl={film.video_url}
        provider={film.provider}
        onClose={() => setOpen(false)}
      />
    </section>
  );
}

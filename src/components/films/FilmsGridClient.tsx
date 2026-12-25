'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { Play } from 'lucide-react';
import type { FilmRecord } from '@/lib/types';
import { FilmModal } from '@/components/ui/FilmModal';

export function FilmsGridClient({ films }: { films: FilmRecord[] }) {
  const [activeFilm, setActiveFilm] = useState<FilmRecord | null>(null);

  return (
    <>
      <div className="grid grid-cols-1 gap-16 md:grid-cols-2">
        {films.map((film, idx) => (
          <article key={film.id} className={idx === 0 ? 'md:col-span-2' : ''}>
            <button
              type="button"
              onClick={() => setActiveFilm(film)}
              className="group relative block aspect-[16/9] w-full overflow-hidden bg-charcoal text-left"
              aria-label={`Play ${film.title}`}
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={film.thumbnail_url}
                alt={film.title}
                loading="lazy"
                className="img-editorial h-full w-full object-cover opacity-90 group-hover:scale-[1.03] group-hover:opacity-75"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-charcoal/70 via-transparent to-transparent" />
              <span className="absolute left-1/2 top-1/2 flex h-16 w-16 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border border-ivory/70 bg-charcoal/35 text-ivory backdrop-blur-[2px] transition-all duration-500 group-hover:scale-110 group-hover:bg-ivory group-hover:text-charcoal md:h-20 md:w-20">
                <Play className="ml-1 h-5 w-5 fill-current" />
              </span>
              <div className="absolute bottom-5 right-6 text-[11px] uppercase tracking-[0.2em] text-ivory/80">
                {film.duration || '04:00'} · {film.provider}
              </div>
            </button>
            <div className="mt-5 flex flex-col justify-between gap-3 border-b border-stone pb-5 sm:flex-row sm:items-end">
              <div>
                <p className="text-[11px] uppercase tracking-[0.2em] text-olive">
                  {film.category} · {film.location} · {film.event_date}
                </p>
                <h2 className="mt-2 font-serif text-3xl font-light md:text-4xl">
                  <Link href={`/films/${film.slug}`} className="hover:opacity-75">
                    {film.title}
                  </Link>
                </h2>
                {film.description && (
                  <p className="mt-2 max-w-2xl text-sm leading-relaxed text-muted">{film.description}</p>
                )}
              </div>
              <Link
                href={`/films/${film.slug}`}
                className="editorial-link shrink-0 text-[11px] uppercase tracking-[0.2em] text-charcoal"
              >
                Film Page
              </Link>
            </div>
          </article>
        ))}
      </div>

      <FilmModal
        open={Boolean(activeFilm)}
        title={activeFilm?.title || ''}
        subtitle={activeFilm?.subtitle}
        videoUrl={activeFilm?.video_url || ''}
        provider={activeFilm?.provider}
        onClose={() => setActiveFilm(null)}
      />
    </>
  );
}

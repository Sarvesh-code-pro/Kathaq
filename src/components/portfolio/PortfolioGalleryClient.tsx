'use client';

import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import { ArrowUpRight, Maximize2 } from 'lucide-react';
import type { PortfolioProjectRecord } from '@/lib/types';
import { Lightbox, type LightboxSlide } from '@/components/ui/Lightbox';
import { cn } from '@/lib/utils';

const CATEGORIES = [
  'All',
  'Weddings',
  'Couples',
  'Portraits',
  'Pre-wedding',
  'Events',
  'Editorial',
  'Commercial',
];

export function PortfolioGalleryClient({ projects }: { projects: PortfolioProjectRecord[] }) {
  const [selected, setSelected] = useState('All');
  const [lightboxIndex, setLightboxIndex] = useState<number | null>(null);

  const filtered = useMemo(() => {
    if (selected === 'All') return projects;
    return projects.filter((p) => p.category.toLowerCase() === selected.toLowerCase());
  }, [projects, selected]);

  const slides: LightboxSlide[] = useMemo(
    () =>
      filtered.map((p) => ({
        id: p.id,
        src: p.cover_image,
        alt: p.title,
        caption: p.subtitle || p.excerpt || undefined,
        meta: `${p.category} · ${p.location ?? ''}`,
        extra: (
          <Link
            href={`/stories/${p.slug}`}
            className="inline-flex items-center gap-2 border border-ivory/40 px-4 py-2 text-[10px] uppercase tracking-[0.2em] text-ivory hover:bg-ivory hover:text-charcoal"
          >
            View Story <ArrowUpRight className="h-3.5 w-3.5" />
          </Link>
        ),
      })),
    [filtered]
  );

  return (
    <div>
      {/* Animated underline category filters */}
      <div
        className="mb-10 flex flex-wrap items-center gap-6 border-b border-stone pb-4"
        role="tablist"
        aria-label="Filter portfolio"
      >
        {CATEGORIES.map((cat) => {
          const active = selected === cat;
          return (
            <button
              key={cat}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setSelected(cat)}
              className={cn(
                'relative pb-1 text-xs tracking-wide transition-colors duration-300',
                active ? 'font-medium text-charcoal' : 'text-muted hover:text-charcoal'
              )}
            >
              {cat}
              <span
                className={cn(
                  'absolute inset-x-0 -bottom-[17px] h-[1.5px] origin-left bg-charcoal transition-transform duration-300 ease-editorial',
                  active ? 'scale-x-100' : 'scale-x-0'
                )}
              />
            </button>
          );
        })}
      </div>

      {/* Staggered animated 3-column grid */}
      {filtered.length === 0 ? (
        <div className="py-20 text-center">
          <p className="font-serif text-2xl text-muted">No stories in this category yet.</p>
        </div>
      ) : (
        <div key={selected} className="grid grid-cols-1 gap-8 sm:grid-cols-2 lg:grid-cols-3">
          {filtered.map((project, idx) => (
            <article
              key={project.id}
              style={{ animationDelay: `${Math.min(idx, 8) * 65}ms` }}
              className="group animate-card-enter"
            >
              <div
                data-cursor="View Story"
                className="relative aspect-[4/3] overflow-hidden bg-stone/30"
              >
                <Link href={`/stories/${project.slug}`} className="block h-full w-full">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={project.cover_image}
                    alt={project.title}
                    loading="lazy"
                    decoding="async"
                    className="h-full w-full object-cover transition-transform duration-[900ms] ease-editorial group-hover:scale-[1.06]"
                  />
                </Link>
                <button
                  type="button"
                  data-cursor="Expand"
                  onClick={() => setLightboxIndex(idx)}
                  aria-label={`View ${project.title} full screen`}
                  className="absolute right-3 top-3 flex h-8 w-8 items-center justify-center bg-charcoal/70 text-ivory opacity-0 transition-all duration-300 hover:bg-charcoal group-hover:opacity-100"
                >
                  <Maximize2 className="h-3.5 w-3.5" />
                </button>
              </div>
              <div className="mt-3 flex items-baseline justify-between gap-3">
                <h2 className="font-serif text-xl font-light text-charcoal">
                  <Link href={`/stories/${project.slug}`} className="hover:opacity-75">
                    {project.title}
                  </Link>
                </h2>
                <span className="shrink-0 text-xs text-muted">{project.category}</span>
              </div>
            </article>
          ))}
        </div>
      )}

      <Lightbox
        slides={slides}
        index={lightboxIndex}
        onClose={() => setLightboxIndex(null)}
        onNavigate={(next) => setLightboxIndex(next)}
      />
    </div>
  );
}

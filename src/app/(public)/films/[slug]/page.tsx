import React from 'react';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ArrowLeft } from 'lucide-react';
import { getFilmBySlug } from '@/lib/queries';
import { getSafeVideoEmbedUrl } from '@/lib/security';

export const dynamic = 'force-dynamic';

export default async function FilmDetailPage({ params }: { params: { slug: string } }) {
  const film = await getFilmBySlug(params.slug);
  if (!film) notFound();
  const embedUrl = getSafeVideoEmbedUrl(film.video_url, film.provider);

  return (
    <div className="min-h-screen bg-charcoal pb-28 pt-32 text-ivory md:pt-40">
      <div className="mx-auto max-w-6xl px-6 md:px-12">
        <Link
          href="/films"
          className="inline-flex items-center gap-2 text-[11px] uppercase tracking-[0.2em] text-ivory/70 hover:text-ivory"
        >
          <ArrowLeft className="h-3.5 w-3.5" /> Back to Films
        </Link>

        <div className="mt-10">
          <p className="text-[11px] uppercase tracking-[0.22em] text-ivory/60">
            {film.category} · {film.location} · {film.event_date} · {film.duration}
          </p>
          <h1 className="mt-3 font-serif text-5xl font-light md:text-6xl">{film.title}</h1>
          {film.subtitle && (
            <p className="mt-2 font-serif text-2xl italic text-ivory/75">{film.subtitle}</p>
          )}
        </div>

        <div className="mt-12 aspect-video w-full overflow-hidden bg-black">
          {embedUrl ? (
            <iframe
              src={embedUrl.replace('autoplay=1', 'autoplay=0')}
              title={film.title}
              className="h-full w-full"
              allow="fullscreen; picture-in-picture"
              allowFullScreen
            />
          ) : (
            <div className="flex h-full items-center justify-center text-sm text-ivory/60">
              External embed unavailable.
            </div>
          )}
        </div>

        {film.description && (
          <p className="mt-10 max-w-3xl text-base leading-relaxed text-ivory/80">
            {film.description}
          </p>
        )}
      </div>
    </div>
  );
}

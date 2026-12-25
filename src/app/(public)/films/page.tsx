import React from 'react';
import type { Metadata } from 'next';
import { getPublishedFilms } from '@/lib/queries';
import { FilmsGridClient } from '@/components/films/FilmsGridClient';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Films',
  description: 'Cinematic wedding and editorial short films by Kathaq.',
};

export default async function FilmsPage() {
  const films = await getPublishedFilms();

  return (
    <div className="bg-ivory pb-24 pt-28 md:pt-32">
      <div className="mx-auto max-w-6xl px-6">
        <div className="mb-10">
          <h1 className="font-serif text-4xl font-light md:text-5xl">Films</h1>
          <p className="mt-2 max-w-lg text-sm text-muted">
            Wedding and editorial short films available on YouTube and Vimeo.
          </p>
        </div>

        <FilmsGridClient films={films} />
      </div>
    </div>
  );
}

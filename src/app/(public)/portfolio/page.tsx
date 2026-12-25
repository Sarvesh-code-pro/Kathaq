import React from 'react';
import type { Metadata } from 'next';
import { getPublishedProjects } from '@/lib/queries';
import { PortfolioGalleryClient } from '@/components/portfolio/PortfolioGalleryClient';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Portfolio',
  description: 'Explore weddings, pre-weddings, couples, portraits, events, and commercial stories by Kathaq.',
};

export default async function PortfolioPage() {
  const projects = await getPublishedProjects();

  return (
    <div className="bg-ivory pb-24 pt-28 md:pt-32">
      <div className="mx-auto max-w-6xl px-6">
        <div className="mb-10">
          <h1 className="font-serif text-4xl font-light md:text-5xl">Portfolio</h1>
          <p className="mt-2 max-w-lg text-sm text-muted">
            Selected weddings, portraits, and commercial commissions.
          </p>
        </div>

        <PortfolioGalleryClient projects={projects} />
      </div>
    </div>
  );
}

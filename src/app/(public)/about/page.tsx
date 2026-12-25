import React from 'react';
import Link from 'next/link';
import type { Metadata } from 'next';
import { getWebsiteSettings } from '@/lib/queries';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'About',
  description: 'Meet the photographers and filmmakers behind Kathaq.',
};

export default async function AboutPage() {
  const { about, brand } = await getWebsiteSettings();

  return (
    <div className="bg-ivory pb-24 pt-28 md:pt-32">
      <div className="mx-auto max-w-6xl px-6 space-y-20">
        <div className="grid grid-cols-1 items-center gap-12 md:grid-cols-2">
          <div className="aspect-[4/5] overflow-hidden bg-stone/30">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={about.portrait_image || '/images/studio-photographer.jpg'}
              alt={about.lead_name}
              className="h-full w-full object-cover"
            />
          </div>
          <div>
            <p className="text-xs uppercase tracking-[0.18em] text-olive">About {brand.name}</p>
            <h1 className="mt-3 font-serif text-4xl font-light leading-tight md:text-5xl">
              {about.philosophy_title}
            </h1>
            <p className="mt-5 text-sm leading-relaxed text-muted md:text-[15px]">
              {about.philosophy_body}
            </p>
            <p className="mt-4 text-sm leading-relaxed text-muted">{about.biography}</p>
          </div>
        </div>

        {/* Simple 4-step process */}
        <section className="border-t border-stone pt-14">
          <h2 className="mb-10 font-serif text-3xl font-light">How We Work</h2>
          <div className="grid grid-cols-1 gap-8 sm:grid-cols-2 lg:grid-cols-4">
            {about.approach_steps.map((s) => (
              <div key={s.step}>
                <p className="text-xs text-olive">{s.step}</p>
                <h3 className="mt-2 font-serif text-2xl font-light">{s.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-muted">{s.body}</p>
              </div>
            ))}
          </div>
        </section>

        {/* Simple Team row */}
        <section className="border-t border-stone pt-14">
          <h2 className="mb-10 font-serif text-3xl font-light">The Team</h2>
          <div className="grid grid-cols-1 gap-8 md:grid-cols-3">
            {about.team.map((member) => (
              <div key={member.name}>
                <div className="aspect-[4/5] overflow-hidden bg-stone/30">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={member.image} alt={member.name} loading="lazy" className="h-full w-full object-cover" />
                </div>
                <h3 className="mt-4 font-serif text-2xl font-light">{member.name}</h3>
                <p className="text-xs text-olive">{member.role}</p>
                <p className="mt-2 text-sm text-muted">{member.bio}</p>
              </div>
            ))}
          </div>
        </section>

        <div className="text-center">
          <Link
            href="/contact"
            className="inline-block bg-charcoal px-8 py-3.5 text-xs uppercase tracking-[0.18em] text-ivory hover:bg-olive"
          >
            Get in Touch
          </Link>
        </div>
      </div>
    </div>
  );
}

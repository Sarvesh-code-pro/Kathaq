import React from 'react';
import Link from 'next/link';
import type { Metadata } from 'next';
import { getWebsiteSettings } from '@/lib/queries';
import { ImageCurtain, MagneticWrap, Reveal } from '@/components/ui/Motion';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'About',
  description: 'Meet the photographers and filmmakers behind Kathaq.',
};

export default async function AboutPage() {
  const { about, brand } = await getWebsiteSettings();

  return (
    <div className="bg-ivory pb-24 pt-28 md:pt-32">
      <div className="mx-auto max-w-6xl space-y-20 px-6">
        <div className="grid grid-cols-1 items-center gap-12 md:grid-cols-2">
          <ImageCurtain direction="left" className="aspect-[4/5] bg-stone/30">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={about.portrait_image || '/images/studio-photographer.jpg'}
              alt={about.lead_name}
              className="h-full w-full object-cover"
            />
          </ImageCurtain>
          <Reveal variant="right" delay={120}>
            <p className="text-xs uppercase tracking-[0.18em] text-olive">About {brand.name}</p>
            <h1 className="mt-3 font-serif text-4xl font-light leading-tight md:text-5xl">
              {about.philosophy_title}
            </h1>
            <p className="mt-5 text-sm leading-relaxed text-muted md:text-[15px]">
              {about.philosophy_body}
            </p>
            <p className="mt-4 text-sm leading-relaxed text-muted">{about.biography}</p>
          </Reveal>
        </div>

        <section className="border-t border-stone pt-14">
          <Reveal>
            <h2 className="mb-10 font-serif text-3xl font-light">How We Work</h2>
          </Reveal>
          <div className="grid grid-cols-1 gap-8 sm:grid-cols-2 lg:grid-cols-4">
            {about.approach_steps.map((s, idx) => (
              <Reveal key={s.step} delay={idx * 90}>
                <p className="text-xs text-olive">{s.step}</p>
                <h3 className="mt-2 font-serif text-2xl font-light">{s.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-muted">{s.body}</p>
              </Reveal>
            ))}
          </div>
        </section>

        <section className="border-t border-stone pt-14">
          <Reveal>
            <h2 className="mb-10 font-serif text-3xl font-light">The Team</h2>
          </Reveal>
          <div className="grid grid-cols-1 gap-8 md:grid-cols-3">
            {about.team.map((member, idx) => (
              <div key={member.name}>
                <ImageCurtain delay={idx * 110} className="aspect-[4/5] bg-stone/30">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={member.image} alt={member.name} loading="lazy" decoding="async" className="h-full w-full object-cover" />
                </ImageCurtain>
                <Reveal delay={idx * 110 + 80}>
                  <h3 className="mt-4 font-serif text-2xl font-light">{member.name}</h3>
                  <p className="text-xs text-olive">{member.role}</p>
                  <p className="mt-2 text-sm text-muted">{member.bio}</p>
                </Reveal>
              </div>
            ))}
          </div>
        </section>

        <div className="text-center">
          <MagneticWrap>
            <Link
              href="/contact"
              className="btn-sheen inline-block bg-charcoal px-8 py-3.5 text-xs uppercase tracking-[0.18em] text-ivory hover:bg-olive"
            >
              Get in Touch
            </Link>
          </MagneticWrap>
        </div>
      </div>
    </div>
  );
}

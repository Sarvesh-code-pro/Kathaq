import React from 'react';
import Link from 'next/link';
import type { Metadata } from 'next';
import { getPublishedServices } from '@/lib/queries';
import { ServiceFaqAccordion } from '@/components/services/ServiceFaqAccordion';
import { ImageCurtain, MagneticWrap, Reveal } from '@/components/ui/Motion';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Services',
  description: 'Wedding, pre-wedding, engagement, filmmaking, portrait, event, and commercial photography.',
};

export default async function ServicesPage() {
  const services = await getPublishedServices();

  return (
    <div className="bg-ivory pb-24 pt-28 md:pt-32">
      <div className="mx-auto max-w-6xl px-6">
        <Reveal>
          <div className="mb-14 max-w-xl">
            <h1 className="font-serif text-4xl font-light md:text-5xl">Services</h1>
            <p className="mt-2 text-sm text-muted">
              Tailored photography and filmmaking commissions. Custom quotations provided upon enquiry.
            </p>
          </div>
        </Reveal>

        <div className="divide-y divide-stone border-t border-stone">
          {services.map((service) => (
            <section
              id={service.slug}
              key={service.id}
              className="grid scroll-mt-24 grid-cols-1 items-start gap-10 py-12 md:grid-cols-2"
            >
              <ImageCurtain className="aspect-[4/3] w-full bg-stone/30">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={service.cover_image || '/images/hero-1.jpg'}
                  alt={service.title}
                  loading="lazy"
                  decoding="async"
                  className="h-full w-full object-cover"
                />
              </ImageCurtain>

              <Reveal delay={100}>
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <h2 className="font-serif text-3xl font-light">{service.title}</h2>
                  {service.starting_price && (
                    <span className="text-xs text-olive">
                      From ${service.starting_price.toLocaleString()}
                    </span>
                  )}
                </div>
                <p className="mt-3 text-sm leading-relaxed text-muted">{service.description}</p>

                {service.inclusions.length > 0 && (
                  <ul className="mt-5 list-disc space-y-1.5 pl-4 text-sm text-charcoal/85">
                    {service.inclusions.map((inc) => (
                      <li key={inc}>{inc}</li>
                    ))}
                  </ul>
                )}

                <ServiceFaqAccordion faqs={service.faqs} />

                <MagneticWrap className="mt-6">
                  <Link
                    href={`/contact?service=${encodeURIComponent(service.title)}`}
                    className="btn-sheen inline-block bg-charcoal px-6 py-3 text-xs uppercase tracking-[0.18em] text-ivory hover:bg-olive"
                  >
                    Request a Quote
                  </Link>
                </MagneticWrap>
              </Reveal>
            </section>
          ))}
        </div>
      </div>
    </div>
  );
}

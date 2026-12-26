import React from 'react';
import Link from 'next/link';
import { ArrowRight } from 'lucide-react';
import {
  getPublishedFilms,
  getPublishedProjects,
  getPublishedServices,
  getPublishedTestimonials,
  getWebsiteSettings,
} from '@/lib/queries';
import { HeroSection } from '@/components/home/HeroSection';
import { FeaturedFilmSection } from '@/components/home/FeaturedFilmSection';
import { ImageCurtain, MagneticWrap, ParallaxFrame, Reveal } from '@/components/ui/Motion';

export const dynamic = 'force-dynamic';

export default async function HomePage() {
  const [settings, projects, services, films, testimonials] = await Promise.all([
    getWebsiteSettings(),
    getPublishedProjects(),
    getPublishedServices(),
    getPublishedFilms(),
    getPublishedTestimonials(),
  ]);

  const featuredFilm = films.find((f) => f.is_featured) ?? films[0];
  const selectedProjects = projects.slice(0, 6);
  const featuredQuote = testimonials[0];
  const { brand, about, hero_slides } = settings;

  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'ProfessionalService',
    name: brand.name,
    description: settings.seo.default_description,
    address: settings.contact.address,
    email: settings.contact.email,
    telephone: settings.contact.phone,
    image: settings.seo.og_image,
  };

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />

      {/* 1. CINEMATIC HERO */}
      <HeroSection
        slides={hero_slides}
        defaultHeadline={brand.hero_headline}
        defaultSupporting={brand.hero_supporting_text}
      />

      {/* 2. SELECTED WORK — CURTAIN-REVEALED 2-COLUMN GRID */}
      <section className="mx-auto max-w-6xl px-6 py-16 md:py-24">
        <Reveal>
          <div className="mb-10 flex items-end justify-between gap-4">
            <h2 className="font-serif text-3xl font-light md:text-4xl">Selected Work</h2>
            <Link
              href="/portfolio"
              className="editorial-link text-xs uppercase tracking-[0.16em] text-muted hover:text-charcoal"
            >
              View All
            </Link>
          </div>
        </Reveal>

        <div className="grid grid-cols-1 gap-x-8 gap-y-12 md:grid-cols-2">
          {selectedProjects.map((project, idx) => (
            <Link
              key={project.id}
              href={`/stories/${project.slug}`}
              data-cursor="View Story"
              className="group block"
            >
              <ImageCurtain delay={(idx % 2) * 110} className="aspect-[4/3] w-full bg-stone/30">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={project.cover_image}
                  alt={project.title}
                  loading="lazy"
                  decoding="async"
                  className="h-full w-full object-cover transition-transform duration-[900ms] ease-editorial group-hover:scale-[1.05]"
                />
              </ImageCurtain>
              <Reveal delay={(idx % 2) * 110 + 90}>
                <div className="mt-3 flex items-baseline justify-between gap-4">
                  <h3 className="font-serif text-2xl font-light text-charcoal transition-opacity group-hover:opacity-70">
                    {project.title}
                  </h3>
                  <span className="shrink-0 text-xs text-muted">
                    {project.category} · {project.location}
                  </span>
                </div>
              </Reveal>
            </Link>
          ))}
        </div>
      </section>

      {/* 3. ABOUT — 50/50 PARALLAX SPLIT */}
      <section className="border-t border-stone bg-surface">
        <div className="mx-auto grid max-w-6xl grid-cols-1 items-center gap-12 px-6 py-16 md:grid-cols-2 md:py-24">
          <ImageCurtain direction="left">
            <ParallaxFrame speed={20} className="aspect-[4/5] w-full bg-stone/30">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={about.portrait_image || '/images/studio-photographer.jpg'}
                alt={about.lead_name}
                loading="lazy"
                decoding="async"
                className="h-full w-full object-cover"
              />
            </ParallaxFrame>
          </ImageCurtain>

          <Reveal variant="right" delay={120}>
            <p className="text-xs uppercase tracking-[0.2em] text-olive">The Studio</p>
            <h2 className="mt-3 font-serif text-3xl font-light leading-snug md:text-4xl">
              {about.philosophy_title}
            </h2>
            <p className="mt-5 text-sm leading-relaxed text-muted md:text-[15px]">
              {about.philosophy_body}
            </p>
            <Link
              href="/about"
              className="editorial-link mt-8 text-xs uppercase tracking-[0.18em] text-charcoal hover:text-olive"
            >
              About {brand.name} <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </Reveal>
        </div>
      </section>

      {/* 4. FEATURED FILM & STAGGERED SERVICES LIST */}
      {featuredFilm && <FeaturedFilmSection film={featuredFilm} />}

      <section className="border-t border-stone bg-surface">
        <div className="mx-auto max-w-6xl px-6 py-16 md:py-24">
          <Reveal>
            <div className="mb-10 flex items-end justify-between gap-4">
              <h2 className="font-serif text-3xl font-light md:text-4xl">Services</h2>
              <Link
                href="/services"
                className="editorial-link text-xs uppercase tracking-[0.16em] text-muted hover:text-charcoal"
              >
                Details & FAQs
              </Link>
            </div>
          </Reveal>

          <div className="divide-y divide-stone border-y border-stone">
            {services.map((service, idx) => (
              <Reveal key={service.id} delay={idx * 55}>
                <Link
                  href={`/services#${service.slug}`}
                  className="group flex flex-col justify-between gap-2 py-5 transition-all duration-300 ease-editorial hover:bg-ivory/70 sm:flex-row sm:items-center sm:px-4"
                >
                  <div>
                    <h3 className="font-serif text-2xl font-light text-charcoal transition-transform duration-300 ease-editorial group-hover:translate-x-1.5">
                      {service.title}
                    </h3>
                    <p className="text-xs text-muted">{service.tagline}</p>
                  </div>
                  <div className="flex items-center gap-5 text-xs text-muted">
                    {service.starting_price && (
                      <span>From ${service.starting_price.toLocaleString()}</span>
                    )}
                    <ArrowRight className="h-4 w-4 text-charcoal transition-transform duration-300 ease-editorial group-hover:translate-x-1.5" />
                  </div>
                </Link>
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      {/* 5. TESTIMONIAL + MAGNETIC CALL TO ACTION */}
      {featuredQuote && (
        <section className="mx-auto max-w-3xl px-6 py-16 text-center md:py-24">
          <Reveal variant="fade">
            <blockquote className="font-serif text-2xl font-light italic leading-relaxed text-charcoal md:text-3xl">
              “{featuredQuote.quote}”
            </blockquote>
            <p className="mt-5 text-xs uppercase tracking-[0.18em] text-muted">
              {featuredQuote.client_name} · {featuredQuote.location}
              {featuredQuote.is_demo ? ' (Demo)' : ''}
            </p>
          </Reveal>
        </section>
      )}

      <section className="bg-charcoal py-20 text-center text-ivory md:py-28">
        <div className="mx-auto max-w-2xl px-6">
          <Reveal>
            <h2 className="font-serif text-4xl font-light leading-tight md:text-5xl">
              {brand.final_cta_headline || "Let's create something worth remembering."}
            </h2>
            <p className="mt-4 text-sm text-ivory/75">
              {brand.final_cta_text}
            </p>
            <div className="mt-9 flex flex-wrap items-center justify-center gap-4">
              <MagneticWrap>
                <Link
                  href="/contact"
                  className="btn-sheen inline-block bg-ivory px-8 py-3.5 text-xs uppercase tracking-[0.18em] text-charcoal transition-colors hover:bg-stone"
                >
                  Get in Touch
                </Link>
              </MagneticWrap>
              <MagneticWrap>
                <Link
                  href="/gallery/elena-and-matteo-2026"
                  className="btn-sheen inline-block border border-ivory/40 px-8 py-3.5 text-xs uppercase tracking-[0.18em] text-ivory transition-colors hover:border-ivory"
                >
                  Client Gallery
                </Link>
              </MagneticWrap>
            </div>
          </Reveal>
        </div>
      </section>
    </>
  );
}

import React from 'react';
import Link from 'next/link';
import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { ArrowLeft } from 'lucide-react';
import { getProjectBySlug, getPublishedProjects } from '@/lib/queries';
import { getSession } from '@/lib/auth';

export const dynamic = 'force-dynamic';

export async function generateMetadata({ params }: { params: { slug: string } }): Promise<Metadata> {
  const project = await getProjectBySlug(params.slug, true);
  if (!project) return { title: 'Story Not Found' };
  return {
    title: project.seo_title || project.title,
    description: project.seo_description || project.excerpt || project.story_intro?.slice(0, 155),
    openGraph: { images: [project.cover_image] },
  };
}

export default async function StoryDetailPage({
  params,
  searchParams,
}: {
  params: { slug: string };
  searchParams: { preview?: string };
}) {
  const staff = getSession();
  const project = await getProjectBySlug(params.slug, Boolean(staff && searchParams.preview === '1'));
  if (!project) notFound();

  const related = (await getPublishedProjects()).filter((p) => p.id !== project.id).slice(0, 3);
  const media = project.media ?? [];

  return (
    <article className="bg-ivory pb-24 pt-28 md:pt-32">
      {project.status === 'draft' && (
        <div className="fixed bottom-4 left-1/2 z-50 -translate-x-1/2 bg-charcoal px-5 py-2 text-xs text-ivory">
          Draft Preview
        </div>
      )}

      <div className="mx-auto max-w-5xl px-6">
        <Link href="/portfolio" className="inline-flex items-center gap-2 text-xs text-muted hover:text-charcoal">
          <ArrowLeft className="h-3.5 w-3.5" /> Back to Portfolio
        </Link>

        <header className="mt-8 text-center">
          <p className="text-xs uppercase tracking-[0.18em] text-olive">
            {project.category} · {project.location} {project.event_date ? `· ${project.event_date}` : ''}
          </p>
          <h1 className="mt-3 font-serif text-4xl font-light md:text-6xl">{project.title}</h1>
          {project.story_intro && (
            <p className="mx-auto mt-5 max-w-2xl text-sm leading-relaxed text-muted md:text-base">
              {project.story_intro}
            </p>
          )}
        </header>

        {/* Clean cover image */}
        <div className="mt-10 aspect-[16/10] w-full overflow-hidden bg-stone/30">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={project.cover_image} alt={project.title} className="h-full w-full object-cover" />
        </div>

        {/* Simple, even photo stack */}
        <div className="mt-10 space-y-10">
          {media.map((plate, idx) => {
            const text = project.editorial_body[idx];
            return (
              <div key={plate.id} className="space-y-6">
                {text && (
                  <div className="mx-auto max-w-2xl py-4 text-center">
                    <h2 className="font-serif text-2xl font-light">{text.heading}</h2>
                    <p className="mt-2 text-sm leading-relaxed text-muted">{text.body}</p>
                  </div>
                )}
                <figure>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={plate.image_url}
                    alt={plate.alt_text || project.title}
                    loading="lazy"
                    className="w-full object-cover"
                  />
                  {plate.caption && (
                    <figcaption className="mt-2 text-center text-xs text-muted">{plate.caption}</figcaption>
                  )}
                </figure>
              </div>
            );
          })}
        </div>

        {/* Related stories */}
        <div className="mt-20 border-t border-stone pt-12">
          <h2 className="mb-8 font-serif text-3xl font-light">More Stories</h2>
          <div className="grid grid-cols-1 gap-6 sm:grid-cols-3">
            {related.map((item) => (
              <Link key={item.id} href={`/stories/${item.slug}`} className="group block">
                <div className="aspect-[4/3] overflow-hidden bg-stone/30">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={item.cover_image}
                    alt={item.title}
                    loading="lazy"
                    className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-[1.03]"
                  />
                </div>
                <p className="mt-2.5 font-serif text-xl font-light">{item.title}</p>
                <p className="text-xs text-muted">{item.category}</p>
              </Link>
            ))}
          </div>
        </div>

        <div className="mt-16 text-center">
          <Link
            href={`/contact?service=${encodeURIComponent(project.category)}`}
            className="inline-block bg-charcoal px-8 py-3.5 text-xs uppercase tracking-[0.18em] text-ivory hover:bg-olive"
          >
            Inquire About Your Date
          </Link>
        </div>
      </div>
    </article>
  );
}

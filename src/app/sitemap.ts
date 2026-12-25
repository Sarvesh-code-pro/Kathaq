import type { MetadataRoute } from 'next';
import { getPublishedFilms, getPublishedProjects } from '@/lib/queries';

export const dynamic = 'force-dynamic';

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const baseUrl = process.env.NEXT_PUBLIC_SITE_URL || 'http://localhost:3000';
  const [projects, films] = await Promise.all([getPublishedProjects(), getPublishedFilms()]);

  const staticRoutes: MetadataRoute.Sitemap = [
    { url: `${baseUrl}/`, changeFrequency: 'weekly', priority: 1 },
    { url: `${baseUrl}/portfolio`, changeFrequency: 'weekly', priority: 0.9 },
    { url: `${baseUrl}/films`, changeFrequency: 'monthly', priority: 0.8 },
    { url: `${baseUrl}/about`, changeFrequency: 'monthly', priority: 0.7 },
    { url: `${baseUrl}/services`, changeFrequency: 'monthly', priority: 0.8 },
    { url: `${baseUrl}/contact`, changeFrequency: 'monthly', priority: 0.8 },
  ];

  const storyRoutes: MetadataRoute.Sitemap = projects.map((p) => ({
    url: `${baseUrl}/stories/${p.slug}`,
    changeFrequency: 'monthly',
    priority: 0.85,
  }));

  const filmRoutes: MetadataRoute.Sitemap = films.map((f) => ({
    url: `${baseUrl}/films/${f.slug}`,
    changeFrequency: 'monthly',
    priority: 0.75,
  }));

  return [...staticRoutes, ...storyRoutes, ...filmRoutes];
}

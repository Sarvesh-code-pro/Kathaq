import { getDb, queryAll, queryOne, safeJsonParse } from './db';
import type {
  ClientGalleryRecord,
  FilmRecord,
  PortfolioProjectRecord,
  ProjectMediaRecord,
  ServiceFaq,
  ServiceRecord,
  StudioAboutSettings,
  StudioBrandSettings,
  StudioContactSettings,
  StudioSeoSettings,
  TestimonialRecord,
  HeroSlide,
  WebsiteSettingsBundle,
  EditorialSection,
} from './types';

// Ultra-fast in-memory read cache (invalidated instantly on any CMS write)
const CACHE_TTL_MS = 30_000;
const memCache = new Map<string, { ts: number; data: unknown }>();

function getCached<T>(key: string): T | null {
  const entry = memCache.get(key);
  if (!entry) return null;
  if (Date.now() - entry.ts > CACHE_TTL_MS) {
    memCache.delete(key);
    return null;
  }
  return entry.data as T;
}

function setCached<T>(key: string, data: T): T {
  memCache.set(key, { ts: Date.now(), data });
  return data;
}

export function invalidatePublicCache(): void {
  memCache.clear();
}

export async function getWebsiteSettings(): Promise<WebsiteSettingsBundle> {
  const cached = getCached<WebsiteSettingsBundle>('settings');
  if (cached) return cached;

  const db = await getDb();
  const rows = queryAll<{ key: string; value: string }>(db, 'SELECT key, value FROM website_settings');
  const map: Record<string, unknown> = {};
  for (const r of rows) {
    map[r.key] = safeJsonParse(r.value, {});
  }
  return setCached('settings', {
    brand: map.brand as StudioBrandSettings,
    hero_slides: (map.hero_slides as HeroSlide[]) ?? [],
    about: map.about as StudioAboutSettings,
    contact: map.contact as StudioContactSettings,
    seo: map.seo as StudioSeoSettings,
  });
}

export async function getPublishedServices(): Promise<ServiceRecord[]> {
  const cached = getCached<ServiceRecord[]>('services_pub');
  if (cached) return cached;

  const db = await getDb();
  const rows = queryAll<Record<string, unknown>>(
    db,
    `SELECT * FROM services WHERE status = 'published' ORDER BY sort_order ASC, id ASC`
  );
  return setCached(
    'services_pub',
    rows.map((r) => ({
      ...(r as unknown as ServiceRecord),
      inclusions: safeJsonParse<string[]>(r.inclusions, []),
      faqs: safeJsonParse<ServiceFaq[]>(r.faqs, []),
    }))
  );
}

export async function getAllServices(): Promise<ServiceRecord[]> {
  const db = await getDb();
  const rows = queryAll<Record<string, unknown>>(
    db,
    `SELECT * FROM services ORDER BY sort_order ASC, id ASC`
  );
  return rows.map((r) => ({
    ...(r as unknown as ServiceRecord),
    inclusions: safeJsonParse<string[]>(r.inclusions, []),
    faqs: safeJsonParse<ServiceFaq[]>(r.faqs, []),
  }));
}

function hydrateProject(r: Record<string, unknown>): PortfolioProjectRecord {
  return {
    ...(r as unknown as PortfolioProjectRecord),
    is_featured: Boolean(r.is_featured),
    editorial_body: safeJsonParse<EditorialSection[]>(r.editorial_body, []),
    tags: safeJsonParse<string[]>(r.tags, []),
  };
}

export async function getPublishedProjects(options?: {
  featuredOnly?: boolean;
  category?: string;
}): Promise<PortfolioProjectRecord[]> {
  const cacheKey = `projects_${options?.featuredOnly ? 'f' : 'a'}_${options?.category || 'all'}`;
  const cached = getCached<PortfolioProjectRecord[]>(cacheKey);
  if (cached) return cached;

  const db = await getDb();
  let sql = `SELECT * FROM portfolio_projects WHERE status = 'published'`;
  const params: (string | number | null)[] = [];
  if (options?.featuredOnly) {
    sql += ' AND is_featured = 1';
  }
  if (options?.category && options.category !== 'All') {
    sql += ' AND LOWER(category) = LOWER(?)';
    params.push(options.category);
  }
  sql += ' ORDER BY sort_order ASC, id DESC';
  return setCached(cacheKey, queryAll<Record<string, unknown>>(db, sql, params).map(hydrateProject));
}

export async function getAllProjects(): Promise<PortfolioProjectRecord[]> {
  const db = await getDb();
  return queryAll<Record<string, unknown>>(
    db,
    `SELECT * FROM portfolio_projects ORDER BY sort_order ASC, id DESC`
  ).map(hydrateProject);
}

export async function getProjectBySlug(
  slug: string,
  includeDraft = false
): Promise<PortfolioProjectRecord | null> {
  const cacheKey = `project_${slug}_${includeDraft ? 'd' : 'p'}`;
  if (!includeDraft) {
    const cached = getCached<PortfolioProjectRecord | null>(cacheKey);
    if (cached !== null) return cached;
  }

  const db = await getDb();
  const row = queryOne<Record<string, unknown>>(
    db,
    includeDraft
      ? `SELECT * FROM portfolio_projects WHERE slug = ?`
      : `SELECT * FROM portfolio_projects WHERE slug = ? AND status = 'published'`,
    [slug]
  );
  if (!row) return null;
  const project = hydrateProject(row);
  const media = queryAll<Record<string, unknown>>(
    db,
    `SELECT * FROM project_media WHERE project_id = ? ORDER BY sort_order ASC, id ASC`,
    [project.id]
  ).map((m) => ({
    ...(m as unknown as ProjectMediaRecord),
    ai_tags: safeJsonParse<string[]>(m.ai_tags, []),
  }));
  const result = { ...project, media };
  if (!includeDraft) setCached(cacheKey, result);
  return result;
}

export async function getPublishedFilms(featuredOnly = false): Promise<FilmRecord[]> {
  const cacheKey = `films_${featuredOnly ? 'f' : 'a'}`;
  const cached = getCached<FilmRecord[]>(cacheKey);
  if (cached) return cached;

  const db = await getDb();
  const rows = queryAll<Record<string, unknown>>(
    db,
    featuredOnly
      ? `SELECT * FROM films WHERE status = 'published' AND is_featured = 1 ORDER BY sort_order ASC, id DESC`
      : `SELECT * FROM films WHERE status = 'published' ORDER BY sort_order ASC, id DESC`
  );
  return setCached(
    cacheKey,
    rows.map((r) => ({ ...(r as unknown as FilmRecord), is_featured: Boolean(r.is_featured) }))
  );
}

export async function getFilmBySlug(slug: string, includeDraft = false): Promise<FilmRecord | null> {
  const db = await getDb();
  const row = queryOne<Record<string, unknown>>(
    db,
    includeDraft ? `SELECT * FROM films WHERE slug = ?` : `SELECT * FROM films WHERE slug = ? AND status = 'published'`,
    [slug]
  );
  if (!row) return null;
  return { ...(row as unknown as FilmRecord), is_featured: Boolean(row.is_featured) };
}

export async function getPublishedTestimonials(): Promise<TestimonialRecord[]> {
  const cached = getCached<TestimonialRecord[]>('testimonials_pub');
  if (cached) return cached;

  const db = await getDb();
  return setCached(
    'testimonials_pub',
    queryAll<Record<string, unknown>>(
      db,
      `SELECT * FROM testimonials WHERE status = 'published' ORDER BY sort_order ASC, id ASC`
    ).map((r) => ({ ...(r as unknown as TestimonialRecord), is_demo: Boolean(r.is_demo) }))
  );
}

export async function getAllGalleriesAdmin(): Promise<ClientGalleryRecord[]> {
  const db = await getDb();
  const rows = queryAll<Record<string, unknown>>(
    db,
    `SELECT g.*,
      (SELECT COUNT(*) FROM photographs p WHERE p.gallery_id = g.id) AS photo_count,
      (SELECT COUNT(*) FROM favourites f WHERE f.gallery_id = g.id) AS favourite_count,
      (SELECT COUNT(*) FROM photograph_selections s WHERE s.gallery_id = g.id) AS selection_count
     FROM client_galleries g
     ORDER BY g.created_at DESC`
  );
  return rows.map((r) => ({
    ...(r as unknown as ClientGalleryRecord),
    has_password: Boolean(r.password_hash),
    allow_downloads: Boolean(r.allow_downloads),
    allow_album_downloads: Boolean(r.allow_album_downloads),
    watermark_enabled: Boolean(r.watermark_enabled),
    selection_submitted: Boolean(r.selection_submitted),
  }));
}

import { getSupabaseAdminClient } from './supabase/server';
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

// Keep zero stale cache on serverless Vercel so every edit shows instantly everywhere
const CACHE_TTL_MS = process.env.VERCEL ? 0 : 10_000;
const memCache = new Map<string, { ts: number; data: unknown }>();

function getCached<T>(key: string): T | null {
  if (CACHE_TTL_MS <= 0) return null;
  const entry = memCache.get(key);
  if (!entry) return null;
  if (Date.now() - entry.ts > CACHE_TTL_MS) {
    memCache.delete(key);
    return null;
  }
  return entry.data as T;
}

function setCached<T>(key: string, data: T): T {
  if (CACHE_TTL_MS > 0) memCache.set(key, { ts: Date.now(), data });
  return data;
}

export function invalidatePublicCache(): void {
  memCache.clear();
}

const DEFAULT_SETTINGS: WebsiteSettingsBundle = {
  brand: {
    name: 'Kathaq',
    tagline: 'Photography & Films',
    logo_text: 'KATHAQ',
    logo_url: '',
    colors: { ivory: '#F5F2EB', charcoal: '#202420', olive: '#747D64', stone: '#D8D2C8', surface: '#FFFFFF' },
    hero_headline: 'Life, beautifully remembered.',
    hero_supporting_text: 'Unscripted weddings, quiet portraits, and timeless cinema.',
    final_cta_headline: "Let's create something worth remembering.",
    final_cta_text: 'Tell us about your celebration.',
  },
  hero_slides: [],
  about: {
    lead_name: 'Clara Moreau',
    lead_role: 'Founder',
    portrait_image: '/images/studio-photographer.jpg',
    bts_image: '/images/bts-studio.jpg',
    philosophy_title: 'Quiet observation over staged perfection.',
    philosophy_body: '',
    biography: '',
    approach_steps: [],
    team: [],
  },
  contact: {
    email: 'studio@kathaq.com',
    phone: '+44 20 7946 0821',
    whatsapp: '442079460821',
    address: 'Florence · By Appointment',
    hours: 'Tue – Sat',
    instagram: '',
    vimeo: '',
    pinterest: '',
  },
  seo: {
    site_title: 'Kathaq — Photography & Films',
    title_template: '%s · Kathaq',
    default_description: 'Editorial photography studio and private client galleries.',
    og_image: '/images/hero-1.jpg',
  },
};

export async function getWebsiteSettings(): Promise<WebsiteSettingsBundle> {
  const cached = getCached<WebsiteSettingsBundle>('settings');
  if (cached) return cached;

  const sb = getSupabaseAdminClient();
  const { data, error } = await sb.from('website_settings').select('key, value');
  if (error) {
    console.error('[getWebsiteSettings]', error.message);
    return DEFAULT_SETTINGS;
  }
  const map: Record<string, unknown> = {};
  for (const r of data ?? []) {
    map[r.key] = r.value;
  }
  return setCached('settings', {
    brand: (map.brand as StudioBrandSettings) ?? DEFAULT_SETTINGS.brand,
    hero_slides: (map.hero_slides as HeroSlide[]) ?? [],
    about: (map.about as StudioAboutSettings) ?? DEFAULT_SETTINGS.about,
    contact: (map.contact as StudioContactSettings) ?? DEFAULT_SETTINGS.contact,
    seo: (map.seo as StudioSeoSettings) ?? DEFAULT_SETTINGS.seo,
  });
}

function hydrateService(r: Record<string, unknown>): ServiceRecord {
  return {
    ...(r as unknown as ServiceRecord),
    starting_price: r.starting_price != null ? Number(r.starting_price) : null,
    inclusions: Array.isArray(r.inclusions) ? (r.inclusions as string[]) : [],
    faqs: Array.isArray(r.faqs) ? (r.faqs as ServiceFaq[]) : [],
  };
}

export async function getPublishedServices(): Promise<ServiceRecord[]> {
  const cached = getCached<ServiceRecord[]>('services_pub');
  if (cached) return cached;

  const sb = getSupabaseAdminClient();
  const { data } = await sb
    .from('services')
    .select('*')
    .eq('status', 'published')
    .order('sort_order', { ascending: true })
    .order('id', { ascending: true });
  return setCached('services_pub', (data ?? []).map((r) => hydrateService(r)));
}

export async function getAllServices(): Promise<ServiceRecord[]> {
  const sb = getSupabaseAdminClient();
  const { data } = await sb
    .from('services')
    .select('*')
    .order('sort_order', { ascending: true })
    .order('id', { ascending: true });
  return (data ?? []).map((r) => hydrateService(r));
}

function hydrateProject(r: Record<string, unknown>): PortfolioProjectRecord {
  return {
    ...(r as unknown as PortfolioProjectRecord),
    is_featured: Boolean(r.is_featured),
    editorial_body: Array.isArray(r.editorial_body) ? (r.editorial_body as EditorialSection[]) : [],
    tags: Array.isArray(r.tags) ? (r.tags as string[]) : [],
  };
}

export async function getPublishedProjects(options?: {
  featuredOnly?: boolean;
  category?: string;
}): Promise<PortfolioProjectRecord[]> {
  const cacheKey = `projects_${options?.featuredOnly ? 'f' : 'a'}_${options?.category || 'all'}`;
  const cached = getCached<PortfolioProjectRecord[]>(cacheKey);
  if (cached) return cached;

  const sb = getSupabaseAdminClient();
  let query = sb.from('portfolio_projects').select('*').eq('status', 'published');
  if (options?.featuredOnly) query = query.eq('is_featured', true);
  if (options?.category && options.category !== 'All') query = query.ilike('category', options.category);

  const { data } = await query
    .order('sort_order', { ascending: true })
    .order('id', { ascending: false });
  return setCached(cacheKey, (data ?? []).map((r) => hydrateProject(r)));
}

export async function getAllProjects(): Promise<PortfolioProjectRecord[]> {
  const sb = getSupabaseAdminClient();
  const { data } = await sb
    .from('portfolio_projects')
    .select('*')
    .order('sort_order', { ascending: true })
    .order('id', { ascending: false });
  return (data ?? []).map((r) => hydrateProject(r));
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

  const sb = getSupabaseAdminClient();
  let query = sb.from('portfolio_projects').select('*').eq('slug', slug);
  if (!includeDraft) query = query.eq('status', 'published');
  const { data: row } = await query.maybeSingle();
  if (!row) return null;

  const project = hydrateProject(row);
  const { data: mediaRows } = await sb
    .from('project_media')
    .select('*')
    .eq('project_id', project.id)
    .order('sort_order', { ascending: true })
    .order('id', { ascending: true });

  const media: ProjectMediaRecord[] = (mediaRows ?? []).map((m) => ({
    ...(m as unknown as ProjectMediaRecord),
    ai_tags: Array.isArray(m.ai_tags) ? (m.ai_tags as string[]) : [],
  }));
  const result = { ...project, media };
  if (!includeDraft) setCached(cacheKey, result);
  return result;
}

export async function getPublishedFilms(featuredOnly = false): Promise<FilmRecord[]> {
  const cacheKey = `films_${featuredOnly ? 'f' : 'a'}`;
  const cached = getCached<FilmRecord[]>(cacheKey);
  if (cached) return cached;

  const sb = getSupabaseAdminClient();
  let query = sb.from('films').select('*').eq('status', 'published');
  if (featuredOnly) query = query.eq('is_featured', true);
  const { data } = await query
    .order('sort_order', { ascending: true })
    .order('id', { ascending: false });
  return setCached(
    cacheKey,
    (data ?? []).map((r) => ({ ...(r as unknown as FilmRecord), is_featured: Boolean(r.is_featured) }))
  );
}

export async function getFilmBySlug(slug: string, includeDraft = false): Promise<FilmRecord | null> {
  const sb = getSupabaseAdminClient();
  let query = sb.from('films').select('*').eq('slug', slug);
  if (!includeDraft) query = query.eq('status', 'published');
  const { data: row } = await query.maybeSingle();
  if (!row) return null;
  return { ...(row as unknown as FilmRecord), is_featured: Boolean(row.is_featured) };
}

export async function getPublishedTestimonials(): Promise<TestimonialRecord[]> {
  const cached = getCached<TestimonialRecord[]>('testimonials_pub');
  if (cached) return cached;

  const sb = getSupabaseAdminClient();
  const { data } = await sb
    .from('testimonials')
    .select('*')
    .eq('status', 'published')
    .order('sort_order', { ascending: true })
    .order('id', { ascending: true });
  return setCached(
    'testimonials_pub',
    (data ?? []).map((r) => ({ ...(r as unknown as TestimonialRecord), is_demo: Boolean(r.is_demo) }))
  );
}

export async function getAllGalleriesAdmin(): Promise<ClientGalleryRecord[]> {
  const sb = getSupabaseAdminClient();
  const [{ data: galleries }, { data: photos }, { data: favs }, { data: sels }] = await Promise.all([
    sb.from('client_galleries').select('*').order('created_at', { ascending: false }),
    sb.from('photographs').select('gallery_id'),
    sb.from('favourites').select('gallery_id'),
    sb.from('photograph_selections').select('gallery_id'),
  ]);

  const countBy = (rows: { gallery_id: number }[] | null) => {
    const m = new Map<number, number>();
    for (const r of rows ?? []) m.set(Number(r.gallery_id), (m.get(Number(r.gallery_id)) ?? 0) + 1);
    return m;
  };
  const pMap = countBy(photos);
  const fMap = countBy(favs);
  const sMap = countBy(sels);

  return (galleries ?? []).map((r) => {
    const { password_hash, ...rest } = r as Record<string, unknown>;
    const gid = Number(r.id);
    return {
      ...(rest as unknown as ClientGalleryRecord),
      has_password: Boolean(password_hash),
      allow_downloads: Boolean(r.allow_downloads),
      allow_album_downloads: Boolean(r.allow_album_downloads),
      watermark_enabled: Boolean(r.watermark_enabled),
      selection_submitted: Boolean(r.selection_submitted),
      photo_count: pMap.get(gid) ?? 0,
      favourite_count: fMap.get(gid) ?? 0,
      selection_count: sMap.get(gid) ?? 0,
    };
  });
}

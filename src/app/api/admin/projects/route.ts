import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { getSupabaseAdminClient } from '@/lib/supabase/server';
import { getAllProjects, invalidatePublicCache } from '@/lib/queries';
import { requireRole } from '@/lib/auth';
import { sanitizePlain, slugify } from '@/lib/security';
import { logActivity } from '@/lib/audit';

export const dynamic = 'force-dynamic';

const projectSchema = z.object({
  title: z.string().min(2).max(180),
  subtitle: z.string().max(260).optional().default(''),
  couple_or_client: z.string().max(180).optional().default(''),
  category: z.string().min(2).max(80),
  location: z.string().max(180).optional().default(''),
  event_date: z.string().max(80).optional().default(''),
  cover_image: z.string().min(2).max(400),
  excerpt: z.string().max(500).optional().default(''),
  story_intro: z.string().max(4000).optional().default(''),
  editorial_body: z.array(z.object({ heading: z.string(), body: z.string() })).optional().default([]),
  seo_title: z.string().max(180).optional().default(''),
  seo_description: z.string().max(300).optional().default(''),
  social_caption: z.string().max(1000).optional().default(''),
  tags: z.array(z.string()).optional().default([]),
  is_featured: z.boolean().optional().default(false),
  status: z.enum(['draft', 'published']).default('draft'),
});

export async function GET(req: NextRequest) {
  const session = requireRole(['admin', 'editor', 'viewer'], req);
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const idParam = req.nextUrl.searchParams.get('id');
  if (idParam) {
    const id = Number(idParam);
    const sb = getSupabaseAdminClient();
    const { data: row } = await sb.from('portfolio_projects').select('*').eq('id', id).maybeSingle();
    if (!row) return NextResponse.json({ error: 'Not found' }, { status: 404 });
    const { data: media } = await sb
      .from('project_media')
      .select('*')
      .eq('project_id', id)
      .order('sort_order', { ascending: true })
      .order('id', { ascending: true });
    return NextResponse.json({
      project: {
        ...row,
        is_featured: Boolean(row.is_featured),
        editorial_body: Array.isArray(row.editorial_body) ? row.editorial_body : [],
        tags: Array.isArray(row.tags) ? row.tags : [],
        media: (media ?? []).map((m) => ({
          ...m,
          ai_tags: Array.isArray(m.ai_tags) ? m.ai_tags : [],
        })),
      },
    });
  }

  const projects = await getAllProjects();
  return NextResponse.json({ projects });
}

export async function POST(req: NextRequest) {
  const session = requireRole(['admin', 'editor'], req);
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const body = await req.json().catch(() => null);
  const parsed = projectSchema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: 'Invalid project payload' }, { status: 400 });

  const d = parsed.data;
  const sb = getSupabaseAdminClient();
  let slug = slugify(d.title) || `story-${Date.now()}`;
  const { data: existing } = await sb.from('portfolio_projects').select('id').eq('slug', slug).maybeSingle();
  if (existing) slug = `${slug}-${Math.floor(Math.random() * 900 + 100)}`;

  const { data: inserted, error } = await sb
    .from('portfolio_projects')
    .insert({
      slug,
      title: sanitizePlain(d.title, 180),
      subtitle: sanitizePlain(d.subtitle, 260),
      couple_or_client: sanitizePlain(d.couple_or_client, 180),
      category: sanitizePlain(d.category, 80),
      location: sanitizePlain(d.location, 180),
      event_date: sanitizePlain(d.event_date, 80),
      cover_image: sanitizePlain(d.cover_image, 400),
      excerpt: sanitizePlain(d.excerpt, 500),
      story_intro: sanitizePlain(d.story_intro, 4000),
      editorial_body: d.editorial_body,
      is_featured: d.is_featured,
      status: d.status,
      seo_title: sanitizePlain(d.seo_title, 180),
      seo_description: sanitizePlain(d.seo_description, 300),
      social_caption: sanitizePlain(d.social_caption, 1000),
      tags: d.tags,
      sort_order: 10,
    })
    .select('id, slug')
    .single();

  if (error || !inserted) return NextResponse.json({ error: error?.message || 'Insert failed' }, { status: 500 });

  await sb.from('project_media').insert({
    project_id: inserted.id,
    image_url: sanitizePlain(d.cover_image, 400),
    alt_text: sanitizePlain(d.title, 180),
    caption: sanitizePlain(d.excerpt, 300),
    aspect_ratio: 'wide',
    layout_variant: 'full',
    sort_order: 1,
  });

  invalidatePublicCache();
  await logActivity({
    actorUserId: session.uid,
    actorLabel: session.name,
    action: 'project.created',
    entityType: 'portfolio_project',
    entityId: inserted.id,
    metadata: { title: d.title, status: d.status },
  });

  return NextResponse.json({ id: Number(inserted.id), slug: inserted.slug }, { status: 201 });
}

export async function PATCH(req: NextRequest) {
  const session = requireRole(['admin', 'editor'], req);
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  const body = await req.json().catch(() => null);
  if (!body?.id) return NextResponse.json({ error: 'Missing id' }, { status: 400 });

  const id = Number(body.id);
  const sb = getSupabaseAdminClient();
  const patch: Record<string, unknown> = { updated_at: new Date().toISOString() };
  const mapKeys = [
    'title', 'subtitle', 'couple_or_client', 'category', 'location', 'event_date',
    'cover_image', 'excerpt', 'story_intro', 'seo_title', 'seo_description', 'social_caption', 'status',
  ];
  for (const k of mapKeys) {
    if (body[k] !== undefined) patch[k] = sanitizePlain(String(body[k]), 4000);
  }
  if (body.is_featured !== undefined) patch.is_featured = Boolean(body.is_featured);
  if (body.sort_order !== undefined) patch.sort_order = Number(body.sort_order) || 0;
  if (Array.isArray(body.tags)) patch.tags = body.tags;
  if (Array.isArray(body.editorial_body)) patch.editorial_body = body.editorial_body;

  const { error } = await sb.from('portfolio_projects').update(patch).eq('id', id);
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });

  if (Array.isArray(body.media)) {
    await sb.from('project_media').delete().eq('project_id', id);
    const rows = body.media
      .filter((m: Record<string, unknown>) => String(m.image_url || '').trim())
      .map((m: Record<string, unknown>, idx: number) => ({
        project_id: id,
        image_url: sanitizePlain(String(m.image_url), 400),
        alt_text: sanitizePlain(String(m.alt_text || ''), 300),
        caption: sanitizePlain(String(m.caption || ''), 500),
        aspect_ratio: sanitizePlain(String(m.aspect_ratio || 'landscape'), 30),
        layout_variant: sanitizePlain(String(m.layout_variant || 'full'), 30),
        ai_tags: Array.isArray(m.ai_tags) ? m.ai_tags : [],
        sort_order: idx + 1,
      }));
    if (rows.length > 0) await sb.from('project_media').insert(rows);
  }

  invalidatePublicCache();
  await logActivity({
    actorUserId: session.uid,
    actorLabel: session.name,
    action: 'project.updated',
    entityType: 'portfolio_project',
    entityId: id,
  });

  return NextResponse.json({ ok: true });
}

export async function DELETE(req: NextRequest) {
  const session = requireRole(['admin', 'editor'], req);
  if (!session) return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  const id = Number(req.nextUrl.searchParams.get('id'));
  const sb = getSupabaseAdminClient();
  await sb.from('portfolio_projects').delete().eq('id', id);
  invalidatePublicCache();
  return NextResponse.json({ ok: true });
}

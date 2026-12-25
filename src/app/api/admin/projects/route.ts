import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { getDb, execSql, queryAll, queryOne, safeJsonParse } from '@/lib/db';
import { getAllProjects, invalidatePublicCache } from '@/lib/queries';
import { requireRole } from '@/lib/auth';
import { sanitizePlain, slugify } from '@/lib/security';
import { logActivity } from '@/lib/audit';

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
  const session = requireRole(['admin', 'editor', 'viewer']);
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const idParam = req.nextUrl.searchParams.get('id');
  if (idParam) {
    const id = Number(idParam);
    const db = await getDb();
    const row = queryOne<Record<string, unknown>>(db, `SELECT * FROM portfolio_projects WHERE id = ?`, [id]);
    if (!row) return NextResponse.json({ error: 'Not found' }, { status: 404 });
    const media = queryAll<Record<string, unknown>>(
      db,
      `SELECT * FROM project_media WHERE project_id = ? ORDER BY sort_order ASC, id ASC`,
      [id]
    ).map((m) => ({
      ...m,
      ai_tags: safeJsonParse<string[]>(m.ai_tags, []),
    }));
    return NextResponse.json({
      project: {
        ...row,
        is_featured: Boolean(row.is_featured),
        editorial_body: safeJsonParse(row.editorial_body, []),
        tags: safeJsonParse(row.tags, []),
        media,
      },
    });
  }

  const projects = await getAllProjects();
  return NextResponse.json({ projects });
}

export async function POST(req: NextRequest) {
  const session = requireRole(['admin', 'editor']);
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const body = await req.json().catch(() => null);
  const parsed = projectSchema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: 'Invalid project payload' }, { status: 400 });

  const d = parsed.data;
  const db = await getDb();
  let slug = slugify(d.title);
  if (queryOne(db, `SELECT id FROM portfolio_projects WHERE slug = ?`, [slug])) {
    slug = `${slug}-${Math.floor(Math.random() * 900 + 100)}`;
  }

  const res = execSql(
    db,
    `INSERT INTO portfolio_projects (
      slug, title, subtitle, couple_or_client, category, location, event_date,
      cover_image, excerpt, story_intro, editorial_body, is_featured, status,
      seo_title, seo_description, social_caption, tags, sort_order
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 10)`,
    [
      slug,
      sanitizePlain(d.title, 180),
      sanitizePlain(d.subtitle, 260),
      sanitizePlain(d.couple_or_client, 180),
      sanitizePlain(d.category, 80),
      sanitizePlain(d.location, 180),
      sanitizePlain(d.event_date, 80),
      sanitizePlain(d.cover_image, 400),
      sanitizePlain(d.excerpt, 500),
      sanitizePlain(d.story_intro, 4000),
      JSON.stringify(d.editorial_body),
      d.is_featured ? 1 : 0,
      d.status,
      sanitizePlain(d.seo_title, 180),
      sanitizePlain(d.seo_description, 300),
      sanitizePlain(d.social_caption, 1000),
      JSON.stringify(d.tags),
    ]
  );

  execSql(
    db,
    `INSERT INTO project_media (project_id, image_url, alt_text, caption, aspect_ratio, layout_variant, sort_order)
     VALUES (?, ?, ?, ?, 'wide', 'full', 1)`,
    [res.lastInsertRowId, sanitizePlain(d.cover_image, 400), sanitizePlain(d.title, 180), sanitizePlain(d.excerpt, 300)]
  );

  invalidatePublicCache();
  await logActivity({
    actorUserId: session.uid,
    actorLabel: session.name,
    action: 'project.created',
    entityType: 'portfolio_project',
    entityId: res.lastInsertRowId,
    metadata: { title: d.title, status: d.status },
  });

  return NextResponse.json({ id: res.lastInsertRowId, slug }, { status: 201 });
}

export async function PATCH(req: NextRequest) {
  const session = requireRole(['admin', 'editor']);
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  const body = await req.json().catch(() => null);
  if (!body?.id) return NextResponse.json({ error: 'Missing id' }, { status: 400 });

  const id = Number(body.id);
  const db = await getDb();
  const fields: string[] = [];
  const vals: (string | number | null)[] = [];
  const mapKeys: Record<string, string> = {
    title: 'title',
    subtitle: 'subtitle',
    couple_or_client: 'couple_or_client',
    category: 'category',
    location: 'location',
    event_date: 'event_date',
    cover_image: 'cover_image',
    excerpt: 'excerpt',
    story_intro: 'story_intro',
    seo_title: 'seo_title',
    seo_description: 'seo_description',
    social_caption: 'social_caption',
    status: 'status',
  };
  for (const [k, col] of Object.entries(mapKeys)) {
    if (body[k] !== undefined) {
      fields.push(`${col} = ?`);
      vals.push(sanitizePlain(String(body[k]), 4000));
    }
  }
  if (body.is_featured !== undefined) { fields.push('is_featured = ?'); vals.push(body.is_featured ? 1 : 0); }
  if (body.sort_order !== undefined) { fields.push('sort_order = ?'); vals.push(Number(body.sort_order) || 0); }
  if (Array.isArray(body.tags)) { fields.push('tags = ?'); vals.push(JSON.stringify(body.tags)); }
  if (Array.isArray(body.editorial_body)) {
    fields.push('editorial_body = ?');
    vals.push(JSON.stringify(body.editorial_body));
  }

  if (fields.length > 0) {
    fields.push(`updated_at = datetime('now')`);
    vals.push(id);
    execSql(db, `UPDATE portfolio_projects SET ${fields.join(', ')} WHERE id = ?`, vals);
  }

  // Sync full story gallery media array when provided
  if (Array.isArray(body.media)) {
    execSql(db, `DELETE FROM project_media WHERE project_id = ?`, [id]);
    body.media.forEach((m: Record<string, unknown>, idx: number) => {
      const imageUrl = sanitizePlain(String(m.image_url || ''), 400);
      if (!imageUrl) return;
      execSql(
        db,
        `INSERT INTO project_media (project_id, image_url, alt_text, caption, aspect_ratio, layout_variant, ai_tags, sort_order)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          id,
          imageUrl,
          sanitizePlain(String(m.alt_text || ''), 300),
          sanitizePlain(String(m.caption || ''), 500),
          sanitizePlain(String(m.aspect_ratio || 'landscape'), 30),
          sanitizePlain(String(m.layout_variant || 'full'), 30),
          JSON.stringify(Array.isArray(m.ai_tags) ? m.ai_tags : []),
          idx + 1,
        ]
      );
    });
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
  const session = requireRole(['admin', 'editor']);
  if (!session) return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  const id = Number(req.nextUrl.searchParams.get('id'));
  const db = await getDb();
  execSql(db, `DELETE FROM portfolio_projects WHERE id = ?`, [id]);
  invalidatePublicCache();
  return NextResponse.json({ ok: true });
}

import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { getDb, execSql, queryOne } from '@/lib/db';
import { getAllGalleriesAdmin } from '@/lib/queries';
import { requireRole } from '@/lib/auth';
import { hashPassword, sanitizePlain, slugify } from '@/lib/security';
import { logActivity } from '@/lib/audit';

const createGallerySchema = z.object({
  title: z.string().min(2).max(160),
  couple_or_client: z.string().min(2).max(160),
  slug: z.string().max(120).optional(),
  event_name: z.string().max(160).optional().default(''),
  event_date: z.string().max(40).optional().default(''),
  location: z.string().max(180).optional().default(''),
  password: z.string().max(120).optional().default(''),
  allow_downloads: z.boolean().optional().default(true),
  allow_album_downloads: z.boolean().optional().default(true),
  watermark_enabled: z.boolean().optional().default(false),
  watermark_text: z.string().max(80).optional().default('KATHAQ'),
  expires_at: z.string().max(40).optional().default(''),
  selection_limit: z.number().int().positive().nullable().optional().default(null),
  cover_fallback_url: z.string().max(300).optional().default('/images/hero-1.jpg'),
});

export async function GET() {
  const session = requireRole(['admin', 'editor', 'viewer']);
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  const galleries = await getAllGalleriesAdmin();
  return NextResponse.json({ galleries });
}

export async function POST(req: NextRequest) {
  const session = requireRole(['admin', 'editor']);
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const body = await req.json().catch(() => null);
  const parsed = createGallerySchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues[0]?.message || 'Invalid gallery details' }, { status: 400 });
  }

  const d = parsed.data;
  const db = await getDb();
  let slug = slugify(d.slug || d.title);
  if (!slug) slug = `gallery-${Date.now()}`;
  const exists = queryOne<{ id: number }>(db, `SELECT id FROM client_galleries WHERE slug = ?`, [slug]);
  if (exists) slug = `${slug}-${Math.floor(Math.random() * 900 + 100)}`;

  const pwHash = d.password.trim() ? hashPassword(d.password.trim()) : null;
  const inserted = execSql(
    db,
    `INSERT INTO client_galleries (
      slug, title, couple_or_client, event_name, event_date, location, cover_fallback_url,
      password_hash, allow_downloads, allow_album_downloads, watermark_enabled,
      watermark_text, expires_at, selection_limit, status
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'active')`,
    [
      slug,
      sanitizePlain(d.title, 160),
      sanitizePlain(d.couple_or_client, 160),
      sanitizePlain(d.event_name, 160) || null,
      sanitizePlain(d.event_date, 40) || null,
      sanitizePlain(d.location, 180) || null,
      sanitizePlain(d.cover_fallback_url, 300) || '/images/hero-1.jpg',
      pwHash,
      d.allow_downloads ? 1 : 0,
      d.allow_album_downloads ? 1 : 0,
      d.watermark_enabled ? 1 : 0,
      sanitizePlain(d.watermark_text, 80) || 'KATHAQ',
      sanitizePlain(d.expires_at, 40) || null,
      d.selection_limit ?? null,
    ]
  );

  // Create default album
  execSql(db, `INSERT INTO albums (gallery_id, name, description, sort_order) VALUES (?, 'Highlights', 'Curated highlights from your day.', 1)`, [
    inserted.lastInsertRowId,
  ]);

  await logActivity({
    actorUserId: session.uid,
    actorLabel: session.name,
    action: 'gallery.created',
    entityType: 'client_gallery',
    entityId: inserted.lastInsertRowId,
    metadata: { title: d.title, slug, protected: Boolean(pwHash) },
  });

  return NextResponse.json({ id: inserted.lastInsertRowId, slug }, { status: 201 });
}

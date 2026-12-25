import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { getDb, queryAll, queryOne, execSql, safeJsonParse } from '@/lib/db';
import { requireRole } from '@/lib/auth';
import { createSignedMediaUrl, hashPassword, sanitizePlain } from '@/lib/security';
import { logActivity } from '@/lib/audit';

export async function GET(_req: NextRequest, { params }: { params: { id: string } }) {
  const session = requireRole(['admin', 'editor', 'viewer']);
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const id = Number(params.id);
  const db = await getDb();
  const gallery = queryOne<Record<string, unknown>>(db, `SELECT * FROM client_galleries WHERE id = ?`, [id]);
  if (!gallery) return NextResponse.json({ error: 'Gallery not found' }, { status: 404 });

  const albums = queryAll<Record<string, unknown>>(
    db,
    `SELECT a.*, (SELECT COUNT(*) FROM photographs p WHERE p.album_id = a.id) AS photo_count
     FROM albums a WHERE a.gallery_id = ? ORDER BY a.sort_order ASC, a.id ASC`,
    [id]
  );

  const photos = queryAll<Record<string, unknown>>(
    db,
    `SELECT p.*,
      CASE WHEN f.id IS NOT NULL THEN 1 ELSE 0 END AS is_favourite,
      CASE WHEN s.id IS NOT NULL THEN 1 ELSE 0 END AS is_selected,
      s.comment AS selection_comment,
      s.purpose AS selection_purpose
     FROM photographs p
     LEFT JOIN favourites f ON f.photograph_id = p.id AND f.gallery_id = p.gallery_id
     LEFT JOIN photograph_selections s ON s.photograph_id = p.id AND s.gallery_id = p.gallery_id
     WHERE p.gallery_id = ?
     ORDER BY p.sort_order ASC, p.id ASC`,
    [id]
  ).map((p) => {
    const pid = Number(p.id);
    return {
      ...p,
      ai_tags: safeJsonParse<string[]>(p.ai_tags, []),
      is_favourite: Boolean(p.is_favourite),
      is_selected: Boolean(p.is_selected),
      preview_url: createSignedMediaUrl(pid, id, { ttlSeconds: 3600 }),
      download_url: createSignedMediaUrl(pid, id, { download: true, ttlSeconds: 3600 }),
    };
  });

  const { password_hash, ...safeGallery } = gallery;
  return NextResponse.json({
    gallery: {
      ...safeGallery,
      has_password: Boolean(password_hash),
      allow_downloads: Boolean(safeGallery.allow_downloads),
      allow_album_downloads: Boolean(safeGallery.allow_album_downloads),
      watermark_enabled: Boolean(safeGallery.watermark_enabled),
      selection_submitted: Boolean(safeGallery.selection_submitted),
    },
    albums,
    photos,
  });
}

const patchSchema = z.object({
  title: z.string().min(2).max(160).optional(),
  couple_or_client: z.string().min(2).max(160).optional(),
  event_name: z.string().max(160).nullable().optional(),
  event_date: z.string().max(40).nullable().optional(),
  location: z.string().max(180).nullable().optional(),
  new_password: z.string().max(120).optional(),
  remove_password: z.boolean().optional(),
  allow_downloads: z.boolean().optional(),
  allow_album_downloads: z.boolean().optional(),
  watermark_enabled: z.boolean().optional(),
  watermark_text: z.string().max(80).optional(),
  expires_at: z.string().max(40).nullable().optional(),
  selection_limit: z.number().int().positive().nullable().optional(),
  cover_photo_id: z.number().int().positive().nullable().optional(),
  status: z.enum(['draft', 'active', 'archived']).optional(),
  photo_order: z.array(z.number().int().positive()).optional(),
});

export async function PATCH(req: NextRequest, { params }: { params: { id: string } }) {
  const session = requireRole(['admin', 'editor']);
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const id = Number(params.id);
  const body = await req.json().catch(() => null);
  const parsed = patchSchema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: 'Invalid update data' }, { status: 400 });

  const db = await getDb();
  const d = parsed.data;

  if (d.photo_order && d.photo_order.length > 0) {
    d.photo_order.forEach((pid, idx) => {
      execSql(db, `UPDATE photographs SET sort_order = ? WHERE id = ? AND gallery_id = ?`, [idx + 1, pid, id]);
    });
  }

  const fields: string[] = [];
  const values: (string | number | null)[] = [];
  if (d.title !== undefined) { fields.push('title = ?'); values.push(sanitizePlain(d.title, 160)); }
  if (d.couple_or_client !== undefined) { fields.push('couple_or_client = ?'); values.push(sanitizePlain(d.couple_or_client, 160)); }
  if (d.event_name !== undefined) { fields.push('event_name = ?'); values.push(d.event_name ? sanitizePlain(d.event_name, 160) : null); }
  if (d.event_date !== undefined) { fields.push('event_date = ?'); values.push(d.event_date ? sanitizePlain(d.event_date, 40) : null); }
  if (d.location !== undefined) { fields.push('location = ?'); values.push(d.location ? sanitizePlain(d.location, 180) : null); }
  if (d.remove_password) { fields.push('password_hash = NULL'); }
  else if (d.new_password && d.new_password.trim()) { fields.push('password_hash = ?'); values.push(hashPassword(d.new_password.trim())); }
  if (d.allow_downloads !== undefined) { fields.push('allow_downloads = ?'); values.push(d.allow_downloads ? 1 : 0); }
  if (d.allow_album_downloads !== undefined) { fields.push('allow_album_downloads = ?'); values.push(d.allow_album_downloads ? 1 : 0); }
  if (d.watermark_enabled !== undefined) { fields.push('watermark_enabled = ?'); values.push(d.watermark_enabled ? 1 : 0); }
  if (d.watermark_text !== undefined) { fields.push('watermark_text = ?'); values.push(sanitizePlain(d.watermark_text, 80)); }
  if (d.expires_at !== undefined) { fields.push('expires_at = ?'); values.push(d.expires_at ? sanitizePlain(d.expires_at, 40) : null); }
  if (d.selection_limit !== undefined) { fields.push('selection_limit = ?'); values.push(d.selection_limit); }
  if (d.cover_photo_id !== undefined) { fields.push('cover_photo_id = ?'); values.push(d.cover_photo_id); }
  if (d.status !== undefined) { fields.push('status = ?'); values.push(d.status); }

  if (fields.length > 0) {
    fields.push(`updated_at = datetime('now')`);
    values.push(id);
    execSql(db, `UPDATE client_galleries SET ${fields.join(', ')} WHERE id = ?`, values);
  }

  await logActivity({
    actorUserId: session.uid,
    actorLabel: session.name,
    action: 'gallery.updated',
    entityType: 'client_gallery',
    entityId: id,
    metadata: { status: d.status, watermark: d.watermark_enabled, downloads: d.allow_downloads },
  });

  return NextResponse.json({ ok: true });
}

export async function DELETE(_req: NextRequest, { params }: { params: { id: string } }) {
  const session = requireRole(['admin']);
  if (!session) return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  const db = await getDb();
  execSql(db, `DELETE FROM client_galleries WHERE id = ?`, [Number(params.id)]);
  return NextResponse.json({ ok: true });
}

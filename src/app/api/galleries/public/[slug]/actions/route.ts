import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { getDb, queryOne, execSql } from '@/lib/db';
import { hasGalleryAccess } from '@/lib/auth';
import { sanitizePlain } from '@/lib/security';
import { logActivity } from '@/lib/audit';

const actionSchema = z.discriminatedUnion('type', [
  z.object({ type: z.literal('toggle_favourite'), photograph_id: z.number().int().positive() }),
  z.object({
    type: z.literal('toggle_selection'),
    photograph_id: z.number().int().positive(),
    comment: z.string().max(500).optional(),
    purpose: z.enum(['album', 'print', 'retouch']).optional(),
  }),
  z.object({
    type: z.literal('update_selection_comment'),
    photograph_id: z.number().int().positive(),
    comment: z.string().max(500),
    purpose: z.enum(['album', 'print', 'retouch']).optional(),
  }),
  z.object({
    type: z.literal('submit_selections'),
    note: z.string().max(1500).optional().default(''),
  }),
]);

export async function POST(req: NextRequest, { params }: { params: { slug: string } }) {
  const db = await getDb();
  const gallery = queryOne<{
    id: number;
    title: string;
    password_hash: string | null;
    selection_limit: number | null;
  }>(db, `SELECT id, title, password_hash, selection_limit FROM client_galleries WHERE slug = ?`, [params.slug]);

  if (!gallery) return NextResponse.json({ error: 'Gallery not found' }, { status: 404 });
  if (gallery.password_hash && !hasGalleryAccess(gallery.id)) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 403 });
  }

  const body = await req.json().catch(() => null);
  const parsed = actionSchema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: 'Invalid action payload' }, { status: 400 });

  const d = parsed.data;

  if (d.type === 'toggle_favourite') {
    const existing = queryOne<{ id: number }>(
      db,
      `SELECT id FROM favourites WHERE gallery_id = ? AND photograph_id = ?`,
      [gallery.id, d.photograph_id]
    );
    if (existing) {
      execSql(db, `DELETE FROM favourites WHERE id = ?`, [existing.id]);
      return NextResponse.json({ is_favourite: false });
    }
    execSql(db, `INSERT INTO favourites (gallery_id, photograph_id) VALUES (?, ?)`, [gallery.id, d.photograph_id]);
    return NextResponse.json({ is_favourite: true });
  }

  if (d.type === 'toggle_selection') {
    const existing = queryOne<{ id: number }>(
      db,
      `SELECT id FROM photograph_selections WHERE gallery_id = ? AND photograph_id = ?`,
      [gallery.id, d.photograph_id]
    );
    if (existing) {
      execSql(db, `DELETE FROM photograph_selections WHERE id = ?`, [existing.id]);
      return NextResponse.json({ is_selected: false });
    }
    const count = queryOne<{ c: number }>(db, `SELECT COUNT(*) AS c FROM photograph_selections WHERE gallery_id = ?`, [gallery.id])?.c ?? 0;
    if (gallery.selection_limit && count >= gallery.selection_limit) {
      return NextResponse.json(
        { error: `Selection limit of ${gallery.selection_limit} photographs reached.` },
        { status: 400 }
      );
    }
    execSql(
      db,
      `INSERT INTO photograph_selections (gallery_id, photograph_id, comment, purpose) VALUES (?, ?, ?, ?)`,
      [gallery.id, d.photograph_id, sanitizePlain(d.comment ?? '', 500), d.purpose ?? 'album']
    );
    return NextResponse.json({ is_selected: true });
  }

  if (d.type === 'update_selection_comment') {
    const existing = queryOne<{ id: number }>(
      db,
      `SELECT id FROM photograph_selections WHERE gallery_id = ? AND photograph_id = ?`,
      [gallery.id, d.photograph_id]
    );
    if (existing) {
      execSql(
        db,
        `UPDATE photograph_selections SET comment = ?, purpose = COALESCE(?, purpose), updated_at = datetime('now') WHERE id = ?`,
        [sanitizePlain(d.comment, 500), d.purpose ?? null, existing.id]
      );
    } else {
      execSql(
        db,
        `INSERT INTO photograph_selections (gallery_id, photograph_id, comment, purpose) VALUES (?, ?, ?, ?)`,
        [gallery.id, d.photograph_id, sanitizePlain(d.comment, 500), d.purpose ?? 'album']
      );
    }
    return NextResponse.json({ ok: true });
  }

  if (d.type === 'submit_selections') {
    const count = queryOne<{ c: number }>(db, `SELECT COUNT(*) AS c FROM photograph_selections WHERE gallery_id = ?`, [gallery.id])?.c ?? 0;
    execSql(
      db,
      `UPDATE client_galleries SET selection_submitted = 1, selection_submitted_at = datetime('now'), selection_note = ? WHERE id = ?`,
      [sanitizePlain(d.note, 1500), gallery.id]
    );
    await logActivity({
      actorLabel: `Client (${gallery.title})`,
      action: 'gallery.selection_submitted',
      entityType: 'client_gallery',
      entityId: gallery.id,
      metadata: { count, note: d.note },
    });
    return NextResponse.json({ ok: true, count });
  }

  return NextResponse.json({ ok: true });
}

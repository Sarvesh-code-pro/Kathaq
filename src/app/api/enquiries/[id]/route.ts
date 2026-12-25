import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { getDb, queryOne, execSql } from '@/lib/db';
import { requireRole } from '@/lib/auth';
import { sanitizePlain } from '@/lib/security';
import { logActivity } from '@/lib/audit';

const updateSchema = z.object({
  status: z
    .enum(['new', 'contacted', 'quotation_sent', 'confirmed', 'in_progress', 'delivered', 'archived'])
    .optional(),
  follow_up_date: z.string().max(40).nullable().optional(),
  internal_notes: z.string().max(4000).optional(),
  event_date: z.string().max(40).nullable().optional(),
  location: z.string().max(180).nullable().optional(),
});

export async function PATCH(req: NextRequest, { params }: { params: { id: string } }) {
  const session = requireRole(['admin', 'editor']);
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const id = Number(params.id);
  if (!Number.isFinite(id)) return NextResponse.json({ error: 'Invalid ID' }, { status: 400 });

  const body = await req.json().catch(() => null);
  const parsed = updateSchema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: 'Invalid update data' }, { status: 400 });

  const db = await getDb();
  const existing = queryOne<{ id: number; name: string }>(db, `SELECT id, name FROM enquiries WHERE id = ?`, [id]);
  if (!existing) return NextResponse.json({ error: 'Enquiry not found' }, { status: 404 });

  const fields: string[] = [];
  const values: (string | number | null)[] = [];
  const d = parsed.data;
  if (d.status !== undefined) {
    fields.push('status = ?');
    values.push(d.status);
  }
  if (d.follow_up_date !== undefined) {
    fields.push('follow_up_date = ?');
    values.push(d.follow_up_date ? sanitizePlain(d.follow_up_date, 40) : null);
  }
  if (d.internal_notes !== undefined) {
    fields.push('internal_notes = ?');
    values.push(sanitizePlain(d.internal_notes, 4000));
  }
  if (d.event_date !== undefined) {
    fields.push('event_date = ?');
    values.push(d.event_date ? sanitizePlain(d.event_date, 40) : null);
  }
  if (d.location !== undefined) {
    fields.push('location = ?');
    values.push(d.location ? sanitizePlain(d.location, 180) : null);
  }

  if (fields.length === 0) return NextResponse.json({ ok: true });
  fields.push(`updated_at = datetime('now')`);
  values.push(id);

  execSql(db, `UPDATE enquiries SET ${fields.join(', ')} WHERE id = ?`, values);

  await logActivity({
    actorUserId: session.uid,
    actorLabel: session.name,
    action: 'enquiry.updated',
    entityType: 'enquiry',
    entityId: id,
    metadata: d as Record<string, unknown>,
  });

  return NextResponse.json({ ok: true });
}

export async function DELETE(_req: NextRequest, { params }: { params: { id: string } }) {
  const session = requireRole(['admin']);
  if (!session) return NextResponse.json({ error: 'Forbidden' }, { status: 403 });

  const id = Number(params.id);
  const db = await getDb();
  execSql(db, `DELETE FROM enquiries WHERE id = ?`, [id]);

  await logActivity({
    actorUserId: session.uid,
    actorLabel: session.name,
    action: 'enquiry.deleted',
    entityType: 'enquiry',
    entityId: id,
  });

  return NextResponse.json({ ok: true });
}

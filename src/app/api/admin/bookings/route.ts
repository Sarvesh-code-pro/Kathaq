import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { getDb, queryAll, execSql } from '@/lib/db';
import { requireRole } from '@/lib/auth';
import { sanitizePlain } from '@/lib/security';
import { logActivity } from '@/lib/audit';

const bookingSchema = z.object({
  title: z.string().min(2).max(180),
  category: z.enum(['event', 'follow_up', 'editing', 'delivery', 'meeting']).default('event'),
  event_type: z.string().max(120).optional().default(''),
  event_date: z.string().min(4).max(40),
  end_date: z.string().max(40).nullable().optional().default(null),
  location: z.string().max(180).optional().default(''),
  status: z.enum(['tentative', 'confirmed', 'in_progress', 'completed', 'cancelled']).default('confirmed'),
  notes: z.string().max(2000).optional().default(''),
});

export async function GET() {
  const session = requireRole(['admin', 'editor', 'viewer']);
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  const db = await getDb();
  const bookings = queryAll(db, `SELECT * FROM bookings ORDER BY event_date ASC, id DESC`);
  return NextResponse.json({ bookings });
}

export async function POST(req: NextRequest) {
  const session = requireRole(['admin', 'editor']);
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const body = await req.json().catch(() => null);
  const parsed = bookingSchema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: 'Invalid booking data' }, { status: 400 });

  const d = parsed.data;
  const db = await getDb();
  const res = execSql(
    db,
    `INSERT INTO bookings (title, category, event_type, event_date, end_date, location, status, notes)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      sanitizePlain(d.title, 180),
      d.category,
      sanitizePlain(d.event_type, 120) || null,
      sanitizePlain(d.event_date, 40),
      d.end_date ? sanitizePlain(d.end_date, 40) : null,
      sanitizePlain(d.location, 180) || null,
      d.status,
      sanitizePlain(d.notes, 2000),
    ]
  );

  await logActivity({
    actorUserId: session.uid,
    actorLabel: session.name,
    action: 'booking.created',
    entityType: 'booking',
    entityId: res.lastInsertRowId,
    metadata: { title: d.title, date: d.event_date, category: d.category },
  });

  return NextResponse.json({ id: res.lastInsertRowId }, { status: 201 });
}

export async function PATCH(req: NextRequest) {
  const session = requireRole(['admin', 'editor']);
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const body = await req.json().catch(() => null);
  if (!body?.id) return NextResponse.json({ error: 'Missing id' }, { status: 400 });

  const db = await getDb();
  const fields: string[] = [];
  const vals: (string | number | null)[] = [];
  if (body.status) { fields.push('status = ?'); vals.push(sanitizePlain(String(body.status), 40)); }
  if (body.event_date) { fields.push('event_date = ?'); vals.push(sanitizePlain(String(body.event_date), 40)); }
  if (body.title) { fields.push('title = ?'); vals.push(sanitizePlain(String(body.title), 180)); }
  if (body.notes !== undefined) { fields.push('notes = ?'); vals.push(sanitizePlain(String(body.notes), 2000)); }

  if (fields.length > 0) {
    fields.push(`updated_at = datetime('now')`);
    vals.push(Number(body.id));
    execSql(db, `UPDATE bookings SET ${fields.join(', ')} WHERE id = ?`, vals);
  }
  return NextResponse.json({ ok: true });
}

export async function DELETE(req: NextRequest) {
  const session = requireRole(['admin', 'editor']);
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  const id = Number(req.nextUrl.searchParams.get('id'));
  if (!Number.isFinite(id)) return NextResponse.json({ error: 'Invalid ID' }, { status: 400 });
  const db = await getDb();
  execSql(db, `DELETE FROM bookings WHERE id = ?`, [id]);
  return NextResponse.json({ ok: true });
}

import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { getSupabaseAdminClient } from '@/lib/supabase/server';
import { requireRole } from '@/lib/auth';
import { sanitizePlain } from '@/lib/security';
import { logActivity } from '@/lib/audit';

export const dynamic = 'force-dynamic';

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

export async function GET(req: NextRequest) {
  const session = requireRole(['admin', 'editor', 'viewer'], req);
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  const sb = getSupabaseAdminClient();
  const { data } = await sb.from('bookings').select('*').order('event_date', { ascending: true }).order('id', { ascending: false });
  return NextResponse.json({ bookings: data ?? [] });
}

export async function POST(req: NextRequest) {
  const session = requireRole(['admin', 'editor'], req);
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const body = await req.json().catch(() => null);
  const parsed = bookingSchema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: 'Invalid booking data' }, { status: 400 });

  const d = parsed.data;
  const sb = getSupabaseAdminClient();
  const { data, error } = await sb.from('bookings').insert({
    title: sanitizePlain(d.title, 180),
    category: d.category,
    event_type: sanitizePlain(d.event_type, 120) || null,
    event_date: sanitizePlain(d.event_date, 40),
    end_date: d.end_date ? sanitizePlain(d.end_date, 40) : null,
    location: sanitizePlain(d.location, 180) || null,
    status: d.status,
    notes: sanitizePlain(d.notes, 2000),
  }).select('id').single();

  if (error || !data) return NextResponse.json({ error: error?.message || 'Failed' }, { status: 500 });

  await logActivity({
    actorUserId: session.uid,
    actorLabel: session.name,
    action: 'booking.created',
    entityType: 'booking',
    entityId: data.id,
    metadata: { title: d.title, date: d.event_date, category: d.category },
  });

  return NextResponse.json({ id: data.id }, { status: 201 });
}

export async function PATCH(req: NextRequest) {
  const session = requireRole(['admin', 'editor'], req);
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  const body = await req.json().catch(() => null);
  if (!body?.id) return NextResponse.json({ error: 'Missing id' }, { status: 400 });

  const patch: Record<string, unknown> = { updated_at: new Date().toISOString() };
  if (body.status) patch.status = sanitizePlain(String(body.status), 40);
  if (body.event_date) patch.event_date = sanitizePlain(String(body.event_date), 40);
  if (body.title) patch.title = sanitizePlain(String(body.title), 180);
  if (body.notes !== undefined) patch.notes = sanitizePlain(String(body.notes), 2000);

  const sb = getSupabaseAdminClient();
  await sb.from('bookings').update(patch).eq('id', Number(body.id));
  return NextResponse.json({ ok: true });
}

export async function DELETE(req: NextRequest) {
  const session = requireRole(['admin', 'editor'], req);
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  const id = Number(req.nextUrl.searchParams.get('id'));
  const sb = getSupabaseAdminClient();
  await sb.from('bookings').delete().eq('id', id);
  return NextResponse.json({ ok: true });
}

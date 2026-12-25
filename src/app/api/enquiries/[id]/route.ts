import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { getSupabaseAdminClient } from '@/lib/supabase/server';
import { requireRole } from '@/lib/auth';
import { sanitizePlain } from '@/lib/security';
import { logActivity } from '@/lib/audit';

export const dynamic = 'force-dynamic';

const updateSchema = z.object({
  status: z.enum(['new', 'contacted', 'quotation_sent', 'confirmed', 'in_progress', 'delivered', 'archived']).optional(),
  follow_up_date: z.string().max(40).nullable().optional(),
  internal_notes: z.string().max(4000).optional(),
  event_date: z.string().max(40).nullable().optional(),
  location: z.string().max(180).nullable().optional(),
});

export async function PATCH(req: NextRequest, { params }: { params: { id: string } }) {
  const session = requireRole(['admin', 'editor'], req);
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const id = Number(params.id);
  const body = await req.json().catch(() => null);
  const parsed = updateSchema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: 'Invalid update data' }, { status: 400 });

  const patch: Record<string, unknown> = { updated_at: new Date().toISOString() };
  const d = parsed.data;
  if (d.status !== undefined) patch.status = d.status;
  if (d.follow_up_date !== undefined) patch.follow_up_date = d.follow_up_date ? sanitizePlain(d.follow_up_date, 40) : null;
  if (d.internal_notes !== undefined) patch.internal_notes = sanitizePlain(d.internal_notes, 4000);
  if (d.event_date !== undefined) patch.event_date = d.event_date ? sanitizePlain(d.event_date, 40) : null;
  if (d.location !== undefined) patch.location = d.location ? sanitizePlain(d.location, 180) : null;

  const sb = getSupabaseAdminClient();
  const { error } = await sb.from('enquiries').update(patch).eq('id', id);
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });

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

export async function DELETE(req: NextRequest, { params }: { params: { id: string } }) {
  const session = requireRole(['admin'], req);
  if (!session) return NextResponse.json({ error: 'Forbidden' }, { status: 403 });

  const id = Number(params.id);
  const sb = getSupabaseAdminClient();
  await sb.from('enquiries').delete().eq('id', id);

  await logActivity({
    actorUserId: session.uid,
    actorLabel: session.name,
    action: 'enquiry.deleted',
    entityType: 'enquiry',
    entityId: id,
  });

  return NextResponse.json({ ok: true });
}

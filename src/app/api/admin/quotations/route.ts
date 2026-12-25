import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { getSupabaseAdminClient } from '@/lib/supabase/server';
import { requireRole } from '@/lib/auth';
import { sanitizePlain } from '@/lib/security';
import { calculateQuoteTotals } from '@/lib/utils';
import { logActivity } from '@/lib/audit';

export const dynamic = 'force-dynamic';

const quoteSchema = z.object({
  client_name: z.string().min(2).max(160),
  client_email: z.string().email().max(180),
  event_type: z.string().max(140).optional().default(''),
  event_date: z.string().max(40).optional().default(''),
  currency: z.string().max(8).optional().default('USD'),
  items: z.array(z.object({
    id: z.string(),
    title: z.string().min(1).max(160),
    description: z.string().max(400).optional().default(''),
    quantity: z.number().positive(),
    unitPrice: z.number().min(0),
  })).min(1),
  discount_type: z.enum(['fixed', 'percent']).default('fixed'),
  discount_value: z.number().min(0).default(0),
  tax_percent: z.number().min(0).max(50).default(0),
  valid_until: z.string().max(40).optional().default(''),
  notes: z.string().max(2500).optional().default(''),
  status: z.enum(['draft', 'sent', 'accepted', 'declined', 'expired']).default('draft'),
});

export async function GET(req: NextRequest) {
  const session = requireRole(['admin', 'editor', 'viewer'], req);
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  const sb = getSupabaseAdminClient();
  const { data } = await sb.from('quotations').select('*').order('created_at', { ascending: false });
  return NextResponse.json({
    quotations: (data ?? []).map((r) => ({
      ...r,
      subtotal: Number(r.subtotal),
      discount_value: Number(r.discount_value),
      tax_percent: Number(r.tax_percent),
      total: Number(r.total),
      items: Array.isArray(r.items) ? r.items : [],
    })),
  });
}

export async function POST(req: NextRequest) {
  const session = requireRole(['admin', 'editor'], req);
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  const body = await req.json().catch(() => null);
  const parsed = quoteSchema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: parsed.error.issues[0]?.message || 'Invalid quotation' }, { status: 400 });

  const d = parsed.data;
  const totals = calculateQuoteTotals(d.items, d.discount_type, d.discount_value, d.tax_percent);
  const sb = getSupabaseAdminClient();
  const { count } = await sb.from('quotations').select('*', { count: 'exact', head: true });
  const quoteNumber = `KATHAQ-${new Date().getFullYear()}-${String((count ?? 0) + 15).padStart(3, '0')}`;

  const { data, error } = await sb.from('quotations').insert({
    quote_number: quoteNumber,
    client_name: sanitizePlain(d.client_name, 160),
    client_email: sanitizePlain(d.client_email, 180),
    event_type: sanitizePlain(d.event_type, 140) || null,
    event_date: sanitizePlain(d.event_date, 40) || null,
    currency: sanitizePlain(d.currency, 8),
    items: d.items,
    subtotal: totals.subtotal,
    discount_type: d.discount_type,
    discount_value: d.discount_value,
    tax_percent: d.tax_percent,
    total: totals.total,
    valid_until: sanitizePlain(d.valid_until, 40) || null,
    notes: sanitizePlain(d.notes, 2500),
    status: d.status,
  }).select('id, quote_number').single();

  if (error || !data) return NextResponse.json({ error: error?.message || 'Failed' }, { status: 500 });

  await logActivity({
    actorUserId: session.uid,
    actorLabel: session.name,
    action: 'quotation.created',
    entityType: 'quotation',
    entityId: quoteNumber,
    metadata: { client: d.client_name, total: totals.total },
  });

  return NextResponse.json({ id: data.id, quote_number: data.quote_number }, { status: 201 });
}

export async function PATCH(req: NextRequest) {
  const session = requireRole(['admin', 'editor'], req);
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  const body = await req.json().catch(() => null);
  if (!body?.id || !body?.status) return NextResponse.json({ error: 'Missing id/status' }, { status: 400 });
  const allowed = ['draft', 'sent', 'accepted', 'declined', 'expired'];
  if (!allowed.includes(body.status)) return NextResponse.json({ error: 'Invalid status' }, { status: 400 });

  const sb = getSupabaseAdminClient();
  await sb.from('quotations').update({ status: body.status, updated_at: new Date().toISOString() }).eq('id', Number(body.id));
  return NextResponse.json({ ok: true });
}

import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { getSupabaseAdminClient } from '@/lib/supabase/server';
import { checkRateLimit, getClientIp, sanitizePlain } from '@/lib/security';
import { requireRole } from '@/lib/auth';
import { logActivity } from '@/lib/audit';

export const dynamic = 'force-dynamic';

const enquirySchema = z.object({
  name: z.string().min(2, 'Please share your name.').max(160),
  email: z.string().email('Please provide a valid email address.').max(180),
  phone: z.string().max(60).optional().default(''),
  event_type: z.string().min(2, 'Please select an event type.').max(120),
  event_date: z.string().max(40).optional().default(''),
  location: z.string().max(180).optional().default(''),
  required_services: z.array(z.string().max(100)).optional().default([]),
  estimated_budget: z.string().max(80).optional().default(''),
  message: z.string().max(3000).optional().default(''),
});

export async function GET(req: NextRequest) {
  const session = requireRole(['admin', 'editor', 'viewer'], req);
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const sb = getSupabaseAdminClient();
  const status = req.nextUrl.searchParams.get('status');
  const q = req.nextUrl.searchParams.get('q')?.trim().toLowerCase() ?? '';

  let query = sb.from('enquiries').select('*').order('created_at', { ascending: false });
  if (status && status !== 'all') query = query.eq('status', status);

  const { data } = await query;
  let rows = (data ?? []).map((r) => ({
    ...r,
    required_services: Array.isArray(r.required_services) ? (r.required_services as string[]) : [],
  }));

  if (q) {
    rows = rows.filter((r) =>
      `${r.name} ${r.email} ${r.location} ${r.event_type} ${r.message}`.toLowerCase().includes(q)
    );
  }

  return NextResponse.json({ enquiries: rows });
}

export async function POST(req: NextRequest) {
  const ip = getClientIp(req.headers);
  const limit = checkRateLimit(`enquiry:${ip}`, 10, 60_000);
  if (!limit.allowed) {
    return NextResponse.json({ error: 'Too many submissions. Please try again shortly.' }, { status: 429 });
  }

  const body = await req.json().catch(() => null);
  const parsed = enquirySchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || 'Please check the highlighted fields.' },
      { status: 400 }
    );
  }

  const d = parsed.data;
  const sb = getSupabaseAdminClient();
  const cleanEmail = sanitizePlain(d.email, 180).toLowerCase();
  const cleanName = sanitizePlain(d.name, 160);
  const cleanPhone = sanitizePlain(d.phone, 60);
  const cleanEventType = sanitizePlain(d.event_type, 120);
  const cleanLocation = sanitizePlain(d.location, 180);
  const cleanBudget = sanitizePlain(d.estimated_budget, 80);
  const cleanMessage = sanitizePlain(d.message, 3000);
  const cleanDate = sanitizePlain(d.event_date, 40) || null;
  const services = d.required_services.map((s) => sanitizePlain(s, 100)).filter(Boolean);

  let { data: client } = await sb.from('clients').select('id').ilike('email', cleanEmail).maybeSingle();
  if (!client) {
    const { data: created } = await sb.from('clients').insert({
      full_name: cleanName,
      email: cleanEmail,
      phone: cleanPhone || null,
      location: cleanLocation || null,
      source: 'website',
    }).select('id').single();
    client = created;
  }

  const { data: inserted, error } = await sb.from('enquiries').insert({
    client_id: client?.id ?? null,
    name: cleanName,
    email: cleanEmail,
    phone: cleanPhone || null,
    event_type: cleanEventType,
    event_date: cleanDate,
    location: cleanLocation || null,
    required_services: services,
    estimated_budget: cleanBudget || null,
    message: cleanMessage || null,
    status: 'new',
  }).select('id').single();

  if (error || !inserted) {
    return NextResponse.json({ error: error?.message || 'Unable to submit enquiry' }, { status: 500 });
  }

  await logActivity({
    actorLabel: cleanName,
    action: 'enquiry.created',
    entityType: 'enquiry',
    entityId: inserted.id,
    metadata: { event_type: cleanEventType, location: cleanLocation },
    ipAddress: ip,
  });

  return NextResponse.json(
    { id: inserted.id, message: 'Thank you. Our studio will respond within 24 hours.' },
    { status: 201 }
  );
}

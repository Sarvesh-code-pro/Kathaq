import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { getDb, queryAll, queryOne, execSql, safeJsonParse } from '@/lib/db';
import { checkRateLimit, getClientIp, sanitizePlain } from '@/lib/security';
import { requireRole } from '@/lib/auth';
import { logActivity } from '@/lib/audit';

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
  const session = requireRole(['admin', 'editor', 'viewer']);
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const db = await getDb();
  const status = req.nextUrl.searchParams.get('status');
  const q = req.nextUrl.searchParams.get('q')?.trim().toLowerCase() ?? '';

  let sql = `SELECT * FROM enquiries`;
  const params: (string | number | null)[] = [];
  if (status && status !== 'all') {
    sql += ` WHERE status = ?`;
    params.push(status);
  }
  sql += ` ORDER BY created_at DESC, id DESC`;

  let rows: Record<string, unknown>[] = queryAll<Record<string, unknown>>(db, sql, params).map((r) => ({
    ...r,
    required_services: safeJsonParse<string[]>(r.required_services, []),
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
  const limit = checkRateLimit(`enquiry:${ip}`, 8, 60_000);
  if (!limit.allowed) {
    return NextResponse.json(
      { error: 'Too many submissions. Please try again shortly.' },
      { status: 429 }
    );
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON payload.' }, { status: 400 });
  }

  const parsed = enquirySchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || 'Please check the highlighted fields.' },
      { status: 400 }
    );
  }

  const data = parsed.data;
  const db = await getDb();
  const cleanEmail = sanitizePlain(data.email, 180).toLowerCase();
  const cleanName = sanitizePlain(data.name, 160);
  const cleanPhone = sanitizePlain(data.phone, 60);
  const cleanEventType = sanitizePlain(data.event_type, 120);
  const cleanLocation = sanitizePlain(data.location, 180);
  const cleanBudget = sanitizePlain(data.estimated_budget, 80);
  const cleanMessage = sanitizePlain(data.message, 3000);
  const cleanDate = sanitizePlain(data.event_date, 40) || null;
  const services = data.required_services.map((s) => sanitizePlain(s, 100)).filter(Boolean);

  // Upsert / link client record
  let client = queryOne<{ id: number }>(db, `SELECT id FROM clients WHERE LOWER(email) = LOWER(?)`, [cleanEmail]);
  if (!client) {
    const res = execSql(
      db,
      `INSERT INTO clients (full_name, email, phone, location, source) VALUES (?, ?, ?, ?, 'website')`,
      [cleanName, cleanEmail, cleanPhone || null, cleanLocation || null]
    );
    client = { id: res.lastInsertRowId };
  }

  const inserted = execSql(
    db,
    `INSERT INTO enquiries (
      client_id, name, email, phone, event_type, event_date, location,
      required_services, estimated_budget, message, status
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'new')`,
    [
      client.id,
      cleanName,
      cleanEmail,
      cleanPhone || null,
      cleanEventType,
      cleanDate,
      cleanLocation || null,
      JSON.stringify(services),
      cleanBudget || null,
      cleanMessage || null,
    ]
  );

  await logActivity({
    actorLabel: cleanName,
    action: 'enquiry.created',
    entityType: 'enquiry',
    entityId: inserted.lastInsertRowId,
    metadata: { event_type: cleanEventType, location: cleanLocation },
    ipAddress: ip,
  });

  return NextResponse.json(
    { id: inserted.lastInsertRowId, message: 'Thank you. Our studio will respond within 24 hours.' },
    { status: 201 }
  );
}

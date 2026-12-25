import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { getDb, queryAll, execSql, safeJsonParse, queryOne } from '@/lib/db';
import { requireRole } from '@/lib/auth';
import { sanitizePlain } from '@/lib/security';
import { calculateQuoteTotals } from '@/lib/utils';
import { logActivity } from '@/lib/audit';

const quoteSchema = z.object({
  client_name: z.string().min(2).max(160),
  client_email: z.string().email().max(180),
  event_type: z.string().max(140).optional().default(''),
  event_date: z.string().max(40).optional().default(''),
  currency: z.string().max(8).optional().default('USD'),
  items: z
    .array(
      z.object({
        id: z.string(),
        title: z.string().min(1).max(160),
        description: z.string().max(400).optional().default(''),
        quantity: z.number().positive(),
        unitPrice: z.number().min(0),
      })
    )
    .min(1),
  discount_type: z.enum(['fixed', 'percent']).default('fixed'),
  discount_value: z.number().min(0).default(0),
  tax_percent: z.number().min(0).max(50).default(0),
  valid_until: z.string().max(40).optional().default(''),
  notes: z.string().max(2500).optional().default(''),
  status: z.enum(['draft', 'sent', 'accepted', 'declined', 'expired']).default('draft'),
});

export async function GET() {
  const session = requireRole(['admin', 'editor', 'viewer']);
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const db = await getDb();
  const rows = queryAll<Record<string, unknown>>(db, `SELECT * FROM quotations ORDER BY created_at DESC, id DESC`).map(
    (r) => ({ ...r, items: safeJsonParse(r.items, []) })
  );
  return NextResponse.json({ quotations: rows });
}

export async function POST(req: NextRequest) {
  const session = requireRole(['admin', 'editor']);
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const body = await req.json().catch(() => null);
  const parsed = quoteSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues[0]?.message || 'Invalid quotation' }, { status: 400 });
  }

  const d = parsed.data;
  const totals = calculateQuoteTotals(d.items, d.discount_type, d.discount_value, d.tax_percent);
  const db = await getDb();
  const count = (queryOne<{ c: number }>(db, `SELECT COUNT(*) AS c FROM quotations`)?.c ?? 0) + 15;
  const quoteNumber = `KATHAQ-${new Date().getFullYear()}-${String(count).padStart(3, '0')}`;

  const res = execSql(
    db,
    `INSERT INTO quotations (
      quote_number, client_name, client_email, event_type, event_date, currency, items,
      subtotal, discount_type, discount_value, tax_percent, total, valid_until, notes, status
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      quoteNumber,
      sanitizePlain(d.client_name, 160),
      sanitizePlain(d.client_email, 180),
      sanitizePlain(d.event_type, 140) || null,
      sanitizePlain(d.event_date, 40) || null,
      sanitizePlain(d.currency, 8),
      JSON.stringify(d.items),
      totals.subtotal,
      d.discount_type,
      d.discount_value,
      d.tax_percent,
      totals.total,
      sanitizePlain(d.valid_until, 40) || null,
      sanitizePlain(d.notes, 2500),
      d.status,
    ]
  );

  await logActivity({
    actorUserId: session.uid,
    actorLabel: session.name,
    action: 'quotation.created',
    entityType: 'quotation',
    entityId: quoteNumber,
    metadata: { client: d.client_name, total: totals.total },
  });

  return NextResponse.json({ id: res.lastInsertRowId, quote_number: quoteNumber }, { status: 201 });
}

export async function PATCH(req: NextRequest) {
  const session = requireRole(['admin', 'editor']);
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  const body = await req.json().catch(() => null);
  if (!body?.id || !body?.status) return NextResponse.json({ error: 'Missing id/status' }, { status: 400 });

  const allowed = ['draft', 'sent', 'accepted', 'declined', 'expired'];
  if (!allowed.includes(body.status)) return NextResponse.json({ error: 'Invalid status' }, { status: 400 });

  const db = await getDb();
  execSql(db, `UPDATE quotations SET status = ?, updated_at = datetime('now') WHERE id = ?`, [
    body.status,
    Number(body.id),
  ]);
  return NextResponse.json({ ok: true });
}

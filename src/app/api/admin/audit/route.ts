import { NextResponse } from 'next/server';
import { getDb, queryAll, safeJsonParse } from '@/lib/db';
import { requireRole } from '@/lib/auth';

export async function GET() {
  const session = requireRole(['admin', 'editor']);
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const db = await getDb();
  const logs = queryAll<Record<string, unknown>>(
    db,
    `SELECT * FROM activity_logs ORDER BY created_at DESC, id DESC LIMIT 100`
  ).map((r) => ({ ...r, metadata: safeJsonParse(r.metadata, {}) }));

  return NextResponse.json({ logs });
}

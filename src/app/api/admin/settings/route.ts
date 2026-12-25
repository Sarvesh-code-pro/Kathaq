import { NextRequest, NextResponse } from 'next/server';
import { getDb, queryOne, execSql } from '@/lib/db';
import { getWebsiteSettings, invalidatePublicCache } from '@/lib/queries';
import { requireRole } from '@/lib/auth';
import { logActivity } from '@/lib/audit';

export async function GET() {
  const settings = await getWebsiteSettings();
  return NextResponse.json({ settings });
}

export async function PUT(req: NextRequest) {
  const session = requireRole(['admin', 'editor']);
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const body = await req.json().catch(() => null);
  if (!body?.key || body?.value === undefined) {
    return NextResponse.json({ error: 'Missing key or value' }, { status: 400 });
  }

  const allowedKeys = ['brand', 'hero_slides', 'about', 'contact', 'seo'];
  if (!allowedKeys.includes(body.key)) {
    return NextResponse.json({ error: 'Invalid settings section' }, { status: 400 });
  }

  const db = await getDb();
  const exists = queryOne<{ key: string }>(db, `SELECT key FROM website_settings WHERE key = ?`, [body.key]);
  if (exists) {
    execSql(db, `UPDATE website_settings SET value = ?, updated_at = datetime('now') WHERE key = ?`, [
      JSON.stringify(body.value),
      body.key,
    ]);
  } else {
    execSql(db, `INSERT INTO website_settings (key, value) VALUES (?, ?)`, [body.key, JSON.stringify(body.value)]);
  }

  invalidatePublicCache();

  await logActivity({
    actorUserId: session.uid,
    actorLabel: session.name,
    action: 'settings.updated',
    entityType: 'website_settings',
    entityId: body.key,
  });

  return NextResponse.json({ ok: true });
}

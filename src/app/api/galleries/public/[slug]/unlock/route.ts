import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { getDb, queryOne, execSql } from '@/lib/db';
import { checkRateLimit, getClientIp, verifyPassword } from '@/lib/security';
import { grantGalleryAccess } from '@/lib/auth';
import { logActivity } from '@/lib/audit';

const unlockSchema = z.object({
  password: z.string().min(1).max(200),
});

export async function POST(req: NextRequest, { params }: { params: { slug: string } }) {
  const ip = getClientIp(req.headers);
  const limit = checkRateLimit(`gallery-unlock:${params.slug}:${ip}`, 12, 60_000);
  if (!limit.allowed) {
    return NextResponse.json({ error: 'Too many attempts. Please wait a moment.' }, { status: 429 });
  }

  const body = await req.json().catch(() => null);
  const parsed = unlockSchema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: 'Please enter the gallery password.' }, { status: 400 });

  const db = await getDb();
  const gallery = queryOne<{
    id: number;
    slug: string;
    title: string;
    password_hash: string | null;
    expires_at: string | null;
  }>(db, `SELECT id, slug, title, password_hash, expires_at FROM client_galleries WHERE slug = ?`, [params.slug]);

  if (!gallery) return NextResponse.json({ error: 'Gallery not found.' }, { status: 404 });

  if (gallery.expires_at && new Date(`${gallery.expires_at}T23:59:59Z`).getTime() < Date.now()) {
    return NextResponse.json({ error: 'This gallery has expired.' }, { status: 403 });
  }

  if (gallery.password_hash && !verifyPassword(parsed.data.password, gallery.password_hash)) {
    return NextResponse.json({ error: 'Incorrect gallery password.' }, { status: 401 });
  }

  grantGalleryAccess(gallery.id, gallery.slug);
  execSql(db, `UPDATE client_galleries SET view_count = view_count + 1 WHERE id = ?`, [gallery.id]);

  await logActivity({
    actorLabel: `Gallery Guest (${gallery.title})`,
    action: 'gallery.unlocked',
    entityType: 'client_gallery',
    entityId: gallery.id,
    ipAddress: ip,
  });

  return NextResponse.json({ ok: true });
}

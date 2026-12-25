import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { getSupabaseAdminClient } from '@/lib/supabase/server';
import { checkRateLimit, getClientIp, verifyPassword, signToken } from '@/lib/security';
import { shouldUseSecureCookies } from '@/lib/auth';
import { logActivity } from '@/lib/audit';

export const dynamic = 'force-dynamic';

const unlockSchema = z.object({
  password: z.string().min(1).max(200),
});

export async function POST(req: NextRequest, { params }: { params: { slug: string } }) {
  const ip = getClientIp(req.headers);
  const limit = checkRateLimit(`gallery-unlock:${params.slug}:${ip}`, 15, 60_000);
  if (!limit.allowed) {
    return NextResponse.json({ error: 'Too many attempts. Please wait a moment.' }, { status: 429 });
  }

  const body = await req.json().catch(() => null);
  const parsed = unlockSchema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: 'Please enter the gallery password.' }, { status: 400 });

  const sb = getSupabaseAdminClient();
  const { data: gallery } = await sb
    .from('client_galleries')
    .select('id, slug, title, password_hash, expires_at, view_count')
    .eq('slug', params.slug)
    .maybeSingle();

  if (!gallery) return NextResponse.json({ error: 'Gallery not found.' }, { status: 404 });

  if (gallery.expires_at && new Date(`${gallery.expires_at}T23:59:59Z`).getTime() < Date.now()) {
    return NextResponse.json({ error: 'This gallery has expired.' }, { status: 403 });
  }

  if (gallery.password_hash && !verifyPassword(parsed.data.password, gallery.password_hash)) {
    return NextResponse.json({ error: 'Incorrect gallery password.' }, { status: 401 });
  }

  await sb
    .from('client_galleries')
    .update({ view_count: Number(gallery.view_count || 0) + 1 })
    .eq('id', gallery.id);

  await logActivity({
    actorLabel: `Gallery Guest (${gallery.title})`,
    action: 'gallery.unlocked',
    entityType: 'client_gallery',
    entityId: gallery.id,
    ipAddress: ip,
  });

  const token = signToken(
    { gid: Number(gallery.id), slug: gallery.slug, exp: Date.now() + 1000 * 60 * 60 * 24 * 3 },
    'auth'
  );

  const res = NextResponse.json({ ok: true });
  res.cookies.set(`aurel_gallery_${gallery.id}`, token, {
    httpOnly: true,
    sameSite: 'lax',
    secure: shouldUseSecureCookies(req.headers),
    path: '/',
    maxAge: 60 * 60 * 24 * 3,
  });
  return res;
}

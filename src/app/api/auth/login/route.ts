import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { getDb, queryOne, execSql } from '@/lib/db';
import { checkRateLimit, getClientIp, verifyPassword } from '@/lib/security';
import {
  SESSION_COOKIE_NAME,
  createSessionCookieValue,
  shouldUseSecureCookies,
} from '@/lib/auth';
import { logActivity } from '@/lib/audit';
import type { UserRole } from '@/lib/types';

export const dynamic = 'force-dynamic';

const loginSchema = z.object({
  email: z.string().email().max(180),
  password: z.string().min(4).max(200),
});

export async function POST(req: NextRequest) {
  const ip = getClientIp(req.headers);
  const limit = checkRateLimit(`login:${ip}`, 20, 60_000);
  if (!limit.allowed) {
    return NextResponse.json(
      { error: 'Too many sign-in attempts. Please wait a minute and try again.' },
      { status: 429 }
    );
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: 'Invalid request body.' }, { status: 400 });
  }

  const parsed = loginSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: 'Please enter a valid email and password.' }, { status: 400 });
  }

  const db = await getDb();
  const user = queryOne<{
    id: number;
    email: string;
    name: string;
    role: UserRole;
    password_hash: string;
    is_active: number;
  }>(db, `SELECT id, email, name, role, password_hash, is_active FROM users WHERE LOWER(email) = LOWER(?)`, [
    parsed.data.email.trim(),
  ]);

  if (!user || !user.is_active || !verifyPassword(parsed.data.password, user.password_hash)) {
    return NextResponse.json({ error: 'Invalid email or password.' }, { status: 401 });
  }

  execSql(db, `UPDATE users SET last_login_at = datetime('now') WHERE id = ?`, [user.id]);

  await logActivity({
    actorUserId: user.id,
    actorLabel: user.name,
    action: 'auth.login',
    entityType: 'user',
    entityId: user.id,
    ipAddress: ip,
  });

  const cookieValue = createSessionCookieValue({
    id: user.id,
    email: user.email,
    name: user.name,
    role: user.role,
  });

  const res = NextResponse.json(
    {
      ok: true,
      user: { id: user.id, email: user.email, name: user.name, role: user.role },
    },
    { status: 200 }
  );

  res.cookies.set(SESSION_COOKIE_NAME, cookieValue, {
    httpOnly: true,
    sameSite: 'lax',
    secure: shouldUseSecureCookies(req.headers),
    path: '/',
    maxAge: 60 * 60 * 24 * 7,
  });
  res.headers.set('Cache-Control', 'no-store');
  return res;
}

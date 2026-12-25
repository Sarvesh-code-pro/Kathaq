import { NextRequest, NextResponse } from 'next/server';
import { SESSION_COOKIE_NAME, shouldUseSecureCookies } from '@/lib/auth';

export const dynamic = 'force-dynamic';

export async function POST(req: NextRequest) {
  const res = NextResponse.json({ ok: true });
  res.cookies.set(SESSION_COOKIE_NAME, '', {
    httpOnly: true,
    sameSite: 'lax',
    secure: shouldUseSecureCookies(req.headers),
    path: '/',
    maxAge: 0,
  });
  return res;
}

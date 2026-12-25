import { cookies } from 'next/headers';
import type { NextRequest } from 'next/server';
import { signToken, verifyToken } from './security';
import type { StaffUser, UserRole } from './types';

export const SESSION_COOKIE_NAME = 'aurel_session';
const GALLERY_COOKIE_PREFIX = 'aurel_gallery_';

export interface SessionPayload {
  uid: number;
  email: string;
  name: string;
  role: UserRole;
  exp: number;
}

export function shouldUseSecureCookies(headers?: Headers): boolean {
  if (headers) {
    const proto = headers.get('x-forwarded-proto');
    if (proto === 'https') return true;
    if (proto === 'http') return false;
  }
  return (
    process.env.NODE_ENV === 'production' &&
    (process.env.NEXT_PUBLIC_SITE_URL || '').startsWith('https://')
  );
}

export function createSessionCookieValue(user: Pick<StaffUser, 'id' | 'email' | 'name' | 'role'>): string {
  const payload: SessionPayload = {
    uid: user.id,
    email: user.email,
    name: user.name,
    role: user.role,
    exp: Date.now() + 1000 * 60 * 60 * 24 * 7, // 7 days
  };
  return signToken(payload as unknown as Record<string, unknown>, 'auth');
}

export function setSessionCookie(user: Pick<StaffUser, 'id' | 'email' | 'name' | 'role'>): void {
  const value = createSessionCookieValue(user);
  cookies().set(SESSION_COOKIE_NAME, value, {
    httpOnly: true,
    sameSite: 'lax',
    secure: shouldUseSecureCookies(),
    path: '/',
    maxAge: 60 * 60 * 24 * 7,
  });
}

export function clearSessionCookie(): void {
  cookies().set(SESSION_COOKIE_NAME, '', {
    httpOnly: true,
    sameSite: 'lax',
    secure: shouldUseSecureCookies(),
    path: '/',
    maxAge: 0,
  });
}

export function getSession(req?: NextRequest): SessionPayload | null {
  try {
    const token = req
      ? req.cookies.get(SESSION_COOKIE_NAME)?.value
      : cookies().get(SESSION_COOKIE_NAME)?.value;
    return verifyToken<SessionPayload>(token, 'auth');
  } catch {
    return null;
  }
}

export function hasRole(session: SessionPayload | null, allowed: UserRole[]): boolean {
  if (!session) return false;
  return allowed.includes(session.role);
}

export function requireRole(allowed: UserRole[] = ['admin', 'editor', 'viewer'], req?: NextRequest): SessionPayload | null {
  const session = getSession(req);
  if (!session || !allowed.includes(session.role)) return null;
  return session;
}

// ----------------------------------------------------------------------------
// Per-gallery password access cookie
// ----------------------------------------------------------------------------
export function grantGalleryAccess(galleryId: number, slug: string): void {
  const token = signToken(
    {
      gid: galleryId,
      slug,
      exp: Date.now() + 1000 * 60 * 60 * 24 * 3, // 3 days
    },
    'auth'
  );
  cookies().set(`${GALLERY_COOKIE_PREFIX}${galleryId}`, token, {
    httpOnly: true,
    sameSite: 'lax',
    secure: shouldUseSecureCookies(),
    path: '/',
    maxAge: 60 * 60 * 24 * 3,
  });
}

export function hasGalleryAccess(galleryId: number): boolean {
  const staff = getSession();
  if (staff) return true;
  try {
    const token = cookies().get(`${GALLERY_COOKIE_PREFIX}${galleryId}`)?.value;
    const payload = verifyToken<{ gid: number; slug: string; exp: number }>(token, 'auth');
    return Boolean(payload && payload.gid === galleryId);
  } catch {
    return false;
  }
}

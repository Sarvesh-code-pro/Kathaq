import crypto from 'crypto';

// Stable ephemeral fallback for zero-config local execution; override via .env in production.
const DEV_AUTH_SECRET = crypto
  .createHash('sha256')
  .update(`aurel-studio-dev-auth-${process.cwd()}`)
  .digest('hex');
const DEV_MEDIA_SECRET = crypto
  .createHash('sha256')
  .update(`aurel-studio-dev-media-${process.cwd()}`)
  .digest('hex');

function getAuthSecret(): string {
  return process.env.AUTH_SECRET || DEV_AUTH_SECRET;
}

function getMediaSecret(): string {
  return process.env.MEDIA_SIGNING_SECRET || DEV_MEDIA_SECRET;
}

// ----------------------------------------------------------------------------
// Password hashing (scrypt + random salt + timing-safe compare)
// ----------------------------------------------------------------------------
export function hashPassword(plain: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(plain, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

export function verifyPassword(plain: string, stored: string | null | undefined): boolean {
  if (!stored || !stored.includes(':')) return false;
  const [salt, expectedHex] = stored.split(':');
  if (!salt || !expectedHex) return false;
  try {
    const derived = crypto.scryptSync(plain, salt, 64);
    const expected = Buffer.from(expectedHex, 'hex');
    if (derived.length !== expected.length) return false;
    return crypto.timingSafeEqual(derived, expected);
  } catch {
    return false;
  }
}

// ----------------------------------------------------------------------------
// HMAC-signed tokens (sessions & expiring private media URLs)
// ----------------------------------------------------------------------------
export function signToken(payload: Record<string, unknown>, secretType: 'auth' | 'media' = 'auth'): string {
  const secret = secretType === 'media' ? getMediaSecret() : getAuthSecret();
  const body = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const sig = crypto.createHmac('sha256', secret).update(body).digest('base64url');
  return `${body}.${sig}`;
}

export function verifyToken<T = Record<string, unknown>>(
  token: string | undefined | null,
  secretType: 'auth' | 'media' = 'auth'
): T | null {
  if (!token || !token.includes('.')) return null;
  const [body, sig] = token.split('.');
  if (!body || !sig) return null;
  const secret = secretType === 'media' ? getMediaSecret() : getAuthSecret();
  const expectedSig = crypto.createHmac('sha256', secret).update(body).digest('base64url');
  const sigBuf = Buffer.from(sig);
  const expectedBuf = Buffer.from(expectedSig);
  if (sigBuf.length !== expectedBuf.length) return null;
  if (!crypto.timingSafeEqual(sigBuf, expectedBuf)) return null;
  try {
    const decoded = JSON.parse(Buffer.from(body, 'base64url').toString('utf8')) as T & { exp?: number };
    if (decoded.exp && Date.now() > decoded.exp) return null;
    return decoded;
  } catch {
    return null;
  }
}

export function createSignedMediaUrl(
  photoId: number,
  galleryId: number,
  options: { download?: boolean; ttlSeconds?: number; watermark?: boolean } = {}
): string {
  const ttlMs = (options.ttlSeconds ?? 3600) * 1000;
  const exp = Date.now() + ttlMs;
  const token = signToken(
    {
      pid: photoId,
      gid: galleryId,
      dl: Boolean(options.download),
      wm: Boolean(options.watermark),
      exp,
    },
    'media'
  );
  const dlFlag = options.download ? '&download=1' : '';
  return `/api/media/${photoId}?token=${encodeURIComponent(token)}${dlFlag}`;
}

export function verifySignedMediaToken(
  token: string | null,
  photoId: number
): { pid: number; gid: number; dl: boolean; wm: boolean; exp: number } | null {
  const payload = verifyToken<{ pid: number; gid: number; dl: boolean; wm: boolean; exp: number }>(
    token,
    'media'
  );
  if (!payload || payload.pid !== photoId) return null;
  return payload;
}

// ----------------------------------------------------------------------------
// In-memory sliding-window rate limiter
// ----------------------------------------------------------------------------
const rateBuckets = new Map<string, number[]>();

export function checkRateLimit(
  key: string,
  maxRequests = 15,
  windowMs = 60_000
): { allowed: boolean; remaining: number; resetInMs: number } {
  const now = Date.now();
  const timestamps = (rateBuckets.get(key) ?? []).filter((ts) => now - ts < windowMs);
  if (timestamps.length >= maxRequests) {
    const oldest = timestamps[0];
    return { allowed: false, remaining: 0, resetInMs: Math.max(0, windowMs - (now - oldest)) };
  }
  timestamps.push(now);
  rateBuckets.set(key, timestamps);
  // Periodic pruning
  if (rateBuckets.size > 5000) {
    const keys = Array.from(rateBuckets.keys()).slice(0, 1000);
    for (const k of keys) rateBuckets.delete(k);
  }
  return { allowed: true, remaining: maxRequests - timestamps.length, resetInMs: windowMs };
}

// ----------------------------------------------------------------------------
// Input sanitization & slug helpers
// ----------------------------------------------------------------------------
export function sanitizeText(input: string, maxLen = 4000): string {
  return input
    .replace(/\u0000/g, '')
    .replace(/[<>]/g, (ch) => (ch === '<' ? '&lt;' : '&gt;'))
    .trim()
    .slice(0, maxLen);
}

export function sanitizePlain(input: string, maxLen = 4000): string {
  return input.replace(/\u0000/g, '').trim().slice(0, maxLen);
}

export function slugify(text: string): string {
  return text
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 80);
}

export function sanitizeFilename(name: string): string {
  const base = name.replace(/^.*[\\/]/, '').replace(/[^a-zA-Z0-9._-]/g, '_');
  return base.slice(0, 120) || 'photograph.jpg';
}

// ----------------------------------------------------------------------------
// Magic-byte image validation (blocks spoofed extensions/scripts)
// ----------------------------------------------------------------------------
export interface DetectedImageType {
  mime: string;
  ext: string;
}

export function detectImageMagicBytes(buffer: Buffer): DetectedImageType | null {
  if (buffer.length < 12) return null;
  // JPEG: FF D8 FF
  if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
    return { mime: 'image/jpeg', ext: 'jpg' };
  }
  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    buffer[0] === 0x89 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x4e &&
    buffer[3] === 0x47
  ) {
    return { mime: 'image/png', ext: 'png' };
  }
  // WebP: RIFF....WEBP
  if (
    buffer.subarray(0, 4).toString('ascii') === 'RIFF' &&
    buffer.subarray(8, 12).toString('ascii') === 'WEBP'
  ) {
    return { mime: 'image/webp', ext: 'webp' };
  }
  // AVIF: ....ftypavif / ftypavis
  if (buffer.subarray(4, 8).toString('ascii') === 'ftyp') {
    const brand = buffer.subarray(8, 12).toString('ascii');
    if (brand === 'avif' || brand === 'avis' || brand === 'heic' || brand === 'mif1') {
      return { mime: 'image/avif', ext: 'avif' };
    }
  }
  return null;
}

export function sha256Hex(buffer: Buffer): string {
  return crypto.createHash('sha256').update(buffer).digest('hex');
}

// ----------------------------------------------------------------------------
// Safe YouTube / Vimeo embed URL extractor
// ----------------------------------------------------------------------------
export function getSafeVideoEmbedUrl(url: string, provider?: 'youtube' | 'vimeo'): string | null {
  const trimmed = url.trim();
  if (!trimmed) return null;
  if (provider === 'vimeo' || trimmed.includes('vimeo.com')) {
    const match = trimmed.match(/vimeo\.com\/(?:video\/)?(\d+)/);
    if (match?.[1]) return `https://player.vimeo.com/video/${match[1]}?autoplay=1&title=0&byline=0&portrait=0`;
  }
  const ytMatch = trimmed.match(
    /(?:youtube\.com\/(?:watch\?v=|embed\/|shorts\/)|youtu\.be\/)([a-zA-Z0-9_-]{11})/
  );
  if (ytMatch?.[1]) {
    return `https://www.youtube-nocookie.com/embed/${ytMatch[1]}?autoplay=1&rel=0&modestbranding=1`;
  }
  return null;
}

export function getClientIp(headers: Headers): string {
  return (
    headers.get('x-forwarded-for')?.split(',')[0]?.trim() ||
    headers.get('x-real-ip')?.trim() ||
    '127.0.0.1'
  );
}

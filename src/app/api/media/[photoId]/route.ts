import fs from 'fs';
import path from 'path';
import { NextRequest, NextResponse } from 'next/server';
import { getDb, getPrivateStorageDir, queryOne } from '@/lib/db';
import { verifySignedMediaToken, sanitizeFilename } from '@/lib/security';
import { getSession, hasGalleryAccess } from '@/lib/auth';

export async function GET(req: NextRequest, { params }: { params: { photoId: string } }) {
  const photoId = Number(params.photoId);
  if (!Number.isFinite(photoId)) {
    return NextResponse.json({ error: 'Invalid photograph ID' }, { status: 400 });
  }

  const token = req.nextUrl.searchParams.get('token');
  const wantsDownload = req.nextUrl.searchParams.get('download') === '1';

  const db = await getDb();
  const photo = queryOne<{
    id: number;
    gallery_id: number;
    filename: string;
    storage_path: string;
    mime_type: string;
    allow_downloads: number;
    expires_at: string | null;
  }>(
    db,
    `SELECT p.id, p.gallery_id, p.filename, p.storage_path, p.mime_type, g.allow_downloads, g.expires_at
     FROM photographs p
     INNER JOIN client_galleries g ON g.id = p.gallery_id
     WHERE p.id = ?`,
    [photoId]
  );

  if (!photo) {
    return NextResponse.json({ error: 'Photograph not found' }, { status: 404 });
  }

  const staff = getSession();
  const signedPayload = verifySignedMediaToken(token, photoId);

  const authorized = Boolean(staff || (signedPayload && signedPayload.gid === photo.gallery_id) || hasGalleryAccess(photo.gallery_id));
  if (!authorized) {
    return NextResponse.json({ error: 'Unauthorized media request' }, { status: 403 });
  }

  if (!staff && photo.expires_at && new Date(`${photo.expires_at}T23:59:59Z`).getTime() < Date.now()) {
    return NextResponse.json({ error: 'Gallery access has expired' }, { status: 403 });
  }

  if (wantsDownload && !staff && !photo.allow_downloads) {
    return NextResponse.json({ error: 'Downloads are disabled for this gallery' }, { status: 403 });
  }

  const safeBase = getPrivateStorageDir();
  const resolved = path.resolve(safeBase, photo.storage_path);
  if (!resolved.startsWith(path.resolve(safeBase))) {
    return NextResponse.json({ error: 'Forbidden path' }, { status: 403 });
  }

  // Fallback to public seed copy only if file missing in private vault (never exposes arbitrary paths)
  let fileBuffer: Buffer | null = null;
  if (fs.existsSync(resolved)) {
    fileBuffer = fs.readFileSync(resolved);
  } else {
    const publicSeed = path.join(process.cwd(), 'public', 'images', path.basename(photo.storage_path));
    if (fs.existsSync(publicSeed)) {
      fileBuffer = fs.readFileSync(publicSeed);
    }
  }

  if (!fileBuffer) {
    return NextResponse.json({ error: 'Media file unavailable' }, { status: 404 });
  }

  const headers = new Headers();
  headers.set('Content-Type', photo.mime_type || 'image/jpeg');
  headers.set('Cache-Control', 'private, max-age=1800');
  headers.set('X-Robots-Tag', 'noindex, nofollow, noarchive');
  headers.set('X-Content-Type-Options', 'nosniff');
  if (wantsDownload) {
    headers.set('Content-Disposition', `attachment; filename="${sanitizeFilename(photo.filename)}"`);
  } else {
    headers.set('Content-Disposition', 'inline');
  }

  return new NextResponse(new Uint8Array(fileBuffer), { status: 200, headers });
}

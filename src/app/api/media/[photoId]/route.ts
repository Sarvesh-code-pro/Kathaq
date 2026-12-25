import fs from 'fs';
import path from 'path';
import { NextRequest, NextResponse } from 'next/server';
import { getSupabaseAdminClient, PRIVATE_GALLERIES_BUCKET } from '@/lib/supabase/server';
import { verifySignedMediaToken, sanitizeFilename } from '@/lib/security';
import { getSession, hasGalleryAccess } from '@/lib/auth';

export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest, { params }: { params: { photoId: string } }) {
  const photoId = Number(params.photoId);
  if (!Number.isFinite(photoId)) {
    return NextResponse.json({ error: 'Invalid photograph ID' }, { status: 400 });
  }

  const token = req.nextUrl.searchParams.get('token');
  const wantsDownload = req.nextUrl.searchParams.get('download') === '1';

  const sb = getSupabaseAdminClient();
  const { data: photo } = await sb
    .from('photographs')
    .select('id, gallery_id, filename, storage_path, mime_type, client_galleries(allow_downloads, expires_at)')
    .eq('id', photoId)
    .maybeSingle();

  if (!photo) {
    return NextResponse.json({ error: 'Photograph not found' }, { status: 404 });
  }

  const galleryMeta = photo.client_galleries as { allow_downloads?: boolean; expires_at?: string | null } | null;
  const staff = getSession(req);
  const signedPayload = verifySignedMediaToken(token, photoId);

  const authorized = Boolean(
    staff ||
      (signedPayload && signedPayload.gid === Number(photo.gallery_id)) ||
      hasGalleryAccess(Number(photo.gallery_id))
  );
  if (!authorized) {
    return NextResponse.json({ error: 'Unauthorized media request' }, { status: 403 });
  }

  if (!staff && galleryMeta?.expires_at && new Date(`${galleryMeta.expires_at}T23:59:59Z`).getTime() < Date.now()) {
    return NextResponse.json({ error: 'Gallery access has expired' }, { status: 403 });
  }

  if (wantsDownload && !staff && !galleryMeta?.allow_downloads) {
    return NextResponse.json({ error: 'Downloads are disabled for this gallery' }, { status: 403 });
  }

  let fileBuffer: Buffer | null = null;
  const storagePath = String(photo.storage_path || '');

  if (!storagePath.startsWith('seed/')) {
    const { data: blob } = await sb.storage.from(PRIVATE_GALLERIES_BUCKET).download(storagePath);
    if (blob) fileBuffer = Buffer.from(await blob.arrayBuffer());
  }

  // Fallback for initial demo seed photos located in public/images/
  if (!fileBuffer) {
    const baseName = path.basename(storagePath);
    const localSeed = path.join(process.cwd(), 'public', 'images', baseName);
    if (fs.existsSync(localSeed)) {
      fileBuffer = fs.readFileSync(localSeed);
    } else {
      const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || req.nextUrl.origin;
      const r = await fetch(`${siteUrl}/images/${encodeURIComponent(baseName)}`);
      if (r.ok) fileBuffer = Buffer.from(await r.arrayBuffer());
    }
  }

  if (!fileBuffer) {
    return NextResponse.json({ error: 'Media file unavailable' }, { status: 404 });
  }

  const headers = new Headers();
  headers.set('Content-Type', String(photo.mime_type || 'image/jpeg'));
  headers.set('Cache-Control', 'private, max-age=1800');
  headers.set('X-Robots-Tag', 'noindex, nofollow, noarchive');
  headers.set('X-Content-Type-Options', 'nosniff');
  headers.set(
    'Content-Disposition',
    wantsDownload ? `attachment; filename="${sanitizeFilename(String(photo.filename))}"` : 'inline'
  );

  return new NextResponse(new Uint8Array(fileBuffer), { status: 200, headers });
}

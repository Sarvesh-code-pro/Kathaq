import fs from 'fs';
import path from 'path';
import JSZip from 'jszip';
import { NextRequest, NextResponse } from 'next/server';
import { getSupabaseAdminClient, PRIVATE_GALLERIES_BUCKET } from '@/lib/supabase/server';
import { getSession, hasGalleryAccess } from '@/lib/auth';
import { sanitizeFilename } from '@/lib/security';

export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest, { params }: { params: { slug: string } }) {
  const sb = getSupabaseAdminClient();
  const { data: gallery } = await sb
    .from('client_galleries')
    .select('id, title, password_hash, allow_downloads, allow_album_downloads, expires_at')
    .eq('slug', params.slug)
    .maybeSingle();

  if (!gallery) return NextResponse.json({ error: 'Gallery not found' }, { status: 404 });

  const staff = getSession(req);
  if (!staff && gallery.password_hash && !hasGalleryAccess(Number(gallery.id))) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 403 });
  }
  if (!staff && !gallery.allow_downloads) {
    return NextResponse.json({ error: 'Downloads disabled' }, { status: 403 });
  }
  if (!staff && gallery.expires_at && new Date(`${gallery.expires_at}T23:59:59Z`).getTime() < Date.now()) {
    return NextResponse.json({ error: 'Gallery expired' }, { status: 403 });
  }

  const scope = req.nextUrl.searchParams.get('scope') || 'all';
  const albumId = req.nextUrl.searchParams.get('albumId');

  const { data: allPhotos } = await sb
    .from('photographs')
    .select('id, filename, storage_path, album_id')
    .eq('gallery_id', gallery.id)
    .order('sort_order', { ascending: true });

  let photos = allPhotos ?? [];
  if (scope === 'selected') {
    const { data: sels } = await sb.from('photograph_selections').select('photograph_id').eq('gallery_id', gallery.id);
    const set = new Set((sels ?? []).map((s) => Number(s.photograph_id)));
    photos = photos.filter((p) => set.has(Number(p.id)));
  } else if (scope === 'favourites') {
    const { data: favs } = await sb.from('favourites').select('photograph_id').eq('gallery_id', gallery.id);
    const set = new Set((favs ?? []).map((f) => Number(f.photograph_id)));
    photos = photos.filter((p) => set.has(Number(p.id)));
  } else if (scope === 'album' && albumId) {
    if (!staff && !gallery.allow_album_downloads) {
      return NextResponse.json({ error: 'Album ZIP downloads disabled' }, { status: 403 });
    }
    photos = photos.filter((p) => Number(p.album_id) === Number(albumId));
  }

  if (photos.length === 0) {
    return NextResponse.json({ error: 'No photographs available for this download selection.' }, { status: 400 });
  }

  const zip = new JSZip();
  for (let idx = 0; idx < photos.length; idx++) {
    const p = photos[idx];
    let buf: Buffer | null = null;
    if (String(p.storage_path).startsWith('seed/')) {
      const pubFile = path.join(process.cwd(), 'public', 'images', path.basename(String(p.storage_path)));
      if (fs.existsSync(pubFile)) buf = fs.readFileSync(pubFile);
    } else {
      const { data: blob } = await sb.storage.from(PRIVATE_GALLERIES_BUCKET).download(String(p.storage_path));
      if (blob) buf = Buffer.from(await blob.arrayBuffer());
    }
    if (buf) {
      zip.file(`${String(idx + 1).padStart(3, '0')}-${sanitizeFilename(String(p.filename))}`, buf);
    }
  }

  const zipBuffer = await zip.generateAsync({ type: 'nodebuffer' });
  const filename = sanitizeFilename(`${params.slug}-${scope}.zip`);
  return new NextResponse(new Uint8Array(zipBuffer), {
    status: 200,
    headers: {
      'Content-Type': 'application/zip',
      'Content-Disposition': `attachment; filename="${filename}"`,
      'Cache-Control': 'private, no-store',
    },
  });
}

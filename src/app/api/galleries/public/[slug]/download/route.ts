import fs from 'fs';
import path from 'path';
import JSZip from 'jszip';
import { NextRequest, NextResponse } from 'next/server';
import { getDb, getPrivateStorageDir, queryAll, queryOne } from '@/lib/db';
import { getSession, hasGalleryAccess } from '@/lib/auth';
import { sanitizeFilename } from '@/lib/security';

export async function GET(req: NextRequest, { params }: { params: { slug: string } }) {
  const db = await getDb();
  const gallery = queryOne<{
    id: number;
    title: string;
    password_hash: string | null;
    allow_downloads: number;
    allow_album_downloads: number;
    expires_at: string | null;
  }>(db, `SELECT id, title, password_hash, allow_downloads, allow_album_downloads, expires_at FROM client_galleries WHERE slug = ?`, [params.slug]);

  if (!gallery) return NextResponse.json({ error: 'Gallery not found' }, { status: 404 });

  const staff = getSession();
  if (!staff && gallery.password_hash && !hasGalleryAccess(gallery.id)) {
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

  let sql = `SELECT p.id, p.filename, p.storage_path FROM photographs p WHERE p.gallery_id = ?`;
  const sqlParams: (string | number | null)[] = [gallery.id];

  if (scope === 'selected') {
    sql = `SELECT p.id, p.filename, p.storage_path FROM photographs p
           INNER JOIN photograph_selections s ON s.photograph_id = p.id
           WHERE p.gallery_id = ?`;
  } else if (scope === 'favourites') {
    sql = `SELECT p.id, p.filename, p.storage_path FROM photographs p
           INNER JOIN favourites f ON f.photograph_id = p.id
           WHERE p.gallery_id = ?`;
  } else if (scope === 'album' && albumId) {
    if (!staff && !gallery.allow_album_downloads) {
      return NextResponse.json({ error: 'Album ZIP downloads disabled' }, { status: 403 });
    }
    sql += ` AND p.album_id = ?`;
    sqlParams.push(Number(albumId));
  }

  const photos = queryAll<{ id: number; filename: string; storage_path: string }>(db, sql, sqlParams);
  if (photos.length === 0) {
    return NextResponse.json({ error: 'No photographs available for this download selection.' }, { status: 400 });
  }

  const zip = new JSZip();
  const baseDir = getPrivateStorageDir();
  photos.forEach((p, idx) => {
    const abs = path.resolve(baseDir, p.storage_path);
    let data: Buffer | null = null;
    if (abs.startsWith(path.resolve(baseDir)) && fs.existsSync(abs)) {
      data = fs.readFileSync(abs);
    } else {
      const pubFallback = path.join(process.cwd(), 'public', 'images', path.basename(p.storage_path));
      if (fs.existsSync(pubFallback)) data = fs.readFileSync(pubFallback);
    }
    if (data) {
      zip.file(`${String(idx + 1).padStart(3, '0')}-${sanitizeFilename(p.filename)}`, data);
    }
  });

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

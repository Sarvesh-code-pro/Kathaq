import fs from 'fs';
import path from 'path';
import { NextRequest, NextResponse } from 'next/server';
import { getDb, getPrivateStorageDir, execSql, queryOne } from '@/lib/db';
import { requireRole } from '@/lib/auth';
import { detectImageMagicBytes, sanitizeFilename, sha256Hex, createSignedMediaUrl } from '@/lib/security';
import { inferCategoryFromText, suggestPhotoCaption, suggestTagsFromText } from '@/lib/ai';
import { logActivity } from '@/lib/audit';

const MAX_BYTES = (Number(process.env.MAX_UPLOAD_MB) || 25) * 1024 * 1024;

export async function POST(req: NextRequest, { params }: { params: { id: string } }) {
  const session = requireRole(['admin', 'editor']);
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const galleryId = Number(params.id);
  const db = await getDb();
  const gallery = queryOne<{ id: number; title: string }>(db, `SELECT id, title FROM client_galleries WHERE id = ?`, [galleryId]);
  if (!gallery) return NextResponse.json({ error: 'Gallery not found' }, { status: 404 });

  const formData = await req.formData().catch(() => null);
  if (!formData) return NextResponse.json({ error: 'Invalid upload payload' }, { status: 400 });

  const albumIdRaw = formData.get('album_id');
  const albumId = albumIdRaw && Number(albumIdRaw) > 0 ? Number(albumIdRaw) : null;
  const file = formData.get('file');
  // Node 18.13 does not expose global `File`, so duck-type safely
  if (!file || typeof file === 'string' || typeof file.arrayBuffer !== 'function') {
    return NextResponse.json({ error: 'No image file provided' }, { status: 400 });
  }
  const fileSize = typeof file.size === 'number' ? file.size : 0;
  if (fileSize > MAX_BYTES) {
    return NextResponse.json({ error: `File exceeds ${MAX_BYTES / (1024 * 1024)} MB limit` }, { status: 400 });
  }

  const buffer = Buffer.from(await file.arrayBuffer());
  const detected = detectImageMagicBytes(buffer);
  if (!detected) {
    return NextResponse.json(
      { error: 'Unsupported or corrupted file. Only genuine JPEG, PNG, WebP, or AVIF images are allowed.' },
      { status: 400 }
    );
  }

  const hash = sha256Hex(buffer);
  const duplicate = queryOne<{ id: number; filename: string }>(
    db,
    `SELECT id, filename FROM photographs WHERE gallery_id = ? AND content_hash = ? LIMIT 1`,
    [galleryId, hash]
  );

  const rawFileName = typeof (file as { name?: string }).name === 'string' ? (file as { name: string }).name : 'photograph.jpg';
  const safeName = sanitizeFilename(rawFileName);
  const uniqueDiskName = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}-${safeName}`;
  const relDir = path.join('galleries', `g-${galleryId}`);
  const absDir = path.join(getPrivateStorageDir(), relDir);
  fs.mkdirSync(absDir, { recursive: true });
  const absPath = path.join(absDir, uniqueDiskName);
  fs.writeFileSync(absPath, buffer);

  const maxSort = queryOne<{ m: number }>(db, `SELECT COALESCE(MAX(sort_order), 0) AS m FROM photographs WHERE gallery_id = ?`, [galleryId])?.m ?? 0;
  const caption = suggestPhotoCaption(safeName, gallery.title);
  const tags = suggestTagsFromText(`${safeName} ${gallery.title}`, 6);
  const category = inferCategoryFromText(`${safeName} ${gallery.title}`);

  const inserted = execSql(
    db,
    `INSERT INTO photographs (
      gallery_id, album_id, filename, storage_path, mime_type, size_bytes,
      aspect_ratio, content_hash, caption, ai_tags, ai_category, sort_order
    ) VALUES (?, ?, ?, ?, ?, ?, 'landscape', ?, ?, ?, ?, ?)`,
    [
      galleryId,
      albumId,
      safeName,
      `galleries/g-${galleryId}/${uniqueDiskName}`,
      detected.mime,
      buffer.length,
      hash,
      caption,
      JSON.stringify(tags),
      category,
      maxSort + 1,
    ]
  );

  await logActivity({
    actorUserId: session.uid,
    actorLabel: session.name,
    action: 'photo.uploaded',
    entityType: 'photograph',
    entityId: inserted.lastInsertRowId,
    metadata: { gallery_id: galleryId, filename: safeName, duplicate_of: duplicate?.filename ?? null },
  });

  return NextResponse.json(
    {
      id: inserted.lastInsertRowId,
      filename: safeName,
      size_bytes: buffer.length,
      duplicate_warning: duplicate ? `Matches existing file "${duplicate.filename}"` : null,
      preview_url: createSignedMediaUrl(inserted.lastInsertRowId, galleryId),
      caption,
      ai_tags: tags,
    },
    { status: 201 }
  );
}

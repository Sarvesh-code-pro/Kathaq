import { NextRequest, NextResponse } from 'next/server';
import { getSupabaseAdminClient, PRIVATE_GALLERIES_BUCKET } from '@/lib/supabase/server';
import { requireRole } from '@/lib/auth';
import { detectImageMagicBytes, sanitizeFilename, sha256Hex, createSignedMediaUrl } from '@/lib/security';
import { inferCategoryFromText, suggestPhotoCaption, suggestTagsFromText } from '@/lib/ai';
import { logActivity } from '@/lib/audit';

export const dynamic = 'force-dynamic';

const MAX_BYTES = (Number(process.env.MAX_UPLOAD_MB) || 25) * 1024 * 1024;

export async function POST(req: NextRequest, { params }: { params: { id: string } }) {
  try {
    const session = requireRole(['admin', 'editor'], req);
    if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

    const galleryId = Number(params.id);
    const sb = getSupabaseAdminClient();
    const { data: gallery } = await sb.from('client_galleries').select('id, title').eq('id', galleryId).maybeSingle();
    if (!gallery) return NextResponse.json({ error: 'Gallery not found' }, { status: 404 });

    const formData = await req.formData().catch(() => null);
    if (!formData) return NextResponse.json({ error: 'Invalid upload payload' }, { status: 400 });

    const albumIdRaw = formData.get('album_id');
    const albumId = albumIdRaw && Number(albumIdRaw) > 0 ? Number(albumIdRaw) : null;
    const file = formData.get('file');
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
    const { data: duplicate } = await sb
      .from('photographs')
      .select('id, filename')
      .eq('gallery_id', galleryId)
      .eq('content_hash', hash)
      .limit(1)
      .maybeSingle();

    const rawFileName = typeof (file as { name?: string }).name === 'string' ? (file as { name: string }).name : 'photograph.jpg';
    const safeName = sanitizeFilename(rawFileName);
    const uniqueDiskName = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}-${safeName}`;
    const storagePath = `galleries/g-${galleryId}/${uniqueDiskName}`;

    const { error: upErr } = await sb.storage
      .from(PRIVATE_GALLERIES_BUCKET)
      .upload(storagePath, buffer, { contentType: detected.mime, upsert: true });
    if (upErr) throw new Error(upErr.message);

    const { count } = await sb.from('photographs').select('*', { count: 'exact', head: true }).eq('gallery_id', galleryId);
    const caption = suggestPhotoCaption(safeName, gallery.title);
    const tags = suggestTagsFromText(`${safeName} ${gallery.title}`, 6);
    const category = inferCategoryFromText(`${safeName} ${gallery.title}`);

    const { data: inserted, error: dbErr } = await sb.from('photographs').insert({
      gallery_id: galleryId,
      album_id: albumId,
      filename: safeName,
      storage_path: storagePath,
      mime_type: detected.mime,
      size_bytes: buffer.length,
      aspect_ratio: 'landscape',
      content_hash: hash,
      caption,
      ai_tags: tags,
      ai_category: category,
      sort_order: (count ?? 0) + 1,
    }).select('id').single();

    if (dbErr || !inserted) throw new Error(dbErr?.message || 'Database insert failed');

    await logActivity({
      actorUserId: session.uid,
      actorLabel: session.name,
      action: 'photo.uploaded',
      entityType: 'photograph',
      entityId: inserted.id,
      metadata: { gallery_id: galleryId, filename: safeName, storage: 'supabase-private' },
    });

    return NextResponse.json(
      {
        id: inserted.id,
        filename: safeName,
        size_bytes: buffer.length,
        duplicate_warning: duplicate ? `Matches existing file "${duplicate.filename}"` : null,
        preview_url: createSignedMediaUrl(Number(inserted.id), galleryId),
        caption,
        ai_tags: tags,
      },
      { status: 201 }
    );
  } catch (err) {
    console.error('[POST /api/galleries/[id]/upload]', err);
    return NextResponse.json({ error: err instanceof Error ? err.message : 'Upload failed' }, { status: 500 });
  }
}

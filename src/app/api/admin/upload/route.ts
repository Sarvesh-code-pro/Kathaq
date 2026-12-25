import fs from 'fs';
import path from 'path';
import { NextRequest, NextResponse } from 'next/server';
import { requireRole } from '@/lib/auth';
import { detectImageMagicBytes, sanitizeFilename } from '@/lib/security';
import { getSupabaseAdminClient, PORTFOLIO_BUCKET } from '@/lib/supabase/server';
import { logActivity } from '@/lib/audit';

export const dynamic = 'force-dynamic';

const PUBLIC_IMAGES_DIR = path.join(process.cwd(), 'public', 'images');
const MAX_BYTES = (Number(process.env.MAX_UPLOAD_MB) || 25) * 1024 * 1024;

function listLocalImages(dir: string, urlPrefix: string): { name: string; url: string; size: number }[] {
  if (!fs.existsSync(dir)) return [];
  return fs
    .readdirSync(dir)
    .filter((f) => /\.(jpe?g|png|webp|avif)$/i.test(f))
    .map((f) => ({ name: f, url: `${urlPrefix}/${f}`, size: fs.statSync(path.join(dir, f)).size }))
    .sort((a, b) => a.name.localeCompare(b.name));
}

export async function GET(req: NextRequest) {
  const session = requireRole(['admin', 'editor', 'viewer'], req);
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const sb = getSupabaseAdminClient();
  const { data: stored } = await sb.storage.from(PORTFOLIO_BUCKET).list('uploads', {
    limit: 100,
    sortBy: { column: 'created_at', order: 'desc' },
  });

  const cloudItems = (stored ?? [])
    .filter((f) => /\.(jpe?g|png|webp|avif)$/i.test(f.name))
    .map((f) => {
      const { data: pub } = sb.storage.from(PORTFOLIO_BUCKET).getPublicUrl(`uploads/${f.name}`);
      return { name: f.name, url: pub.publicUrl, size: f.metadata?.size ?? 0 };
    });

  const builtIn = listLocalImages(PUBLIC_IMAGES_DIR, '/images');
  return NextResponse.json({ media: [...cloudItems, ...builtIn] });
}

export async function POST(req: NextRequest) {
  try {
    const session = requireRole(['admin', 'editor'], req);
    if (!session) return NextResponse.json({ error: 'Unauthorized — please sign in again.' }, { status: 401 });

    const formData = await req.formData().catch(() => null);
    if (!formData) return NextResponse.json({ error: 'Invalid upload request.' }, { status: 400 });

    const entry = formData.get('file');
    if (!entry || typeof entry === 'string' || typeof entry.arrayBuffer !== 'function') {
      return NextResponse.json({ error: 'No image file provided.' }, { status: 400 });
    }

    const fileSize = typeof entry.size === 'number' ? entry.size : 0;
    if (fileSize > MAX_BYTES) {
      return NextResponse.json({ error: `File exceeds ${MAX_BYTES / (1024 * 1024)} MB limit.` }, { status: 400 });
    }

    const buffer = Buffer.from(await entry.arrayBuffer());
    const detected = detectImageMagicBytes(buffer);
    if (!detected) {
      return NextResponse.json({ error: 'Only genuine JPEG, PNG, WebP, or AVIF images are allowed.' }, { status: 400 });
    }

    const rawName = typeof (entry as { name?: string }).name === 'string' ? (entry as { name: string }).name : 'image';
    const cleanName = sanitizeFilename(rawName.replace(/\.[^.]+$/, '')) || 'image';
    const diskName = `${Date.now()}-${cleanName}.${detected.ext}`;

    const sb = getSupabaseAdminClient();
    const { error: upErr } = await sb.storage
      .from(PORTFOLIO_BUCKET)
      .upload(`uploads/${diskName}`, buffer, { contentType: detected.mime, upsert: true });

    if (upErr) throw new Error(upErr.message);

    const { data: pub } = sb.storage.from(PORTFOLIO_BUCKET).getPublicUrl(`uploads/${diskName}`);

    await logActivity({
      actorUserId: session.uid,
      actorLabel: session.name,
      action: 'media.uploaded',
      entityType: 'public_media',
      entityId: diskName,
      metadata: { url: pub.publicUrl, size: buffer.length, storage: 'supabase' },
    });

    return NextResponse.json({ url: pub.publicUrl, name: diskName, size: buffer.length }, { status: 201 });
  } catch (err) {
    console.error('[POST /api/admin/upload]', err);
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Server upload failed.' },
      { status: 500 }
    );
  }
}

import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { getSupabaseAdminClient } from '@/lib/supabase/server';
import { requireRole } from '@/lib/auth';
import { createSignedMediaUrl, hashPassword, sanitizePlain } from '@/lib/security';
import { logActivity } from '@/lib/audit';

export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest, { params }: { params: { id: string } }) {
  const session = requireRole(['admin', 'editor', 'viewer'], req);
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const id = Number(params.id);
  const sb = getSupabaseAdminClient();
  const { data: gallery } = await sb.from('client_galleries').select('*').eq('id', id).maybeSingle();
  if (!gallery) return NextResponse.json({ error: 'Gallery not found' }, { status: 404 });

  const [{ data: albums }, { data: rawPhotos }, { data: favs }, { data: sels }] = await Promise.all([
    sb.from('albums').select('*').eq('gallery_id', id).order('sort_order', { ascending: true }),
    sb.from('photographs').select('*').eq('gallery_id', id).order('sort_order', { ascending: true }),
    sb.from('favourites').select('photograph_id').eq('gallery_id', id),
    sb.from('photograph_selections').select('photograph_id, comment, purpose').eq('gallery_id', id),
  ]);

  const favSet = new Set((favs ?? []).map((f) => Number(f.photograph_id)));
  const selMap = new Map((sels ?? []).map((s) => [Number(s.photograph_id), s]));
  const albumCounts = new Map<number, number>();
  for (const p of rawPhotos ?? []) {
    if (p.album_id) albumCounts.set(Number(p.album_id), (albumCounts.get(Number(p.album_id)) ?? 0) + 1);
  }

  const photos = (rawPhotos ?? []).map((p) => {
    const pid = Number(p.id);
    const sel = selMap.get(pid);
    return {
      ...p,
      ai_tags: Array.isArray(p.ai_tags) ? p.ai_tags : [],
      is_favourite: favSet.has(pid),
      is_selected: Boolean(sel),
      selection_comment: sel?.comment ?? '',
      selection_purpose: sel?.purpose ?? 'album',
      preview_url: createSignedMediaUrl(pid, id, { ttlSeconds: 3600 }),
      download_url: createSignedMediaUrl(pid, id, { download: true, ttlSeconds: 3600 }),
    };
  });

  const { password_hash, ...safeGallery } = gallery as Record<string, unknown>;
  return NextResponse.json({
    gallery: {
      ...safeGallery,
      has_password: Boolean(password_hash),
      allow_downloads: Boolean(safeGallery.allow_downloads),
      allow_album_downloads: Boolean(safeGallery.allow_album_downloads),
      watermark_enabled: Boolean(safeGallery.watermark_enabled),
      selection_submitted: Boolean(safeGallery.selection_submitted),
    },
    albums: (albums ?? []).map((a) => ({ ...a, photo_count: albumCounts.get(Number(a.id)) ?? 0 })),
    photos,
  });
}

const patchSchema = z.object({
  title: z.string().min(2).max(160).optional(),
  couple_or_client: z.string().min(2).max(160).optional(),
  event_name: z.string().max(160).nullable().optional(),
  event_date: z.string().max(40).nullable().optional(),
  location: z.string().max(180).nullable().optional(),
  new_password: z.string().max(120).optional(),
  remove_password: z.boolean().optional(),
  allow_downloads: z.boolean().optional(),
  allow_album_downloads: z.boolean().optional(),
  watermark_enabled: z.boolean().optional(),
  watermark_text: z.string().max(80).optional(),
  expires_at: z.string().max(40).nullable().optional(),
  selection_limit: z.number().int().positive().nullable().optional(),
  cover_photo_id: z.number().int().positive().nullable().optional(),
  status: z.enum(['draft', 'active', 'archived']).optional(),
  photo_order: z.array(z.number().int().positive()).optional(),
});

export async function PATCH(req: NextRequest, { params }: { params: { id: string } }) {
  const session = requireRole(['admin', 'editor'], req);
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const id = Number(params.id);
  const body = await req.json().catch(() => null);
  const parsed = patchSchema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: 'Invalid update data' }, { status: 400 });

  const sb = getSupabaseAdminClient();
  const d = parsed.data;

  if (d.photo_order && d.photo_order.length > 0) {
    await Promise.all(
      d.photo_order.map((pid, idx) =>
        sb.from('photographs').update({ sort_order: idx + 1 }).eq('id', pid).eq('gallery_id', id)
      )
    );
  }

  const patch: Record<string, unknown> = { updated_at: new Date().toISOString() };
  if (d.title !== undefined) patch.title = sanitizePlain(d.title, 160);
  if (d.couple_or_client !== undefined) patch.couple_or_client = sanitizePlain(d.couple_or_client, 160);
  if (d.event_name !== undefined) patch.event_name = d.event_name ? sanitizePlain(d.event_name, 160) : null;
  if (d.event_date !== undefined) patch.event_date = d.event_date ? sanitizePlain(d.event_date, 40) : null;
  if (d.location !== undefined) patch.location = d.location ? sanitizePlain(d.location, 180) : null;
  if (d.remove_password) patch.password_hash = null;
  else if (d.new_password && d.new_password.trim()) patch.password_hash = hashPassword(d.new_password.trim());
  if (d.allow_downloads !== undefined) patch.allow_downloads = d.allow_downloads;
  if (d.allow_album_downloads !== undefined) patch.allow_album_downloads = d.allow_album_downloads;
  if (d.watermark_enabled !== undefined) patch.watermark_enabled = d.watermark_enabled;
  if (d.watermark_text !== undefined) patch.watermark_text = sanitizePlain(d.watermark_text, 80);
  if (d.expires_at !== undefined) patch.expires_at = d.expires_at ? sanitizePlain(d.expires_at, 40) : null;
  if (d.selection_limit !== undefined) patch.selection_limit = d.selection_limit;
  if (d.cover_photo_id !== undefined) patch.cover_photo_id = d.cover_photo_id;
  if (d.status !== undefined) patch.status = d.status;

  await sb.from('client_galleries').update(patch).eq('id', id);

  await logActivity({
    actorUserId: session.uid,
    actorLabel: session.name,
    action: 'gallery.updated',
    entityType: 'client_gallery',
    entityId: id,
    metadata: { status: d.status, watermark: d.watermark_enabled, downloads: d.allow_downloads },
  });

  return NextResponse.json({ ok: true });
}

export async function DELETE(req: NextRequest, { params }: { params: { id: string } }) {
  const session = requireRole(['admin'], req);
  if (!session) return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  const sb = getSupabaseAdminClient();
  await sb.from('client_galleries').delete().eq('id', Number(params.id));
  return NextResponse.json({ ok: true });
}

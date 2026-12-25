import { NextRequest, NextResponse } from 'next/server';
import { getSupabaseAdminClient } from '@/lib/supabase/server';
import { requireRole } from '@/lib/auth';
import { generateEditorialSuggestions, getActiveAiProvider, scorePhotoMatch } from '@/lib/ai';
import { createSignedMediaUrl } from '@/lib/security';
import { logActivity } from '@/lib/audit';

export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  const session = requireRole(['admin', 'editor', 'viewer'], req);
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const sb = getSupabaseAdminClient();
  const mode = req.nextUrl.searchParams.get('mode') || 'overview';
  const query = req.nextUrl.searchParams.get('q') || '';

  const { data: rawPhotos } = await sb
    .from('photographs')
    .select('*, client_galleries(title)')
    .order('created_at', { ascending: false });

  const photos = (rawPhotos ?? []).map((p) => {
    const galleryObj = p.client_galleries as { title?: string } | null;
    return {
      ...p,
      gallery_title: galleryObj?.title || '',
      ai_tags: Array.isArray(p.ai_tags) ? (p.ai_tags as string[]) : [],
      preview_url: createSignedMediaUrl(Number(p.id), Number(p.gallery_id)),
    };
  });

  if (mode === 'duplicates') {
    const groups = new Map<string, typeof photos>();
    for (const p of photos) {
      const h = String(p.content_hash || '');
      if (!h) continue;
      const arr = groups.get(h) ?? [];
      arr.push(p);
      groups.set(h, arr);
    }
    const duplicates = Array.from(groups.values()).filter((g) => g.length > 1);
    return NextResponse.json({ provider: getActiveAiProvider(), duplicates, totalScanned: photos.length });
  }

  if (mode === 'search') {
    const scored = photos
      .map((p) => ({
        ...p,
        score: scorePhotoMatch(
          {
            filename: String(p.filename || ''),
            caption: String(p.caption || ''),
            ai_tags: p.ai_tags,
            ai_category: (p.ai_category as string | null) ?? null,
          },
          query
        ),
      }))
      .filter((p) => !query || p.score > 0)
      .sort((a, b) => b.score - a.score);
    return NextResponse.json({ provider: getActiveAiProvider(), results: scored });
  }

  return NextResponse.json({
    provider: getActiveAiProvider(),
    totalPhotos: photos.length,
    photos: photos.slice(0, 24),
  });
}

export async function POST(req: NextRequest) {
  const session = requireRole(['admin', 'editor'], req);
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  const body = await req.json().catch(() => null);
  if (!body) return NextResponse.json({ error: 'Invalid payload' }, { status: 400 });

  if (body.action === 'apply_photo_metadata' && body.photo_id) {
    const sb = getSupabaseAdminClient();
    await sb.from('photographs').update({
      caption: String(body.caption || '').slice(0, 500),
      ai_tags: Array.isArray(body.tags) ? body.tags.slice(0, 12) : [],
      ai_category: String(body.category || 'Editorial').slice(0, 60),
    }).eq('id', Number(body.photo_id));
    await logActivity({
      actorUserId: session.uid,
      actorLabel: session.name,
      action: 'ai.metadata_applied',
      entityType: 'photograph',
      entityId: body.photo_id,
    });
    return NextResponse.json({ ok: true });
  }

  const suggestion = await generateEditorialSuggestions({
    title: String(body.title || 'Editorial Story'),
    category: body.category ? String(body.category) : undefined,
    location: body.location ? String(body.location) : undefined,
    eventDate: body.eventDate ? String(body.eventDate) : undefined,
    notes: body.notes ? String(body.notes) : undefined,
    filename: body.filename ? String(body.filename) : undefined,
  });

  return NextResponse.json({ suggestion });
}

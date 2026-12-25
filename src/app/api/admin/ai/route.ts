import { NextRequest, NextResponse } from 'next/server';
import { getDb, queryAll, safeJsonParse, execSql } from '@/lib/db';
import { requireRole } from '@/lib/auth';
import { generateEditorialSuggestions, getActiveAiProvider, scorePhotoMatch } from '@/lib/ai';
import { createSignedMediaUrl } from '@/lib/security';
import { logActivity } from '@/lib/audit';

export async function GET(req: NextRequest) {
  const session = requireRole(['admin', 'editor', 'viewer']);
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const db = await getDb();
  const mode = req.nextUrl.searchParams.get('mode') || 'overview';
  const query = req.nextUrl.searchParams.get('q') || '';

  const photos = queryAll<Record<string, unknown>>(
    db,
    `SELECT p.*, g.title AS gallery_title FROM photographs p
     LEFT JOIN client_galleries g ON g.id = p.gallery_id
     ORDER BY p.created_at DESC`
  ).map((p) => ({
    ...p,
    ai_tags: safeJsonParse<string[]>(p.ai_tags, []),
    preview_url: createSignedMediaUrl(Number(p.id), Number(p.gallery_id)),
  }));

  if (mode === 'duplicates') {
    const groups = new Map<string, typeof photos>();
    for (const p of photos) {
      const h = String((p as Record<string, unknown>).content_hash || '');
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
            filename: String((p as Record<string, unknown>).filename || ''),
            caption: String((p as Record<string, unknown>).caption || ''),
            ai_tags: p.ai_tags,
            ai_category: ((p as Record<string, unknown>).ai_category as string | null) ?? null,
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
  const session = requireRole(['admin', 'editor']);
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const body = await req.json().catch(() => null);
  if (!body) return NextResponse.json({ error: 'Invalid payload' }, { status: 400 });

  if (body.action === 'apply_photo_metadata' && body.photo_id) {
    const db = await getDb();
    execSql(
      db,
      `UPDATE photographs SET caption = ?, ai_tags = ?, ai_category = ? WHERE id = ?`,
      [
        String(body.caption || '').slice(0, 500),
        JSON.stringify(Array.isArray(body.tags) ? body.tags.slice(0, 12) : []),
        String(body.category || 'Editorial').slice(0, 60),
        Number(body.photo_id),
      ]
    );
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

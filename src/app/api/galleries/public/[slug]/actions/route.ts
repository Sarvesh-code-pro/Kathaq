import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { getSupabaseAdminClient } from '@/lib/supabase/server';
import { hasGalleryAccess } from '@/lib/auth';
import { sanitizePlain } from '@/lib/security';
import { logActivity } from '@/lib/audit';

export const dynamic = 'force-dynamic';

const actionSchema = z.discriminatedUnion('type', [
  z.object({ type: z.literal('toggle_favourite'), photograph_id: z.number().int().positive() }),
  z.object({
    type: z.literal('toggle_selection'),
    photograph_id: z.number().int().positive(),
    comment: z.string().max(500).optional(),
    purpose: z.enum(['album', 'print', 'retouch']).optional(),
  }),
  z.object({
    type: z.literal('update_selection_comment'),
    photograph_id: z.number().int().positive(),
    comment: z.string().max(500),
    purpose: z.enum(['album', 'print', 'retouch']).optional(),
  }),
  z.object({
    type: z.literal('submit_selections'),
    note: z.string().max(1500).optional().default(''),
  }),
]);

export async function POST(req: NextRequest, { params }: { params: { slug: string } }) {
  const sb = getSupabaseAdminClient();
  const { data: gallery } = await sb
    .from('client_galleries')
    .select('id, title, password_hash, selection_limit')
    .eq('slug', params.slug)
    .maybeSingle();

  if (!gallery) return NextResponse.json({ error: 'Gallery not found' }, { status: 404 });
  if (gallery.password_hash && !hasGalleryAccess(Number(gallery.id))) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 403 });
  }

  const body = await req.json().catch(() => null);
  const parsed = actionSchema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: 'Invalid action payload' }, { status: 400 });

  const d = parsed.data;

  if (d.type === 'toggle_favourite') {
    const { data: existing } = await sb
      .from('favourites')
      .select('id')
      .eq('gallery_id', gallery.id)
      .eq('photograph_id', d.photograph_id)
      .maybeSingle();
    if (existing) {
      await sb.from('favourites').delete().eq('id', existing.id);
      return NextResponse.json({ is_favourite: false });
    }
    await sb.from('favourites').insert({ gallery_id: gallery.id, photograph_id: d.photograph_id });
    return NextResponse.json({ is_favourite: true });
  }

  if (d.type === 'toggle_selection') {
    const { data: existing } = await sb
      .from('photograph_selections')
      .select('id')
      .eq('gallery_id', gallery.id)
      .eq('photograph_id', d.photograph_id)
      .maybeSingle();
    if (existing) {
      await sb.from('photograph_selections').delete().eq('id', existing.id);
      return NextResponse.json({ is_selected: false });
    }
    const { count } = await sb
      .from('photograph_selections')
      .select('*', { count: 'exact', head: true })
      .eq('gallery_id', gallery.id);
    if (gallery.selection_limit && (count ?? 0) >= gallery.selection_limit) {
      return NextResponse.json(
        { error: `Selection limit of ${gallery.selection_limit} photographs reached.` },
        { status: 400 }
      );
    }
    await sb.from('photograph_selections').insert({
      gallery_id: gallery.id,
      photograph_id: d.photograph_id,
      comment: sanitizePlain(d.comment ?? '', 500),
      purpose: d.purpose ?? 'album',
    });
    return NextResponse.json({ is_selected: true });
  }

  if (d.type === 'update_selection_comment') {
    await sb.from('photograph_selections').upsert(
      {
        gallery_id: gallery.id,
        photograph_id: d.photograph_id,
        comment: sanitizePlain(d.comment, 500),
        purpose: d.purpose ?? 'album',
        updated_at: new Date().toISOString(),
      },
      { onConflict: 'gallery_id,photograph_id' }
    );
    return NextResponse.json({ ok: true });
  }

  if (d.type === 'submit_selections') {
    const { count } = await sb
      .from('photograph_selections')
      .select('*', { count: 'exact', head: true })
      .eq('gallery_id', gallery.id);
    await sb.from('client_galleries').update({
      selection_submitted: true,
      selection_submitted_at: new Date().toISOString(),
      selection_note: sanitizePlain(d.note, 1500),
    }).eq('id', gallery.id);
    await logActivity({
      actorLabel: `Client (${gallery.title})`,
      action: 'gallery.selection_submitted',
      entityType: 'client_gallery',
      entityId: gallery.id,
      metadata: { count: count ?? 0, note: d.note },
    });
    return NextResponse.json({ ok: true, count: count ?? 0 });
  }

  return NextResponse.json({ ok: true });
}

import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { getSupabaseAdminClient } from '@/lib/supabase/server';
import { requireRole } from '@/lib/auth';
import { sanitizePlain } from '@/lib/security';

export const dynamic = 'force-dynamic';

const albumSchema = z.object({
  name: z.string().min(1).max(120),
  description: z.string().max(400).optional().default(''),
});

export async function POST(req: NextRequest, { params }: { params: { id: string } }) {
  const session = requireRole(['admin', 'editor'], req);
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const galleryId = Number(params.id);
  const body = await req.json().catch(() => null);
  const parsed = albumSchema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: 'Invalid album name' }, { status: 400 });

  const sb = getSupabaseAdminClient();
  const { count } = await sb.from('albums').select('*', { count: 'exact', head: true }).eq('gallery_id', galleryId);
  const { data, error } = await sb.from('albums').insert({
    gallery_id: galleryId,
    name: sanitizePlain(parsed.data.name, 120),
    description: sanitizePlain(parsed.data.description, 400),
    sort_order: (count ?? 0) + 1,
  }).select('id').single();

  if (error || !data) return NextResponse.json({ error: error?.message || 'Failed' }, { status: 500 });
  return NextResponse.json({ id: data.id, name: parsed.data.name }, { status: 201 });
}

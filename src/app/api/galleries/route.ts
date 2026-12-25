import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { getSupabaseAdminClient } from '@/lib/supabase/server';
import { getAllGalleriesAdmin } from '@/lib/queries';
import { requireRole } from '@/lib/auth';
import { hashPassword, sanitizePlain, slugify } from '@/lib/security';
import { logActivity } from '@/lib/audit';

export const dynamic = 'force-dynamic';

const createGallerySchema = z.object({
  title: z.string().min(2).max(160),
  couple_or_client: z.string().min(2).max(160),
  slug: z.string().max(120).optional(),
  event_name: z.string().max(160).optional().default(''),
  event_date: z.string().max(40).optional().default(''),
  location: z.string().max(180).optional().default(''),
  password: z.string().max(120).optional().default(''),
  allow_downloads: z.boolean().optional().default(true),
  allow_album_downloads: z.boolean().optional().default(true),
  watermark_enabled: z.boolean().optional().default(false),
  watermark_text: z.string().max(80).optional().default('KATHAQ'),
  expires_at: z.string().max(40).optional().default(''),
  selection_limit: z.number().int().positive().nullable().optional().default(null),
  cover_fallback_url: z.string().max(300).optional().default('/images/hero-1.jpg'),
});

export async function GET(req: NextRequest) {
  const session = requireRole(['admin', 'editor', 'viewer'], req);
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  const galleries = await getAllGalleriesAdmin();
  return NextResponse.json({ galleries });
}

export async function POST(req: NextRequest) {
  const session = requireRole(['admin', 'editor'], req);
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const body = await req.json().catch(() => null);
  const parsed = createGallerySchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues[0]?.message || 'Invalid gallery details' }, { status: 400 });
  }

  const d = parsed.data;
  const sb = getSupabaseAdminClient();
  let slug = slugify(d.slug || d.title) || `gallery-${Date.now()}`;
  const { data: exists } = await sb.from('client_galleries').select('id').eq('slug', slug).maybeSingle();
  if (exists) slug = `${slug}-${Math.floor(Math.random() * 900 + 100)}`;

  const pwHash = d.password.trim() ? hashPassword(d.password.trim()) : null;
  const { data: inserted, error } = await sb.from('client_galleries').insert({
    slug,
    title: sanitizePlain(d.title, 160),
    couple_or_client: sanitizePlain(d.couple_or_client, 160),
    event_name: sanitizePlain(d.event_name, 160) || null,
    event_date: sanitizePlain(d.event_date, 40) || null,
    location: sanitizePlain(d.location, 180) || null,
    cover_fallback_url: sanitizePlain(d.cover_fallback_url, 300) || '/images/hero-1.jpg',
    password_hash: pwHash,
    allow_downloads: d.allow_downloads,
    allow_album_downloads: d.allow_album_downloads,
    watermark_enabled: d.watermark_enabled,
    watermark_text: sanitizePlain(d.watermark_text, 80) || 'KATHAQ',
    expires_at: sanitizePlain(d.expires_at, 40) || null,
    selection_limit: d.selection_limit ?? null,
    status: 'active',
  }).select('id, slug').single();

  if (error || !inserted) return NextResponse.json({ error: error?.message || 'Failed' }, { status: 500 });

  await sb.from('albums').insert({
    gallery_id: inserted.id,
    name: 'Highlights',
    description: 'Curated highlights from your day.',
    sort_order: 1,
  });

  await logActivity({
    actorUserId: session.uid,
    actorLabel: session.name,
    action: 'gallery.created',
    entityType: 'client_gallery',
    entityId: inserted.id,
    metadata: { title: d.title, slug, protected: Boolean(pwHash) },
  });

  return NextResponse.json({ id: inserted.id, slug: inserted.slug }, { status: 201 });
}

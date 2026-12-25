import { NextRequest, NextResponse } from 'next/server';
import { getSupabaseAdminClient } from '@/lib/supabase/server';
import { requireRole } from '@/lib/auth';
import { sanitizePlain, slugify } from '@/lib/security';
import { invalidatePublicCache } from '@/lib/queries';

export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  const session = requireRole(['admin', 'editor', 'viewer'], req);
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  const type = req.nextUrl.searchParams.get('type') || 'films';
  const sb = getSupabaseAdminClient();

  if (type === 'testimonials') {
    const { data } = await sb.from('testimonials').select('*').order('sort_order', { ascending: true }).order('id', { ascending: false });
    return NextResponse.json({ items: (data ?? []).map((r) => ({ ...r, is_demo: Boolean(r.is_demo) })) });
  }
  if (type === 'services') {
    const { data } = await sb.from('services').select('*').order('sort_order', { ascending: true }).order('id', { ascending: true });
    return NextResponse.json({
      items: (data ?? []).map((r) => ({
        ...r,
        starting_price: r.starting_price != null ? Number(r.starting_price) : null,
        inclusions: Array.isArray(r.inclusions) ? r.inclusions : [],
        faqs: Array.isArray(r.faqs) ? r.faqs : [],
      })),
    });
  }
  const { data } = await sb.from('films').select('*').order('sort_order', { ascending: true }).order('id', { ascending: false });
  return NextResponse.json({ items: (data ?? []).map((r) => ({ ...r, is_featured: Boolean(r.is_featured) })) });
}

export async function POST(req: NextRequest) {
  const session = requireRole(['admin', 'editor'], req);
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  const body = await req.json().catch(() => null);
  const sb = getSupabaseAdminClient();

  if (body?.type === 'film') {
    const slug = `${slugify(body.title || 'film')}-${Date.now().toString().slice(-4)}`;
    const { data, error } = await sb.from('films').insert({
      slug,
      title: sanitizePlain(body.title || 'Untitled Film', 160),
      subtitle: sanitizePlain(body.subtitle || '', 220),
      category: sanitizePlain(body.category || 'Wedding Film', 80),
      location: sanitizePlain(body.location || '', 160),
      event_date: sanitizePlain(body.event_date || '', 60),
      duration: sanitizePlain(body.duration || '03:00', 20),
      provider: body.provider === 'vimeo' ? 'vimeo' : 'youtube',
      video_url: sanitizePlain(body.video_url || '', 400),
      thumbnail_url: sanitizePlain(body.thumbnail_url || '/images/film-still.jpg', 400),
      description: sanitizePlain(body.description || '', 2000),
      is_featured: Boolean(body.is_featured),
      status: body.status === 'draft' ? 'draft' : 'published',
      sort_order: Number(body.sort_order) || 10,
    }).select('id, slug').single();
    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
    invalidatePublicCache();
    return NextResponse.json({ id: data.id, slug: data.slug }, { status: 201 });
  }

  if (body?.type === 'service') {
    const slug = `${slugify(body.title || 'service')}-${Date.now().toString().slice(-3)}`;
    const { data, error } = await sb.from('services').insert({
      slug,
      title: sanitizePlain(body.title || 'New Service', 160),
      tagline: sanitizePlain(body.tagline || '', 240),
      description: sanitizePlain(body.description || '', 3000),
      cover_image: sanitizePlain(body.cover_image || '/images/hero-1.jpg', 400),
      starting_price: body.starting_price != null && body.starting_price !== '' ? Number(body.starting_price) : null,
      inclusions: Array.isArray(body.inclusions) ? body.inclusions : [],
      faqs: Array.isArray(body.faqs) ? body.faqs : [],
      sort_order: Number(body.sort_order) || 10,
      status: body.status === 'draft' ? 'draft' : 'published',
    }).select('id, slug').single();
    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
    invalidatePublicCache();
    return NextResponse.json({ id: data.id, slug: data.slug }, { status: 201 });
  }

  if (body?.type === 'testimonial') {
    const { data, error } = await sb.from('testimonials').insert({
      client_name: sanitizePlain(body.client_name || 'Client', 120),
      event_label: sanitizePlain(body.event_label || '', 120),
      location: sanitizePlain(body.location || '', 120),
      quote: sanitizePlain(body.quote || '', 1500),
      photo_url: sanitizePlain(body.photo_url || '/images/story-arch.jpg', 400),
      is_demo: Boolean(body.is_demo),
      status: body.status === 'draft' ? 'draft' : 'published',
      sort_order: Number(body.sort_order) || 10,
    }).select('id').single();
    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
    invalidatePublicCache();
    return NextResponse.json({ id: data.id }, { status: 201 });
  }

  return NextResponse.json({ error: 'Unknown content type' }, { status: 400 });
}

export async function PATCH(req: NextRequest) {
  const session = requireRole(['admin', 'editor'], req);
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  const body = await req.json().catch(() => null);
  if (!body?.id || !body?.type) return NextResponse.json({ error: 'Missing type or id' }, { status: 400 });

  const id = Number(body.id);
  const sb = getSupabaseAdminClient();

  if (body.type === 'film') {
    const { error } = await sb.from('films').update({
      title: sanitizePlain(body.title || '', 160),
      subtitle: sanitizePlain(body.subtitle || '', 220),
      category: sanitizePlain(body.category || 'Wedding Film', 80),
      location: sanitizePlain(body.location || '', 160),
      event_date: sanitizePlain(body.event_date || '', 60),
      duration: sanitizePlain(body.duration || '', 20),
      provider: body.provider === 'vimeo' ? 'vimeo' : 'youtube',
      video_url: sanitizePlain(body.video_url || '', 400),
      thumbnail_url: sanitizePlain(body.thumbnail_url || '/images/film-still.jpg', 400),
      description: sanitizePlain(body.description || '', 2000),
      is_featured: Boolean(body.is_featured),
      status: body.status === 'draft' ? 'draft' : 'published',
      sort_order: Number(body.sort_order) || 0,
      updated_at: new Date().toISOString(),
    }).eq('id', id);
    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
    invalidatePublicCache();
    return NextResponse.json({ ok: true });
  }

  if (body.type === 'service') {
    const { error } = await sb.from('services').update({
      title: sanitizePlain(body.title || '', 160),
      tagline: sanitizePlain(body.tagline || '', 240),
      description: sanitizePlain(body.description || '', 3000),
      cover_image: sanitizePlain(body.cover_image || '/images/hero-1.jpg', 400),
      starting_price: body.starting_price != null && body.starting_price !== '' ? Number(body.starting_price) : null,
      inclusions: Array.isArray(body.inclusions) ? body.inclusions : [],
      faqs: Array.isArray(body.faqs) ? body.faqs : [],
      sort_order: Number(body.sort_order) || 0,
      status: body.status === 'draft' ? 'draft' : 'published',
      updated_at: new Date().toISOString(),
    }).eq('id', id);
    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
    invalidatePublicCache();
    return NextResponse.json({ ok: true });
  }

  if (body.type === 'testimonial') {
    const { error } = await sb.from('testimonials').update({
      client_name: sanitizePlain(body.client_name || '', 120),
      event_label: sanitizePlain(body.event_label || '', 120),
      location: sanitizePlain(body.location || '', 120),
      quote: sanitizePlain(body.quote || '', 1500),
      photo_url: sanitizePlain(body.photo_url || '', 400),
      is_demo: Boolean(body.is_demo),
      status: body.status === 'draft' ? 'draft' : 'published',
      sort_order: Number(body.sort_order) || 0,
    }).eq('id', id);
    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
    invalidatePublicCache();
    return NextResponse.json({ ok: true });
  }

  return NextResponse.json({ error: 'Unknown content type' }, { status: 400 });
}

export async function DELETE(req: NextRequest) {
  const session = requireRole(['admin', 'editor'], req);
  if (!session) return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  const type = req.nextUrl.searchParams.get('type');
  const id = Number(req.nextUrl.searchParams.get('id'));
  const sb = getSupabaseAdminClient();
  if (type === 'film') await sb.from('films').delete().eq('id', id);
  if (type === 'service') await sb.from('services').delete().eq('id', id);
  if (type === 'testimonial') await sb.from('testimonials').delete().eq('id', id);
  invalidatePublicCache();
  return NextResponse.json({ ok: true });
}

import { NextRequest, NextResponse } from 'next/server';
import { getDb, queryAll, execSql, safeJsonParse } from '@/lib/db';
import { requireRole } from '@/lib/auth';
import { sanitizePlain, slugify } from '@/lib/security';
import { invalidatePublicCache } from '@/lib/queries';

export async function GET(req: NextRequest) {
  const session = requireRole(['admin', 'editor', 'viewer']);
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  const type = req.nextUrl.searchParams.get('type') || 'films';
  const db = await getDb();

  if (type === 'testimonials') {
    const rows = queryAll<Record<string, unknown>>(db, `SELECT * FROM testimonials ORDER BY sort_order ASC, id DESC`).map(
      (r) => ({ ...r, is_demo: Boolean(r.is_demo) })
    );
    return NextResponse.json({ items: rows });
  }
  if (type === 'services') {
    const rows = queryAll<Record<string, unknown>>(db, `SELECT * FROM services ORDER BY sort_order ASC, id ASC`).map(
      (r) => ({
        ...r,
        inclusions: safeJsonParse(r.inclusions, []),
        faqs: safeJsonParse(r.faqs, []),
      })
    );
    return NextResponse.json({ items: rows });
  }
  const rows = queryAll<Record<string, unknown>>(db, `SELECT * FROM films ORDER BY sort_order ASC, id DESC`).map((r) => ({
    ...r,
    is_featured: Boolean(r.is_featured),
  }));
  return NextResponse.json({ items: rows });
}

export async function POST(req: NextRequest) {
  const session = requireRole(['admin', 'editor']);
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  const body = await req.json().catch(() => null);
  const db = await getDb();

  if (body?.type === 'film') {
    const slug = `${slugify(body.title || 'film')}-${Date.now().toString().slice(-4)}`;
    const res = execSql(
      db,
      `INSERT INTO films (slug, title, subtitle, category, location, event_date, duration, provider, video_url, thumbnail_url, description, is_featured, status, sort_order)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        slug,
        sanitizePlain(body.title || 'Untitled Film', 160),
        sanitizePlain(body.subtitle || '', 220),
        sanitizePlain(body.category || 'Wedding Film', 80),
        sanitizePlain(body.location || '', 160),
        sanitizePlain(body.event_date || '', 60),
        sanitizePlain(body.duration || '03:00', 20),
        body.provider === 'vimeo' ? 'vimeo' : 'youtube',
        sanitizePlain(body.video_url || '', 400),
        sanitizePlain(body.thumbnail_url || '/images/film-still.jpg', 400),
        sanitizePlain(body.description || '', 2000),
        body.is_featured ? 1 : 0,
        body.status === 'draft' ? 'draft' : 'published',
        Number(body.sort_order) || 10,
      ]
    );
    invalidatePublicCache();
    return NextResponse.json({ id: res.lastInsertRowId, slug }, { status: 201 });
  }

  if (body?.type === 'service') {
    const slug = `${slugify(body.title || 'service')}-${Date.now().toString().slice(-3)}`;
    const res = execSql(
      db,
      `INSERT INTO services (slug, title, tagline, description, cover_image, starting_price, inclusions, faqs, sort_order, status)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        slug,
        sanitizePlain(body.title || 'New Service', 160),
        sanitizePlain(body.tagline || '', 240),
        sanitizePlain(body.description || '', 3000),
        sanitizePlain(body.cover_image || '/images/hero-1.jpg', 400),
        body.starting_price != null && body.starting_price !== '' ? Number(body.starting_price) : null,
        JSON.stringify(Array.isArray(body.inclusions) ? body.inclusions : []),
        JSON.stringify(Array.isArray(body.faqs) ? body.faqs : []),
        Number(body.sort_order) || 10,
        body.status === 'draft' ? 'draft' : 'published',
      ]
    );
    invalidatePublicCache();
    return NextResponse.json({ id: res.lastInsertRowId, slug }, { status: 201 });
  }

  if (body?.type === 'testimonial') {
    const res = execSql(
      db,
      `INSERT INTO testimonials (client_name, event_label, location, quote, photo_url, is_demo, status, sort_order)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        sanitizePlain(body.client_name || 'Client', 120),
        sanitizePlain(body.event_label || '', 120),
        sanitizePlain(body.location || '', 120),
        sanitizePlain(body.quote || '', 1500),
        sanitizePlain(body.photo_url || '/images/story-arch.jpg', 400),
        body.is_demo ? 1 : 0,
        body.status === 'draft' ? 'draft' : 'published',
        Number(body.sort_order) || 10,
      ]
    );
    invalidatePublicCache();
    return NextResponse.json({ id: res.lastInsertRowId }, { status: 201 });
  }

  return NextResponse.json({ error: 'Unknown content type' }, { status: 400 });
}

export async function PATCH(req: NextRequest) {
  const session = requireRole(['admin', 'editor']);
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  const body = await req.json().catch(() => null);
  if (!body?.id || !body?.type) return NextResponse.json({ error: 'Missing type or id' }, { status: 400 });

  const id = Number(body.id);
  const db = await getDb();

  if (body.type === 'film') {
    execSql(
      db,
      `UPDATE films SET
        title = ?, subtitle = ?, category = ?, location = ?, event_date = ?, duration = ?,
        provider = ?, video_url = ?, thumbnail_url = ?, description = ?,
        is_featured = ?, status = ?, sort_order = ?, updated_at = datetime('now')
       WHERE id = ?`,
      [
        sanitizePlain(body.title || '', 160),
        sanitizePlain(body.subtitle || '', 220),
        sanitizePlain(body.category || 'Wedding Film', 80),
        sanitizePlain(body.location || '', 160),
        sanitizePlain(body.event_date || '', 60),
        sanitizePlain(body.duration || '', 20),
        body.provider === 'vimeo' ? 'vimeo' : 'youtube',
        sanitizePlain(body.video_url || '', 400),
        sanitizePlain(body.thumbnail_url || '/images/film-still.jpg', 400),
        sanitizePlain(body.description || '', 2000),
        body.is_featured ? 1 : 0,
        body.status === 'draft' ? 'draft' : 'published',
        Number(body.sort_order) || 0,
        id,
      ]
    );
    invalidatePublicCache();
    return NextResponse.json({ ok: true });
  }

  if (body.type === 'service') {
    execSql(
      db,
      `UPDATE services SET
        title = ?, tagline = ?, description = ?, cover_image = ?, starting_price = ?,
        inclusions = ?, faqs = ?, sort_order = ?, status = ?, updated_at = datetime('now')
       WHERE id = ?`,
      [
        sanitizePlain(body.title || '', 160),
        sanitizePlain(body.tagline || '', 240),
        sanitizePlain(body.description || '', 3000),
        sanitizePlain(body.cover_image || '/images/hero-1.jpg', 400),
        body.starting_price != null && body.starting_price !== '' ? Number(body.starting_price) : null,
        JSON.stringify(Array.isArray(body.inclusions) ? body.inclusions : []),
        JSON.stringify(Array.isArray(body.faqs) ? body.faqs : []),
        Number(body.sort_order) || 0,
        body.status === 'draft' ? 'draft' : 'published',
        id,
      ]
    );
    invalidatePublicCache();
    return NextResponse.json({ ok: true });
  }

  if (body.type === 'testimonial') {
    execSql(
      db,
      `UPDATE testimonials SET
        client_name = ?, event_label = ?, location = ?, quote = ?, photo_url = ?,
        is_demo = ?, status = ?, sort_order = ?
       WHERE id = ?`,
      [
        sanitizePlain(body.client_name || '', 120),
        sanitizePlain(body.event_label || '', 120),
        sanitizePlain(body.location || '', 120),
        sanitizePlain(body.quote || '', 1500),
        sanitizePlain(body.photo_url || '', 400),
        body.is_demo ? 1 : 0,
        body.status === 'draft' ? 'draft' : 'published',
        Number(body.sort_order) || 0,
        id,
      ]
    );
    invalidatePublicCache();
    return NextResponse.json({ ok: true });
  }

  return NextResponse.json({ error: 'Unknown content type' }, { status: 400 });
}

export async function DELETE(req: NextRequest) {
  const session = requireRole(['admin', 'editor']);
  if (!session) return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  const type = req.nextUrl.searchParams.get('type');
  const id = Number(req.nextUrl.searchParams.get('id'));
  const db = await getDb();
  if (type === 'film') execSql(db, `DELETE FROM films WHERE id = ?`, [id]);
  if (type === 'service') execSql(db, `DELETE FROM services WHERE id = ?`, [id]);
  if (type === 'testimonial') execSql(db, `DELETE FROM testimonials WHERE id = ?`, [id]);
  invalidatePublicCache();
  return NextResponse.json({ ok: true });
}

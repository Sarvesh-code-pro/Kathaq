import { NextRequest, NextResponse } from 'next/server';
import { getSupabaseAdminClient } from '@/lib/supabase/server';
import { getWebsiteSettings, invalidatePublicCache } from '@/lib/queries';
import { requireRole } from '@/lib/auth';
import { logActivity } from '@/lib/audit';

export const dynamic = 'force-dynamic';

export async function GET() {
  const settings = await getWebsiteSettings();
  return NextResponse.json({ settings }, { headers: { 'Cache-Control': 'no-store' } });
}

export async function PUT(req: NextRequest) {
  const session = requireRole(['admin', 'editor'], req);
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const body = await req.json().catch(() => null);
  if (!body?.key || body?.value === undefined) {
    return NextResponse.json({ error: 'Missing key or value' }, { status: 400 });
  }

  const allowedKeys = ['brand', 'hero_slides', 'about', 'contact', 'seo'];
  if (!allowedKeys.includes(body.key)) {
    return NextResponse.json({ error: 'Invalid settings section' }, { status: 400 });
  }

  const sb = getSupabaseAdminClient();
  const { error } = await sb
    .from('website_settings')
    .upsert({ key: body.key, value: body.value, updated_at: new Date().toISOString() }, { onConflict: 'key' });

  if (error) return NextResponse.json({ error: error.message }, { status: 500 });

  invalidatePublicCache();
  await logActivity({
    actorUserId: session.uid,
    actorLabel: session.name,
    action: 'settings.updated',
    entityType: 'website_settings',
    entityId: body.key,
  });

  return NextResponse.json({ ok: true });
}

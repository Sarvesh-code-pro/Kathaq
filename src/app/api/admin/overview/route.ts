import { NextRequest, NextResponse } from 'next/server';
import { getSupabaseAdminClient } from '@/lib/supabase/server';
import { requireRole } from '@/lib/auth';

export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  const session = requireRole(['admin', 'editor', 'viewer'], req);
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const sb = getSupabaseAdminClient();
  const today = new Date().toISOString().slice(0, 10);

  const [
    enquiriesAll,
    enquiriesNew,
    upcomingBookings,
    confirmedBookings,
    activeGalleries,
    publishedProjects,
    photosMeta,
    recentActivity,
    upcomingList,
    recentEnquiries,
  ] = await Promise.all([
    sb.from('enquiries').select('*', { count: 'exact', head: true }),
    sb.from('enquiries').select('*', { count: 'exact', head: true }).eq('status', 'new'),
    sb.from('bookings').select('*', { count: 'exact', head: true }).gte('event_date', today).neq('status', 'cancelled'),
    sb.from('bookings').select('*', { count: 'exact', head: true }).eq('status', 'confirmed'),
    sb.from('client_galleries').select('*', { count: 'exact', head: true }).eq('status', 'active'),
    sb.from('portfolio_projects').select('*', { count: 'exact', head: true }).eq('status', 'published'),
    sb.from('photographs').select('size_bytes'),
    sb.from('activity_logs').select('*').order('created_at', { ascending: false }).limit(12),
    sb.from('bookings').select('*').gte('event_date', today).neq('status', 'cancelled').order('event_date', { ascending: true }).limit(6),
    sb.from('enquiries').select('id, name, event_type, location, event_date, status, estimated_budget, created_at').order('created_at', { ascending: false }).limit(5),
  ]);

  const storageBytes = (photosMeta.data ?? []).reduce((acc, p) => acc + Number(p.size_bytes || 0), 0);

  return NextResponse.json({
    metrics: {
      totalEnquiries: enquiriesAll.count ?? 0,
      newEnquiries: enquiriesNew.count ?? 0,
      upcomingEvents: upcomingBookings.count ?? 0,
      confirmedBookings: confirmedBookings.count ?? 0,
      activeGalleries: activeGalleries.count ?? 0,
      publishedProjects: publishedProjects.count ?? 0,
      storageBytes,
      totalPhotos: photosMeta.data?.length ?? 0,
    },
    recentActivity: recentActivity.data ?? [],
    upcomingList: upcomingList.data ?? [],
    recentEnquiries: recentEnquiries.data ?? [],
  });
}

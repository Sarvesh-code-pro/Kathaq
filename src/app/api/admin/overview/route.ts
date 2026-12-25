import { NextResponse } from 'next/server';
import { getDb, queryAll, queryOne, safeJsonParse } from '@/lib/db';
import { requireRole } from '@/lib/auth';

export async function GET() {
  const session = requireRole(['admin', 'editor', 'viewer']);
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const db = await getDb();
  const totalEnquiries = queryOne<{ c: number }>(db, `SELECT COUNT(*) AS c FROM enquiries`)?.c ?? 0;
  const newEnquiries = queryOne<{ c: number }>(db, `SELECT COUNT(*) AS c FROM enquiries WHERE status = 'new'`)?.c ?? 0;
  const upcomingEvents = queryOne<{ c: number }>(
    db,
    `SELECT COUNT(*) AS c FROM bookings WHERE event_date >= date('now') AND status != 'cancelled'`
  )?.c ?? 0;
  const confirmedBookings = queryOne<{ c: number }>(
    db,
    `SELECT COUNT(*) AS c FROM bookings WHERE status = 'confirmed'`
  )?.c ?? 0;
  const activeGalleries = queryOne<{ c: number }>(
    db,
    `SELECT COUNT(*) AS c FROM client_galleries WHERE status = 'active'`
  )?.c ?? 0;
  const publishedProjects = queryOne<{ c: number }>(
    db,
    `SELECT COUNT(*) AS c FROM portfolio_projects WHERE status = 'published'`
  )?.c ?? 0;
  const storageBytes = queryOne<{ s: number }>(
    db,
    `SELECT COALESCE(SUM(size_bytes), 0) AS s FROM photographs`
  )?.s ?? 0;
  const totalPhotos = queryOne<{ c: number }>(db, `SELECT COUNT(*) AS c FROM photographs`)?.c ?? 0;

  const recentActivity = queryAll<Record<string, unknown>>(
    db,
    `SELECT * FROM activity_logs ORDER BY created_at DESC, id DESC LIMIT 12`
  ).map((r) => ({ ...r, metadata: safeJsonParse(r.metadata, {}) }));

  const upcomingList = queryAll<Record<string, unknown>>(
    db,
    `SELECT * FROM bookings WHERE event_date >= date('now') AND status != 'cancelled' ORDER BY event_date ASC LIMIT 6`
  );

  const recentEnquiries = queryAll<Record<string, unknown>>(
    db,
    `SELECT id, name, event_type, location, event_date, status, estimated_budget, created_at FROM enquiries ORDER BY created_at DESC LIMIT 5`
  );

  return NextResponse.json({
    metrics: {
      totalEnquiries,
      newEnquiries,
      upcomingEvents,
      confirmedBookings,
      activeGalleries,
      publishedProjects,
      storageBytes,
      totalPhotos,
    },
    recentActivity,
    upcomingList,
    recentEnquiries,
  });
}

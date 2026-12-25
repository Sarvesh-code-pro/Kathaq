import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { getDb, execSql, queryOne } from '@/lib/db';
import { requireRole } from '@/lib/auth';
import { sanitizePlain } from '@/lib/security';

const albumSchema = z.object({
  name: z.string().min(1).max(120),
  description: z.string().max(400).optional().default(''),
});

export async function POST(req: NextRequest, { params }: { params: { id: string } }) {
  const session = requireRole(['admin', 'editor']);
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

  const galleryId = Number(params.id);
  const body = await req.json().catch(() => null);
  const parsed = albumSchema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: 'Invalid album name' }, { status: 400 });

  const db = await getDb();
  const maxSort = queryOne<{ m: number }>(db, `SELECT COALESCE(MAX(sort_order), 0) AS m FROM albums WHERE gallery_id = ?`, [galleryId])?.m ?? 0;
  const inserted = execSql(
    db,
    `INSERT INTO albums (gallery_id, name, description, sort_order) VALUES (?, ?, ?, ?)`,
    [galleryId, sanitizePlain(parsed.data.name, 120), sanitizePlain(parsed.data.description, 400), maxSort + 1]
  );
  return NextResponse.json({ id: inserted.lastInsertRowId, name: parsed.data.name }, { status: 201 });
}

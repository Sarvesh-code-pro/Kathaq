import { NextRequest, NextResponse } from 'next/server';
import { getSession } from '@/lib/auth';

export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  const session = getSession(req);
  if (!session) {
    return NextResponse.json(
      { user: null },
      { status: 401, headers: { 'Cache-Control': 'no-store' } }
    );
  }
  return NextResponse.json(
    {
      user: { id: session.uid, email: session.email, name: session.name, role: session.role },
    },
    { headers: { 'Cache-Control': 'no-store' } }
  );
}

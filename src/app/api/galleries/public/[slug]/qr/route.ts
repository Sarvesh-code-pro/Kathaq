import QRCode from 'qrcode';
import { NextRequest, NextResponse } from 'next/server';

export async function GET(req: NextRequest, { params }: { params: { slug: string } }) {
  const base = process.env.NEXT_PUBLIC_SITE_URL || req.nextUrl.origin;
  const targetUrl = `${base}/gallery/${encodeURIComponent(params.slug)}`;
  const pngBuffer = await QRCode.toBuffer(targetUrl, {
    width: 420,
    margin: 2,
    color: { dark: '#202420', light: '#F5F2EB' },
  });
  return new NextResponse(new Uint8Array(pngBuffer), {
    status: 200,
    headers: {
      'Content-Type': 'image/png',
      'Cache-Control': 'public, max-age=3600',
    },
  });
}

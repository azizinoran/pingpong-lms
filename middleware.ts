import { NextRequest, NextResponse } from 'next/server';
import { COOKIE, verifySession } from '@/lib/jwt';

export async function middleware(req: NextRequest) {
  const { pathname } = req.nextUrl;
  const s = await verifySession(req.cookies.get(COOKIE)?.value).catch(() => null);
  if (pathname.startsWith('/api/admin')) {
    if (s?.role !== 'admin') return NextResponse.json({ ok: false, error: 'Akses pensyarah sahaja.' }, { status: 401 });
    return NextResponse.next();
  }
  if (pathname.startsWith('/pensyarah') && pathname !== '/pensyarah/login' && s?.role !== 'admin') {
    return NextResponse.redirect(new URL('/pensyarah/login', req.url));
  }
  if (pathname.startsWith('/pelajar') && s?.role !== 'student') {
    return NextResponse.redirect(new URL('/', req.url));
  }
  return NextResponse.next();
}

export const config = { matcher: ['/pelajar/:path*', '/pensyarah/:path*', '/api/admin/:path*'] };

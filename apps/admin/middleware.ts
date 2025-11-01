import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';
import { getServerSession } from './lib/getSession';

export async function middleware(req: NextRequest) {
  const url = req.nextUrl.clone();

  // Exclude public pages + redirect target pages
  const publicPaths = ['/sign-in', '/forgot-password', '/unauthorized'];
  if (publicPaths.some((path) => url.pathname.startsWith(path))) {
    return NextResponse.next();
  }

  // Exclude static assets
  const staticExts = ['.css', '.js', '.ico', '.png', '.jpg', '.svg', '.woff', '.woff2'];
  if (staticExts.some((ext) => url.pathname.endsWith(ext))) {
    return NextResponse.next();
  }

  // Check session
  const session = await getServerSession();
  if (!session.data?.user || session.data.user.role !== 'admin') {
    return NextResponse.redirect(new URL('/unauthorized', req.url));
  }

  return NextResponse.next();
}

export const config = {
  matcher: ['/((?!_next/static|_next/image|favicon.ico).*)'],
};

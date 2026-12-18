import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';

// The old Vercel domain must stop serving the site. Every page request on
// the old host is permanently redirected (301) to the new (main) domain,
// keeping the same path and query string. API calls are NOT redirected, so
// the /api rewrite in next.config.js (which proxies to the backend) keeps
// working untouched.
const OLD_HOST = 'qap-school-management.vercel.app';
const NEW_HOST = 'questacademypabna.vercel.app';

export function middleware(request: NextRequest) {
  const host = request.headers.get('host') || '';
  if (host === OLD_HOST && !request.nextUrl.pathname.startsWith('/api')) {
    const url = request.nextUrl.clone();
    url.host = NEW_HOST;
    url.protocol = 'https:';
    url.port = '';
    return NextResponse.redirect(url, 301);
  }
  // Forward the visitor's host to the backend (via the /api rewrite)
  // so it can tell which institution this domain belongs to.
  const headers = new Headers(request.headers);
  headers.set('x-institution-host', host);
  return NextResponse.next({ request: { headers } });
}

export const config = {
  matcher: ['/((?!_next/static|_next/image|favicon.ico).*)'],
};

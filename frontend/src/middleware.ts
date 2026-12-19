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
  // Forward a valid ?template= preview override so the root layout
  // can render that design server-side on the first paint instead of
  // flashing the assigned template first (2026-12-19).
  const templateOverride = request.nextUrl.searchParams.get('template');
  if (templateOverride === 'green-gold' || templateOverride === 'classic') {
    headers.set('x-template-override', templateOverride);
  } else {
    headers.delete('x-template-override');
  }
  return NextResponse.next({ request: { headers } });
}

export const config = {
  matcher: ['/((?!_next/static|_next/image|favicon.ico).*)'],
};

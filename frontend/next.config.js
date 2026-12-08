/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  async rewrites() {
    // Proxy /api/* to the Express backend so the session cookie is set by
    // the frontend domain itself (first-party). The backend lives on a
    // different vercel.app subdomain, which is a different *site* — iPhone
    // Safari blocks that cross-site session cookie, so a successful login
    // silently bounced straight back to /login (the /me check got no cookie
    // and returned 401). Through this proxy the cookie is first-party and
    // Safari accepts it. The backend URL comes from the same env var the
    // client used before (already set in the Vercel frontend project).
    const apiBase = (process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000').replace(/\/$/, '');
    return [{ source: '/api/:path*', destination: `${apiBase}/api/:path*` }];
  },
};

module.exports = nextConfig;

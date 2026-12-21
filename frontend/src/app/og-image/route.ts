import { fetchSeoIdentity } from '@/lib/seoIdentity';

export const dynamic = 'force-dynamic';

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

// 1200x630 share image per institution (name from DB, never hardcoded).
export async function GET() {
  const { nameEn, nameBn } = await fetchSeoIdentity();
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630"><rect width="1200" height="630" fill="#064e3b"/><rect x="40" y="40" width="1120" height="550" fill="none" stroke="#d4af37" stroke-width="6"/><text x="600" y="300" text-anchor="middle" font-family="sans-serif" font-size="64" font-weight="bold" fill="#ffffff">${esc(nameEn)}</text>${nameBn ? `<text x="600" y="390" text-anchor="middle" font-family="sans-serif" font-size="48" fill="#f5d67b">${esc(nameBn)}</text>` : ''}</svg>`;
  return new Response(svg, { headers: { 'Content-Type': 'image/svg+xml', 'Cache-Control': 'public, max-age=3600' } });
}

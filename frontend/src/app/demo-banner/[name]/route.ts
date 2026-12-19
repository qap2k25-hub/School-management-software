import { DEMO_BANNERS } from '@/lib/demoBanners';

// Serves the built-in demo division banners seeded into a new
// institution's DivisionInfo.bannerImg. Once the admin uploads their
// own banner in Division Customize, this is no longer referenced.
export function GET(_req: Request, { params }: { params: { name: string } }) {
  const b64 = DEMO_BANNERS[params.name];
  if (!b64) return new Response('Not found', { status: 404 });
  return new Response(Buffer.from(b64, 'base64'), {
    headers: {
      'Content-Type': 'image/webp',
      'Cache-Control': 'public, max-age=31536000, immutable',
    },
  });
}

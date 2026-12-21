import type { Metadata } from 'next';
import { fetchSeoIdentity } from '@/lib/seoIdentity';

export async function generateMetadata({ params }: { params: { key: string } }): Promise<Metadata> {
  const { nameEn, nameBn } = await fetchSeoIdentity();
  const title = `বিভাগ | ${nameBn || nameEn}`;
  return { title, alternates: { canonical: `/division/${params.key}` }, openGraph: { title, url: `/division/${params.key}`, images: ['/og-image'] } };
}

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}

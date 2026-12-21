import type { Metadata } from 'next';
import { fetchSeoIdentity } from '@/lib/seoIdentity';

export async function generateMetadata(): Promise<Metadata> {
  const { nameEn, nameBn } = await fetchSeoIdentity();
  const title = `শিক্ষকবৃন্দ | ${nameBn || nameEn}`;
  const description = `Faculty — ${nameEn}${nameBn ? ' | ' + nameBn : ''}`;
  return { title, description, alternates: { canonical: '/faculty' }, openGraph: { title, description, url: '/faculty', images: ['/og-image'] } };
}

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}

import type { Metadata } from 'next';
import { fetchSeoIdentity } from '@/lib/seoIdentity';

export async function generateMetadata(): Promise<Metadata> {
  const { nameEn, nameBn } = await fetchSeoIdentity();
  const title = `ভর্তি | ${nameBn || nameEn}`;
  const description = `Admission — ${nameEn}${nameBn ? ' | ' + nameBn : ''}`;
  return { title, description, alternates: { canonical: '/admission' }, openGraph: { title, description, url: '/admission', images: ['/og-image'] } };
}

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}

import type { Metadata } from 'next';
import { fetchSeoIdentity } from '@/lib/seoIdentity';

export async function generateMetadata(): Promise<Metadata> {
  const { nameEn, nameBn } = await fetchSeoIdentity();
  const title = `নোটিশ | ${nameBn || nameEn}`;
  const description = `Notices — ${nameEn}${nameBn ? ' | ' + nameBn : ''}`;
  return { title, description, alternates: { canonical: '/notices' }, openGraph: { title, description, url: '/notices', images: ['/og-image'] } };
}

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}

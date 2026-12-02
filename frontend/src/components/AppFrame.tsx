'use client';

import { usePathname } from 'next/navigation';
import Shell from '@/components/Shell';

// The public homepage (/) and the login page (/login) render bare — no
// sidebar, no topbar. The public notice print page (/notice/[id]) is also
// bare so anyone can open a downloadable notice's PDF without logging in.
// The public division detail pages (/division/[key]) are bare too, so
// visitors can read them without logging in. Every other route is a
// management page and gets the Shell. Management pages themselves stay
// where they are.
export default function AppFrame({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const bare = pathname === '/' || pathname === '/login' || pathname === '/notice' || pathname.startsWith('/notice/') || pathname === '/division' || pathname.startsWith('/division/');
  if (bare) return <>{children}</>;
  return <Shell>{children}</Shell>;
}

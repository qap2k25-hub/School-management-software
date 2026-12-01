'use client';

import { usePathname } from 'next/navigation';
import Shell from '@/components/Shell';

// The public homepage (/) and the login page (/login) render bare — no
// sidebar, no topbar. Every other route is a management page and gets the
// Shell. Management pages themselves stay where they are.
export default function AppFrame({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const bare = pathname === '/' || pathname === '/login';
  if (bare) return <>{children}</>;
  return <Shell>{children}</Shell>;
}

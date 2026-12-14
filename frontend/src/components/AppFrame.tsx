'use client';

import { usePathname } from 'next/navigation';
import Shell from '@/components/Shell';
import { BnLangProvider } from '@/lib/i18n';

// The public homepage (/) and the login page (/login) render bare — no
// sidebar, no topbar. The public notice print page (/notice/[id]) is also
// bare so anyone can open a downloadable notice's PDF without logging in.
// The public division detail pages (/division/[key]) are bare too, so
// visitors can read them without logging in. The public class detail
// pages (/class/[key]) are bare as well, and so is the public online
// admission form (/admission). The student login + dashboard (/student)
// are bare too — students have their own session, never the admin Shell.
// The teacher login + dashboard (/teacher) are bare too (2026-12-09,
// attendance) — teachers have their own session, never the admin Shell.
// The receipt print page (/receipt/[no]) is bare as well, so a logged-in
// student can open their own receipt from the dashboard's download button
// without hitting the admin Shell's /login redirect (the receipt API
// enforces ownership server-side). The owner panel (/owner, 2026-12-12)
// is bare too — it has its own dark-premium shell and its own login
// system, never the admin Shell. Every other route is a management page
// and gets the Shell. Management pages themselves stay where they are.
export default function AppFrame({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const bare = pathname === '/' || pathname === '/login' || pathname === '/notice' || pathname.startsWith('/notice/') || pathname === '/division' || pathname.startsWith('/division/') || pathname === '/class' || pathname.startsWith('/class/') || pathname === '/admission' || pathname.startsWith('/admission?') || pathname === '/student' || pathname.startsWith('/student/') || pathname === '/teacher' || pathname.startsWith('/teacher/') || pathname === '/receipt' || pathname.startsWith('/receipt/') || pathname === '/owner' || pathname.startsWith('/owner/') || pathname === '/faculty';
  // Public pages are always Bengali (user decision 2026-12-04): the
  // BnLangProvider shadows the admin's stored language for the bare subtree.
  if (bare) return <BnLangProvider>{children}</BnLangProvider>;
  return <Shell>{children}</Shell>;
}

'use client';

// Owner panel shell — its OWN login system. Unauthenticated visits
// to /owner/* redirect to /owner/login; the admin (SUPER_ADMIN)
// session does not count here. UI is always Bengali.
import './owner.css';
import { useEffect, useState, type ReactNode } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { ownerApi } from '@/lib/ownerApi';

const NAV = [
  { href: '/owner', label: 'সারসংক্ষেপ', icon: '▦' },
  { href: '/owner/institutions', label: 'প্রতিষ্ঠান', icon: '⌂' },
  { href: '/owner/payments', label: 'পেমেন্ট', icon: '▭' },
  { href: '/owner/settings', label: 'সেটিংস', icon: '⚙' },
];

function isActive(pathname: string, href: string): boolean {
  if (href === '/owner') return pathname === '/owner';
  return pathname === href || pathname.startsWith(href + '/');
}

export default function OwnerLayout({ children }: { children: ReactNode }) {
  const pathname = usePathname() || '/owner';
  const router = useRouter();
  const isLogin = pathname === '/owner/login';
  const [state, setState] = useState<'checking' | 'in' | 'out' | 'error'>('checking');
  const [error, setError] = useState('');

  useEffect(() => {
    if (isLogin) return;
    let alive = true;
    setState('checking');
    ownerApi.status().then((r) => {
      if (!alive) return;
      if (!r.ok) {
        // Preview before main deploy: /api/owner/* 404s on the
        // production backend. Show the shell with a graceful error
        // (pages render their own error state) instead of bouncing.
        setError(r.error);
        setState('error');
        return;
      }
      if (r.data.setupNeeded || !r.data.owner) {
        setState('out');
        router.replace('/owner/login');
        return;
      }
      setState('in');
    });
    return () => { alive = false; };
  }, [isLogin, pathname, router]);

  if (isLogin) {
    return <div className="own-root">{children}</div>;
  }

  return (
    <div className="own-root">
      <div className="own-wrap">
        {state === 'checking' || state === 'out' ? (
          <p className="own-loading">লোড হচ্ছে…</p>
        ) : (
          <>
            {state === 'error' ? (
              <div className="own-error" role="alert">
                মালিক প্যানেলের সার্ভার এখনো চালু হয়নি বা সংযোগ পাওয়া যাচ্ছে না। {error}
              </div>
            ) : null}
            {children}
          </>
        )}
      </div>
      <nav className="own-bottomnav" aria-label="মালিক প্যানেল">
        {NAV.map((n) => (
          <Link key={n.href} href={n.href} className={isActive(pathname, n.href) ? 'active' : ''}>
            <span aria-hidden="true" style={{ fontSize: 20, lineHeight: 1 }}>{n.icon}</span>
            {n.label}
          </Link>
        ))}
      </nav>
    </div>
  );
}

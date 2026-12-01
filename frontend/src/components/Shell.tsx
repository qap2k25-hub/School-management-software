'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { usePathname } from 'next/navigation';
import { useBootstrap } from '@/components/BootstrapProvider';
import { MONTHS_BN, toBn } from '@/lib/utils';

const THEME_KEY = 'qap-theme';

function ThemeToggle() {
  const [theme, setTheme] = useState<'light' | 'dark'>('light');
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
    try {
      setTheme(localStorage.getItem(THEME_KEY) === 'dark' ? 'dark' : 'light');
    } catch {
      setTheme('light');
    }
  }, []);

  const toggle = () => {
    const next = theme === 'dark' ? 'light' : 'dark';
    setTheme(next);
    document.documentElement.setAttribute('data-theme', next);
    try {
      localStorage.setItem(THEME_KEY, next);
    } catch {
      /* storage unavailable — theme still applies for this visit */
    }
  };

  const isDark = mounted && theme === 'dark';
  return (
    <button
      type="button"
      className="theme-toggle"
      onClick={toggle}
      aria-label={isDark ? 'লাইট মোড' : 'নাইট মোড'}
      title={isDark ? 'লাইট মোড' : 'নাইট মোড'}
    >
      {isDark ? (
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
          <circle cx="12" cy="12" r="4" />
          <path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M4.93 19.07l1.41-1.41M17.66 6.34l1.41-1.41" />
        </svg>
      ) : (
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z" />
        </svg>
      )}
    </button>
  );
}

export const NAV: [string, string][] = [
  ['/', 'ড্যাশবোর্ড'],
  ['/students', 'ছাত্রছাত্রী'],
  ['/collect', 'ফি আদায়'],
  ['/dues', 'বকেয়া তালিকা'],
  ['/payments', 'আদায়ের ইতিহাস'],
  ['/expenses', 'ব্যয়ের হিসাব'],
  ['/teachers', 'শিক্ষক'],
  ['/routine', 'রুটিন'],
  ['/subjects', 'বিষয় ও শ্রেণি'],
  ['/reports', 'রিপোর্ট'],
  ['/settings', 'সেটিংস'],
];

export const TITLES: Record<string, string> = {
  '/': 'ড্যাশবোর্ড',
  '/students': 'ছাত্রছাত্রী',
  '/collect': 'ফি আদায়',
  '/dues': 'বকেয়া তালিকা',
  '/payments': 'আদায়ের ইতিহাস',
  '/receipt': 'ফি রশিদ',
  '/expenses': 'ব্যয়ের হিসাব',
  '/teachers': 'শিক্ষক',
  '/routine': 'রুটিন',
  '/subjects': 'বিষয় ও শ্রেণি',
  '/reports': 'রিপোর্ট',
  '/settings': 'সেটিংস',
};

export default function Shell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const { bootstrap } = useBootstrap();
  const [navOpen, setNavOpen] = useState(false);
  const today = new Date();
  const dateBn = toBn(today.getDate()) + ' ' + MONTHS_BN[today.getMonth()] + ' ' + toBn(today.getFullYear());

  // Close the mobile drawer whenever the route changes.
  useEffect(() => {
    setNavOpen(false);
  }, [pathname]);

  // Lock background scroll while the mobile drawer is open.
  useEffect(() => {
    document.body.style.overflow = navOpen ? 'hidden' : '';
    return () => {
      document.body.style.overflow = '';
    };
  }, [navOpen]);

  const titleKey = Object.keys(TITLES)
    .filter((k) => k !== '/')
    .find((k) => pathname === k || pathname.startsWith(k + '/'));
  const title = titleKey ? TITLES[titleKey] : TITLES['/'];

  const isActive = (href: string) => {
    if (href === '/') return pathname === '/';
    if (href === '/students') return pathname === '/students' || pathname.startsWith('/students/');
    if (href === '/collect') return pathname === '/collect';
    return pathname === href || pathname.startsWith(href + '/');
  };

  return (
    <div className="layout">
      {navOpen && <div className="nav-overlay" onClick={() => setNavOpen(false)} aria-hidden="true" />}
      <aside className={`sidebar no-print${navOpen ? ' open' : ''}`}>
        <button type="button" className="nav-close" onClick={() => setNavOpen(false)} aria-label="মেনু বন্ধ করুন">
          ✕
        </button>
        <div className="brand">
          <img src="/qap-logo.png" alt="QAP logo" />
          <div>
            <b>{bootstrap?.settings?.instituteName || 'অনুসন্ধানী শিক্ষালয় পাবনা'}</b>
            <small>
              আদর্শ কোচিং বিভাগ
              <br />
              শিবপুর বাজার, আটঘরিয়া, পাবনা
            </small>
          </div>
        </div>
        <nav className="nav">
          {NAV.map(([href, label]) => (
            <Link key={href} href={href} className={isActive(href) ? 'active' : ''}>
              {label}
            </Link>
          ))}
        </nav>
        <div style={{ marginTop: 20, fontSize: 12, color: '#9fb0c8' }}>
          স্কুল ম্যানেজমেন্ট সফটওয়্যার
          <br />
          Quest Academy Pabna (QAP)
        </div>
      </aside>
      <div className="main">
        <header className="topbar no-print">
          <div className="topbar-left">
            <button
              type="button"
              className="menu-btn"
              onClick={() => setNavOpen(true)}
              aria-label="মেনু"
              aria-expanded={navOpen}
            >
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
                <path d="M4 6h16M4 12h16M4 18h16" />
              </svg>
            </button>
            <h1>{title}</h1>
          </div>
          <div style={{ display: 'flex', gap: 10, alignItems: 'center' }}>
            <ThemeToggle />
            <span className="top-date">{dateBn}</span>
            {bootstrap && <span className="badge">● {bootstrap.mode === 'postgres' ? 'PostgreSQL' : bootstrap.mode}</span>}
          </div>
        </header>
        <main className="content">{children}</main>
      </div>
    </div>
  );
}

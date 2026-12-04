'use client';

import Link from 'next/link';
import { Fragment, useEffect, useState } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import { useBootstrap } from '@/components/BootstrapProvider';
import { useAuth } from '@/components/AuthProvider';
import { NavIcons } from '@/components/graphics';
import { useLang } from '@/lib/i18n';
import { MONTHS_BN, toBn } from '@/lib/utils';

const THEME_KEY = 'qap-theme';

function readStoredTheme(): 'light' | 'dark' {
  try {
    return localStorage.getItem(THEME_KEY) === 'dark' ? 'dark' : 'light';
  } catch {
    return 'light';
  }
}

function applyTheme(next: 'light' | 'dark') {
  document.documentElement.setAttribute('data-theme', next);
  try {
    localStorage.setItem(THEME_KEY, next);
  } catch {
    /* storage unavailable — theme still applies for this visit */
  }
}

function ThemeToggle() {
  const { t } = useLang();
  const [theme, setTheme] = useState<'light' | 'dark'>('light');
  const [mounted, setMounted] = useState(false);

  // Self-heal on mount: the <head> script normally sets data-theme before
  // first paint, but if it ever misses (cached page, blocked script), the
  // stored choice is applied here so the toggle icon and the page can never
  // disagree — that disagreement is what made the toggle look broken.
  useEffect(() => {
    const stored = readStoredTheme();
    document.documentElement.setAttribute('data-theme', stored);
    setTheme(stored);
    setMounted(true);
  }, []);

  const toggle = () => {
    // The DOM attribute is the source of truth, not the React state, so the
    // toggle always flips the theme the page is actually showing.
    const current =
      document.documentElement.getAttribute('data-theme') === 'dark' ? 'dark' : 'light';
    const next = current === 'dark' ? 'light' : 'dark';
    applyTheme(next);
    setTheme(next);
  };

  const isDark = mounted && theme === 'dark';
  return (
    <button
      type="button"
      className="theme-toggle"
      onClick={toggle}
      aria-label={isDark ? t('লাইট মোড') : t('নাইট মোড')}
      title={isDark ? t('লাইট মোড') : t('নাইট মোড')}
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

const NAV_HREFS = ['/dashboard', '/students', '/collect', '/dues', '/payments', '/expenses', '/teachers', '/routine', '/messages', '/subjects', '/reports', '/users', '/settings'];
// 'হোমপেজ কাস্টমাইজ' group (approved 2026-12-04): the five homepage pages
// that used to sit scattered in the sidebar now live under one expandable
// menu, right after রুটিন. The group auto-opens on its own pages.
const HOMEPAGE_GROUP_HREFS = ['/banners', '/banner-settings', '/directors', '/testimonials', '/notices'];
const NAV_LABELS: Record<string, string> = {
  '/dashboard': 'ড্যাশবোর্ড',
  '/students': 'ছাত্রছাত্রী',
  '/collect': 'ফি আদায়',
  '/dues': 'বকেয়া তালিকা',
  '/payments': 'আদায়ের ইতিহাস',
  '/expenses': 'ব্যয়ের হিসাব',
  '/teachers': 'শিক্ষক',
  '/routine': 'রুটিন',
  '/notices': 'নোটিশ বোর্ড',
  '/testimonials': 'শিক্ষার্থীদের মন্তব্য',
  '/directors': 'পরিচালকবৃন্দ',
  '/banners': 'ব্যানার',
  '/banner-settings': 'ব্যানার সেটিংস',
  '/messages': 'মেসেজ',
  '/subjects': 'বিষয় ও শ্রেণি',
  '/reports': 'রিপোর্ট',
  '/users': 'ব্যবহারকারী',
  '/settings': 'সেটিংস',
};
const TITLE_LABELS: Record<string, string> = {
  ...NAV_LABELS,
  '/receipt': 'ফি রশিদ',
};

export default function Shell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const { bootstrap } = useBootstrap();
  const { user, loading: authLoading, logout } = useAuth();
  const { t } = useLang();
  const [navOpen, setNavOpen] = useState(false);
  const [homeOpen, setHomeOpen] = useState(false);
  const today = new Date();
  const dateBn = toBn(today.getDate()) + ' ' + MONTHS_BN[today.getMonth()] + ' ' + toBn(today.getFullYear());

  // Management routes need a login: once auth has finished loading, an
  // anonymous visitor is sent to /login (the Shell only renders on
  // management routes — / and /login render bare, see AppFrame).
  useEffect(() => {
    if (!authLoading && !user) router.replace('/login');
  }, [authLoading, user, router]);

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

  const titleKey = Object.keys(TITLE_LABELS)
    .filter((k) => k !== '/dashboard')
    .find((k) => pathname === k || pathname.startsWith(k + '/'));
  const title = titleKey ? t(TITLE_LABELS[titleKey]) : t(TITLE_LABELS['/dashboard']);

  const isActive = (href: string) => {
    if (href === '/students') return pathname === '/students' || pathname.startsWith('/students/');
    if (href === '/collect') return pathname === '/collect';
    return pathname === href || pathname.startsWith(href + '/');
  };

  // 'হোমপেজ কাস্টমাইজ' is open whenever the current page is one of its own.
  const homeActive = HOMEPAGE_GROUP_HREFS.some((h) => isActive(h));
  useEffect(() => {
    if (homeActive) setHomeOpen(true);
  }, [homeActive]);

  // Role gating: Users is Super Admin only; Settings is hidden from Admins
  // (the backend also returns 403 for them). While auth is still loading
  // the role is unknown, so Settings stays visible to avoid a flash.
  const isSuper = user?.role === 'SUPER_ADMIN';
  const isAdmin = user?.role === 'ADMIN';
  const visibleHrefs = NAV_HREFS.filter((h) => {
    if (h === '/users') return isSuper;
    if (h === '/settings') return !isAdmin;
    return true;
  });

  // Nav icons: the dashboard reuses the grid icon, Users reuses the people icon.
  const iconFor = (href: string) => {
    if (NavIcons[href]) return NavIcons[href];
    if (href === '/dashboard') return NavIcons['/'];
    return NavIcons['/students'];
  };

  const handleLogout = async () => {
    await logout();
    router.replace('/login');
  };

  return (
    <div className="layout">
      {navOpen && <div className="nav-overlay" onClick={() => setNavOpen(false)} aria-hidden="true" />}
      <aside className={`sidebar no-print${navOpen ? ' open' : ''}`}>
        <button type="button" className="nav-close" onClick={() => setNavOpen(false)} aria-label={t('মেনু বন্ধ করুন')}>
          ✕
        </button>
        <div className="brand">
          <img src="/qap-logo.webp" alt="QAP logo" />
          <div>
            <b>{bootstrap?.settings?.instituteName || t('অনুসন্ধানী শিক্ষালয় পাবনা')}</b>
            <small>
              {t('আদর্শ কোচিং বিভাগ')}
              <br />
              {t('শিবপুর, আটঘরিয়া, পাবনা')}
            </small>
          </div>
        </div>
        <nav className="nav">
          {(() => {
            // 'হোমপেজ কাস্টমাইজ' group (approved 2026-12-04). When its
            // sub-menu is open, the other main menus hide — only this group
            // (header + sub-items) shows. Clicking the group header closes
            // it and brings all the main menus back.
            const homepageGroup = (
              <div className="nav-group">
                <button
                  type="button"
                  className={`nav-group-btn${homeActive ? ' active' : ''}`}
                  onClick={() => setHomeOpen((v) => !v)}
                  aria-expanded={homeOpen}
                >
                  <span className="nav-ic" aria-hidden="true">
                    {NavIcons['/homepage-customize']}
                  </span>
                  {t('হোমপেজ কাস্টমাইজ')}
                  <span className={`nav-chev${homeOpen ? ' open' : ''}`} aria-hidden="true">
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                      <path d="M6 9l6 6 6-6" />
                    </svg>
                  </span>
                </button>
                {homeOpen && (
                  <div className="nav-sub">
                    {HOMEPAGE_GROUP_HREFS.map((h) => (
                      <Link key={h} href={h} className={isActive(h) ? 'active' : ''}>
                        {t(NAV_LABELS[h])}
                      </Link>
                    ))}
                  </div>
                )}
              </div>
            );
            if (homeOpen) return homepageGroup;
            return visibleHrefs.map((href) => (
              <Fragment key={href}>
                <Link href={href} className={isActive(href) ? 'active' : ''}>
                  <span className="nav-ic" aria-hidden="true">
                    {iconFor(href)}
                  </span>
                  {t(NAV_LABELS[href])}
                </Link>
                {href === '/routine' && homepageGroup}
              </Fragment>
            ));
          })()}
        </nav>
        <div style={{ marginTop: 20, fontSize: 12, color: '#9fb0c8' }}>
          {t('স্কুল ম্যানেজমেন্ট সফটওয়্যার')}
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
              aria-label={t('মেনু')}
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
            {user && (
              <>
                <span className="badge">
                  {user.name} • {t(user.role === 'SUPER_ADMIN' ? 'সুপার অ্যাডমিন' : 'অ্যাডমিন')}
                </span>
                <button type="button" className="btn small secondary" onClick={handleLogout}>
                  {t('লগআউট')}
                </button>
              </>
            )}
          </div>
        </header>
        <main className="content">
          {authLoading || !user ? <p>{t('লোড হচ্ছে…')}</p> : children}
        </main>
      </div>
    </div>
  );
}

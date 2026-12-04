'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import { useBootstrap } from '@/components/BootstrapProvider';
import { useAuth } from '@/components/AuthProvider';
import { NavIcons } from '@/components/graphics';
import { useLang } from '@/lib/i18n';
import { ADMIN_DIVISIONS, type AdminDivision, type DivisionKey } from '@/lib/divisions';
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

// Sidebar order (Phase 1, 2026-12-04): Dashboard, the 4 division groups,
// then the shared items — Homepage Customize sits after Reports.
type NavEntry = { type: 'link'; href: string } | { type: 'group'; key: GroupKey };
const NAV_ENTRIES: NavEntry[] = [
  { type: 'link', href: '/dashboard' },
  ...ADMIN_DIVISIONS.map((d) => ({ type: 'group' as const, key: d.key })),
  { type: 'link', href: '/expenses' },
  { type: 'link', href: '/routine' },
  { type: 'link', href: '/messages' },
  { type: 'link', href: '/subjects' },
  { type: 'link', href: '/reports' },
  { type: 'group', key: 'homepage' },
  { type: 'link', href: '/users' },
  { type: 'link', href: '/settings' },
];
// 'হোমপেজ কাস্টমাইজ' group (approved 2026-12-04): the five homepage pages
// that used to sit scattered in the sidebar now live under one expandable
// menu. The group auto-opens on its own pages.
const HOMEPAGE_GROUP_HREFS = ['/banners', '/banner-settings', '/directors', '/testimonials', '/notices'];
// Division groups (approved 2026-12-04, Phase 1): one expandable group per
// department, each with its own Students / Fee / Dues / History / Teachers.
// The 5 pages are the same routes, scoped by ?division=<key>; the pages
// filter client-side by the division's program value.

type GroupKey = DivisionKey | 'homepage';
const DIVISION_SUBS: { label: string; path: string }[] = [
  { label: 'ছাত্রছাত্রী', path: '/students' },
  { label: 'ফি আদায়', path: '/collect' },
  { label: 'বকেয়া তালিকা', path: '/dues' },
  { label: 'আদায়ের ইতিহাস', path: '/payments' },
  { label: 'শিক্ষক', path: '/teachers' },
];
const DIVISION_PATHS = DIVISION_SUBS.map((s) => s.path);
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
  // One open group at a time (null = all menus shown, groups collapsed).
  // When a group is open, the other main menus hide and only that group
  // (header + sub-items) shows; clicking its header closes it and restores
  // all menus. Generalised from the old homeOpen (Homepage Customize only).
  const [openGroup, setOpenGroup] = useState<GroupKey | null>(null);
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

  // A group auto-opens on its own sub-pages (direct load / refresh included).
  // The homepage group is matched by pathname; a division group by pathname
  // + the ?division= query param, read in the effect only (no useSearchParams
  // in the Shell, so no Suspense boundary is needed). Auto-open only — the
  // group is closed by clicking its header, never by navigation.
  const homeActive = HOMEPAGE_GROUP_HREFS.some((h) => isActive(h));
  useEffect(() => {
    if (homeActive) {
      setOpenGroup('homepage');
      return;
    }
    try {
      const div = new URLSearchParams(window.location.search).get('division');
      if (
        div &&
        ADMIN_DIVISIONS.some((d) => d.key === div) &&
        DIVISION_PATHS.some((p) => isActive(p))
      ) {
        setOpenGroup(div as DivisionKey);
      }
    } catch {
      /* ignore */
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pathname, homeActive]);

  // Role gating: Users is Super Admin only; Settings is hidden from Admins
  // (the backend also returns 403 for them). While auth is still loading
  // the role is unknown, so Settings stays visible to avoid a flash.
  const isSuper = user?.role === 'SUPER_ADMIN';
  const isAdmin = user?.role === 'ADMIN';
  const visibleEntry = (e: NavEntry) => {
    if (e.type !== 'link') return true;
    if (e.href === '/users') return isSuper;
    if (e.href === '/settings') return !isAdmin;
    return true;
  };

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
            <b>{t(bootstrap?.settings?.instituteName || 'অনুসন্ধানী শিক্ষালয় পাবনা')}</b>
            <small>
              {t('আদর্শ কোচিং বিভাগ')}
              <br />
              {t('শিবপুর, আটঘরিয়া, পাবনা')}
            </small>
          </div>
        </div>
        <nav className="nav">
          {(() => {
            const renderGroup = (key: GroupKey) => {
              const isOpen = openGroup === key;
              const isHome = key === 'homepage';
              const div: AdminDivision | undefined = isHome
                ? undefined
                : ADMIN_DIVISIONS.find((d) => d.key === key);
              const subs = isHome
                ? HOMEPAGE_GROUP_HREFS.map((h) => ({ label: NAV_LABELS[h], href: h, path: h }))
                : DIVISION_SUBS.map((s) => ({ label: s.label, href: `${s.path}?division=${key}`, path: s.path }));
              // Header highlight: Homepage Customize as before (on its own
              // page); a division group while it is the open (focused) one.
              // Division labels translate with the language (English in
              // English mode, Bengali in Bengali mode).
              const headerActive = isHome ? homeActive : isOpen;
              return (
                <div className="nav-group" key={key}>
                  <button
                    type="button"
                    className={`nav-group-btn${headerActive ? ' active' : ''}`}
                    onClick={() => setOpenGroup(isOpen ? null : key)}
                    aria-expanded={isOpen}
                  >
                    <span className="nav-ic" aria-hidden="true">
                      {isHome ? (
                        NavIcons['/homepage-customize']
                      ) : (
                        <span
                          aria-hidden="true"
                          style={{
                            width: 12,
                            height: 12,
                            borderRadius: '50%',
                            backgroundColor: div?.colour,
                            display: 'inline-block',
                            flexShrink: 0,
                          }}
                        />
                      )}
                    </span>
                    {isHome ? t('হোমপেজ কাস্টমাইজ') : div ? t(div.label) : ''}
                    <span className={`nav-chev${isOpen ? ' open' : ''}`} aria-hidden="true">
                      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                        <path d="M6 9l6 6 6-6" />
                      </svg>
                    </span>
                  </button>
                  {isOpen && (
                    <div className="nav-sub">
                      {subs.map((s) => (
                        <Link key={s.href} href={s.href} className={isActive(s.path) ? 'active' : ''}>
                          {t(s.label)}
                        </Link>
                      ))}
                    </div>
                  )}
                </div>
              );
            };
            // When a group is open, only that group shows; otherwise all
            // main menus show with the groups collapsed.
            if (openGroup) return renderGroup(openGroup);
            return NAV_ENTRIES.filter(visibleEntry).map((e) =>
              e.type === 'group' ? (
                renderGroup(e.key)
              ) : (
                <Link key={e.href} href={e.href} className={isActive(e.href) ? 'active' : ''}>
                  <span className="nav-ic" aria-hidden="true">
                    {iconFor(e.href)}
                  </span>
                  {t(NAV_LABELS[e.href])}
                </Link>
              ),
            );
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

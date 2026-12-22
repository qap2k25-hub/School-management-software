'use client';

// New homepage template (green-gold) header + footer — design from
// preview-qap-full-v76.html, header updated to the approved v5/v6
// mockups (2026-12-21): cream top bar (real logo, institution name
// BN/EN from DB on one line, gold call pill with call + horn icons
// only, small hamburger opening the menu card with nav options +
// student/teacher/admin login), then a thin deep-green
// nav strip with tight gaps: হোম, শ্রেণিসমূহ▾ (Play–Ten dropdown from
// DB coreClasses), শিক্ষকবৃন্দ, নোটিশ, ভর্তি, রেজাল্ট. NO routine in
// the nav (each class page carries its own routine at the bottom).
//
// Division rule (user, 2026-12-14): if only ONE division is ON in the
// owner panel, the word 'বিভাগ' appears nowhere in the new template;
// with 2+ ON, a বিভাগসমূহ dropdown links to each ON division page
// (names from the DB division infos).
import { useEffect, useRef, useState } from 'react';
import InstitutionLogo from '@/components/InstitutionLogo';
import Link from 'next/link';
import { api, type PublicDivisionInfo } from '@/lib/api';
import { usePublicInfo } from '@/lib/usePublicInfo';
import { useDivisionSwitches } from '@/lib/divisionSwitches';
import { DIVISION_ORDER } from '@/lib/divisions';
import { telHref, toBn, waHref } from '@/lib/utils';
import {
  classKeyFromName,
  coreClassLabel,
  coreClassesOf,
  withTemplate,
} from '@/lib/homepageTemplate';

const icPhone = (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3.1 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.1 4.2 2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7c.13.96.36 1.9.7 2.8a2 2 0 0 1-.45 2.1L8.1 9.9a16 16 0 0 0 6 6l1.3-1.3a2 2 0 0 1 2.1-.45c.9.34 1.84.57 2.8.7A2 2 0 0 1 22 16.9z" />
  </svg>
);

// Horn (megaphone) beside the phone icon in the call pill (v5).
const icHorn = (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="m3 11 18-5v12L3 14v-3z" />
    <path d="M11.6 16.8a3 3 0 1 1-5.8-1.6" />
  </svg>
);

// Login icons for the hamburger menu card (v6).
const icStudent = (
  <svg viewBox="0 0 24 24" fill="none" stroke="#07532f" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M22 10 12 5 2 10l10 5 10-5z" />
    <path d="M6 12.5V16c0 1.7 2.7 3 6 3s6-1.3 6-3v-3.5" />
    <path d="M22 10v6" />
  </svg>
);
const icTeacher = (
  <svg viewBox="0 0 24 24" fill="none" stroke="#8a6408" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <circle cx="12" cy="8" r="4" />
    <path d="M4 21c0-4 3.6-6.5 8-6.5s8 2.5 8 6.5" />
  </svg>
);
const icAdmin = (
  <svg viewBox="0 0 24 24" fill="none" stroke="#1d4e89" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M12 22s8-3.6 8-10V5l-8-3-8 3v7c0 6.4 8 10 8 10z" />
    <path d="m9 11.5 2 2 4-4.5" />
  </svg>
);

export function useOnDivisions(): { keys: string[]; multi: boolean } {
  const { switches } = useDivisionSwitches();
  const keys = DIVISION_ORDER.filter((k) => switches[k] !== false);
  return { keys, multi: keys.length >= 2 };
}

export default function NewHeader({
  active,
  initialDivisionInfos,
}: {
  active?: string;
  initialDivisionInfos?: PublicDivisionInfo[];
}) {
  const info = usePublicInfo();
  const { keys: onDivisions, multi } = useOnDivisions();
  const [openMenu, setOpenMenu] = useState<'classes' | 'divisions' | null>(null);
  // Hamburger menu card (v6): nav options + logins; 'classes' swaps
  // the nav grid for the class grid inside the same card.
  const [hamOpen, setHamOpen] = useState(false);
  const [hamView, setHamView] = useState<'main' | 'classes'>('main');
  const [hamPos, setHamPos] = useState<{ left: number; top: number }>({ left: 8, top: 110 });
  const headRef = useRef<HTMLDivElement | null>(null);
  // Dropdown is position:fixed (the nav strip scrolls horizontally, so
  // an absolute dropdown would be clipped by its overflow).
  const [dropPos, setDropPos] = useState<{ left: number; top: number }>({ left: 8, top: 110 });
  const [divisionInfos, setDivisionInfos] = useState<PublicDivisionInfo[]>(
    initialDivisionInfos ?? [],
  );
  const navRef = useRef<HTMLElement | null>(null);

  const classes = coreClassesOf(info);

  useEffect(() => {
    if (!multi) return;
    let cancelled = false;
    api.publicDivisionContent('').then((r) => {
      if (!cancelled && r.ok) setDivisionInfos(r.data.infos || []);
    });
    return () => {
      cancelled = true;
    };
  }, [multi]);

  const toggleMenu = (menu: 'classes' | 'divisions', e: React.MouseEvent<HTMLButtonElement>) => {
    if (openMenu === menu) {
      setOpenMenu(null);
      return;
    }
    const r = e.currentTarget.getBoundingClientRect();
    setDropPos({
      left: Math.max(8, Math.min(r.left, window.innerWidth - 288)),
      top: r.bottom + 8,
    });
    setOpenMenu(menu);
  };

  // Close a dropdown / the hamburger card on any tap outside it.
  useEffect(() => {
    if (!openMenu && !hamOpen) return;
    const onScroll = () => {
      setOpenMenu(null);
      setHamOpen(false);
    };
    const onDoc = (e: MouseEvent) => {
      const t = e.target as Node;
      if (navRef.current && !navRef.current.contains(t)) setOpenMenu(null);
      if (
        headRef.current &&
        !headRef.current.contains(t) &&
        !(t as HTMLElement).closest?.('.nt-menu')
      ) {
        setHamOpen(false);
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setOpenMenu(null);
        setHamOpen(false);
      }
    };
    document.addEventListener('mousedown', onDoc);
    document.addEventListener('keydown', onKey);
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => {
      document.removeEventListener('mousedown', onDoc);
      document.removeEventListener('keydown', onKey);
      window.removeEventListener('scroll', onScroll);
    };
  }, [openMenu, hamOpen]);

  const toggleHam = (e: React.MouseEvent<HTMLButtonElement>) => {
    if (hamOpen) {
      setHamOpen(false);
      return;
    }
    const r = e.currentTarget.getBoundingClientRect();
    const w = Math.min(330, window.innerWidth - 20);
    setHamPos({
      left: Math.max(10, Math.min(r.right - w, window.innerWidth - w - 10)),
      top: r.bottom + 8,
    });
    setHamView('main');
    setOpenMenu(null);
    setHamOpen(true);
  };

  const divisionName = (key: string) =>
    divisionInfos.find((d) => d.division === key)?.name || '';

  const navLink = (href: string, label: string, key: string) => (
    <Link
      key={key}
      href={withTemplate(href)}
      className={'nt-nav-link' + (active === key ? ' on' : '')}
      onClick={() => setOpenMenu(null)}
    >
      {label}
    </Link>
  );

  return (
    <header className="nt-header">
      <div className="nt-head" ref={headRef}>
        <Link href={withTemplate('/')} className="nt-brand" aria-label={info?.instituteName || ''}>
          <InstitutionLogo className="nt-logo" alt="" />
          <span className="nt-brand-text">
            <span className="nt-inst">{info?.instituteName || ' '}</span>
            {info?.instituteNameEn ? (
              <span className="nt-eng">{info.instituteNameEn}</span>
            ) : null}
          </span>
        </Link>
        {info?.phone ? (
          <a
            className="nt-callbtn"
            href={telHref(info.phone)}
            aria-label="ভর্তি হতে কল করুন"
            title="ভর্তি হতে কল করুন"
          >
            {icPhone}
            {icHorn}
          </a>
        ) : null}
        <button
          type="button"
          className={'nt-burger' + (hamOpen ? ' open' : '')}
          aria-expanded={hamOpen}
          aria-label={hamOpen ? 'মেনু বন্ধ করুন' : 'মেনু'}
          onClick={toggleHam}
        >
          <span />
          <span />
          <span />
        </button>
      </div>

      {hamOpen && (
        <div
          className="nt-menu"
          role="dialog"
          aria-label="মেনু"
          style={{ left: hamPos.left, top: hamPos.top }}
        >
          <div className="nt-menu-head">
            <span>
              {hamView === 'classes' && (
                <button
                  type="button"
                  className="nt-menu-back"
                  aria-label="ফিরুন"
                  onClick={() => setHamView('main')}
                >
                  ‹
                </button>
              )}
              {hamView === 'classes' ? 'শ্রেণিসমূহ' : 'মেনু'}
            </span>
            <button type="button" aria-label="বন্ধ করুন" onClick={() => setHamOpen(false)}>
              ✕
            </button>
          </div>
          {hamView === 'classes' ? (
            <div className="nt-menu-grid">
              {classes.map((c) => (
                <Link
                  key={c.className}
                  href={withTemplate(`/class/${classKeyFromName(c.className)}`)}
                  onClick={() => setHamOpen(false)}
                >
                  {coreClassLabel(c)}
                </Link>
              ))}
            </div>
          ) : (
            <>
              <div className="nt-menu-grid">
                <Link
                  href={withTemplate('/')}
                  className={active === 'home' ? 'on' : ''}
                  onClick={() => setHamOpen(false)}
                >
                  হোম
                </Link>
                <button type="button" onClick={() => setHamView('classes')}>
                  শ্রেণিসমূহ
                </button>
                <Link
                  href={withTemplate('/faculty')}
                  className={active === 'faculty' ? 'on' : ''}
                  onClick={() => setHamOpen(false)}
                >
                  শিক্ষকবৃন্দ
                </Link>
                <Link href={withTemplate('/#notices')} onClick={() => setHamOpen(false)}>
                  নোটিশ
                </Link>
                <Link
                  href={withTemplate('/admission')}
                  className={active === 'admission' ? 'on' : ''}
                  onClick={() => setHamOpen(false)}
                >
                  ভর্তি
                </Link>
                <Link
                  href={withTemplate('/results')}
                  className={active === 'results' ? 'on' : ''}
                  onClick={() => setHamOpen(false)}
                >
                  রেজাল্ট
                </Link>
                {multi &&
                  onDivisions.map((k) => {
                    const name = divisionName(k);
                    return name ? (
                      <Link key={k} href={`/division/${k}`} onClick={() => setHamOpen(false)}>
                        {name}
                      </Link>
                    ) : null;
                  })}
              </div>
              <div className="nt-menu-sec">লগইন করুন</div>
              <Link href="/student/login" className="nt-menu-login" onClick={() => setHamOpen(false)}>
                <span className="ic g">{icStudent}</span>
                শিক্ষার্থী লগইন
                <span className="arr" aria-hidden="true">›</span>
              </Link>
              <Link href="/teacher/login" className="nt-menu-login" onClick={() => setHamOpen(false)}>
                <span className="ic y">{icTeacher}</span>
                শিক্ষক লগইন
                <span className="arr" aria-hidden="true">›</span>
              </Link>
              <Link href="/login" className="nt-menu-login" onClick={() => setHamOpen(false)}>
                <span className="ic b">{icAdmin}</span>
                অ্যাডমিন লগইন
                <span className="arr" aria-hidden="true">›</span>
              </Link>
            </>
          )}
        </div>
      )}

      <nav className="nt-navbar" ref={navRef} aria-label="প্রধান মেনু">
        {navLink('/', 'হোম', 'home')}
        <span className="nt-nav-item">
          <button
            type="button"
            className={'nt-nav-link' + (active === 'classes' ? ' on' : '')}
            aria-expanded={openMenu === 'classes'}
            onClick={(e) => toggleMenu('classes', e)}
          >
            শ্রেণিসমূহ<span className="nt-chev" aria-hidden="true">▾</span>
          </button>
          {openMenu === 'classes' && (
            <span className="nt-dropdown" role="menu" style={{ left: dropPos.left, top: dropPos.top }}>
              <span className="nt-dropdown-title">শ্রেণিসমূহ</span>
              <span className="nt-dropdown-grid">
                {classes.map((c, i) => (
                  <Link
                    key={c.className}
                    href={withTemplate(`/class/${classKeyFromName(c.className)}`)}
                    className="nt-dropdown-link"
                    onClick={() => setOpenMenu(null)}
                  >
                    <span className="nt-num">{toBn(i + 1)}</span>
                    {coreClassLabel(c)}
                  </Link>
                ))}
              </span>
            </span>
          )}
        </span>
        {navLink('/faculty', 'শিক্ষকবৃন্দ', 'faculty')}
        {navLink('/#notices', 'নোটিশ', 'notices')}
        {navLink('/admission', 'ভর্তি', 'admission')}
        {navLink('/results', 'রেজাল্ট', 'results')}
      </nav>
    </header>
  );
}

// Social icons row (DB links only — an empty link hides its icon).
// WhatsApp falls back to the office phone's wa.me link when no explicit
// WhatsApp link is stored, matching the classic footer.
export function NewSocialRow() {
  const info = usePublicInfo();
  const social = info?.social;
  const wa = social?.whatsapp || waHref(info?.phone);
  const items: { href: string; label: string; cls: string; path: React.ReactNode }[] = [];
  if (social?.facebook)
    items.push({
      href: social.facebook, label: 'Facebook', cls: 'nt-social-facebook',
      path: <path d="M13.5 21v-7h2.4l.4-3h-2.8V9.1c0-.9.3-1.5 1.6-1.5h1.3V4.9c-.3 0-1.1-.1-2-.1-2 0-3.4 1.2-3.4 3.5V11H8.5v3H11v7h2.5z" />,
    });
  if (wa)
    items.push({
      href: wa, label: 'WhatsApp', cls: 'nt-social-whatsapp',
      path: <path d="M12 2a10 10 0 0 0-8.6 15.1L2 22l5-1.3A10 10 0 1 0 12 2zm5.2 14.2c-.2.6-1.3 1.2-1.8 1.2-.5.1-1 .2-3.4-.7-2.9-1.2-4.7-4.1-4.9-4.3-.1-.2-1.1-1.5-1.1-2.9s.7-2 1-2.3c.2-.3.5-.3.7-.3h.5c.2 0 .4 0 .6.5l.9 2.1c.1.2.1.4 0 .6l-.4.6-.4.5c-.1.1-.3.3-.1.6.2.3.8 1.4 1.8 2.2 1.2 1.1 2.3 1.5 2.6 1.6.3.1.5.1.7-.1l1-1.2c.2-.3.4-.2.7-.1l2.1 1c.3.2.5.3.6.4 0 .1 0 .7-.2 1.2z" />,
    });
  if (social?.youtube)
    items.push({
      href: social.youtube, label: 'YouTube', cls: 'nt-social-youtube',
      path: <path d="M22 8.2a2.8 2.8 0 0 0-2-2C18.3 5.8 12 5.8 12 5.8s-6.3 0-8 .4a2.8 2.8 0 0 0-2 2A29 29 0 0 0 1.6 12 29 29 0 0 0 2 15.8a2.8 2.8 0 0 0 2 2c1.7.4 8 .4 8 .4s6.3 0 8-.4a2.8 2.8 0 0 0 2-2 29 29 0 0 0 .4-3.8 29 29 0 0 0-.4-3.8zM9.8 15.5v-7l6 3.5-6 3.5z" />,
    });
  if (social?.instagram)
    items.push({
      href: social.instagram, label: 'Instagram', cls: 'nt-social-instagram',
      path: <path d="M12 2.2c3.2 0 3.6 0 4.9.1 3.3.1 4.8 1.7 4.9 4.9 0 1.3.1 1.6.1 4.8s0 3.6-.1 4.8c-.1 3.2-1.7 4.8-4.9 4.9-1.3 0-1.6.1-4.9.1s-3.6 0-4.8-.1c-3.3-.1-4.8-1.7-4.9-4.9C2.2 15.6 2.2 15.2 2.2 12s0-3.6.1-4.8C2.4 4 4 2.4 7.2 2.3 8.4 2.2 8.8 2.2 12 2.2zm0 3.6a6.2 6.2 0 1 0 0 12.4 6.2 6.2 0 0 0 0-12.4zm0 10.2a4 4 0 1 1 0-8 4 4 0 0 1 0 8zm6.4-11.8a1.4 1.4 0 1 0 0 2.9 1.4 1.4 0 0 0 0-2.9z" />,
    });
  if (social?.tiktok)
    items.push({
      href: social.tiktok, label: 'TikTok', cls: 'nt-social-tiktok',
      path: <path d="M16.6 3c.4 2.2 1.8 3.6 4.1 3.8v3c-1.6 0-3-.5-4.1-1.3v6.3c0 3.4-2.4 5.7-5.6 5.7A5.5 5.5 0 0 1 5.4 15c0-3.2 2.6-5.6 6-5.4v3.1c-1.6-.3-2.9.7-2.9 2.2 0 1.4 1.1 2.5 2.5 2.5 1.5 0 2.6-1.1 2.6-2.9V3h3z" />,
    });
  if (social?.twitter)
    items.push({
      href: social.twitter, label: 'X', cls: 'nt-social-x',
      path: <path d="M17.8 3h3l-6.7 7.7L22 21h-6.2l-4.8-6.3L5.4 21h-3l7.2-8.2L2 3h6.4l4.4 5.8L17.8 3zm-1.1 16.1h1.7L7.4 4.8H5.6l11.1 14.3z" />,
    });
  if (social?.telegram)
    items.push({
      href: social.telegram, label: 'Telegram', cls: 'nt-social-telegram',
      path: <path d="M21.9 3.4 2.7 10.8c-1.3.5-1.3 1.3-.2 1.6l4.9 1.5 1.9 5.8c.2.7.4.9 1 .9.4 0 .6-.2 1-.5l2.3-2.2 4.7 3.5c.9.5 1.5.2 1.7-.8l3.1-14.6c.3-1.3-.5-1.9-1.2-1.6zM8.5 13.4l10.6-6.7c.5-.3 1-.1.6.2l-9 8.1-.4 3.8-1.8-5.4z" />,
    });
  if (!items.length) return null;
  return (
    <div className="nt-social-row">
      {items.map((it) => (
        <a
          key={it.label}
          href={it.href}
          target="_blank"
          rel="noreferrer"
          aria-label={it.label}
          title={it.label}
          className={'nt-social-link ' + it.cls}
        >
          <svg viewBox="0 0 24 24" aria-hidden="true">{it.path}</svg>
        </a>
      ))}
    </div>
  );
}

export function NewFooter({
  initialDivisionInfos,
}: {
  initialDivisionInfos?: PublicDivisionInfo[];
} = {}) {
  const info = usePublicInfo();
  const { keys: onDivisions, multi } = useOnDivisions();
  const [divisionInfos, setDivisionInfos] = useState<PublicDivisionInfo[]>(
    initialDivisionInfos ?? [],
  );
  const classes = coreClassesOf(info);
  const year = toBn(new Date().getFullYear());

  useEffect(() => {
    if (!multi) return;
    let cancelled = false;
    api.publicDivisionContent('').then((r) => {
      if (!cancelled && r.ok) setDivisionInfos(r.data.infos || []);
    });
    return () => {
      cancelled = true;
    };
  }, [multi]);

  return (
    <footer className="nt-footer">
      <div className="nt-footer-inner">
        <div className="nt-footer-brand">
          <InstitutionLogo className="nt-logo" alt="" />
          <b>{info?.instituteName || ''}</b>
          {info?.instituteNameEn ? <small>{info.instituteNameEn}</small> : null}
          {info?.address ? <p>{info.address}</p> : null}
          {info?.phone ? (
            <p>
              <a href={telHref(info.phone)}>{info.phone}</a>
            </p>
          ) : null}
          {info?.email ? <p>{info.email}</p> : null}
        </div>
        <div className="nt-footer-cols">
          <div>
            <b>শ্রেণিসমূহ</b>
            {classes.map((c) => (
              <Link key={c.className} href={withTemplate(`/class/${classKeyFromName(c.className)}`)}>
                {coreClassLabel(c)}
              </Link>
            ))}
          </div>
          {multi && (
            <div>
              <b>বিভাগসমূহ</b>
              {onDivisions.map((k) => {
                const name = divisionInfos.find((d) => d.division === k)?.name;
                return name ? (
                  <Link key={k} href={`/division/${k}`}>
                    {name}
                  </Link>
                ) : null;
              })}
            </div>
          )}
          <div>
            <b>দ্রুত লিংক</b>
            <Link href={withTemplate('/faculty')}>শিক্ষকবৃন্দ</Link>
            <Link href={withTemplate('/#notices')}>নোটিশ</Link>
            <Link href={withTemplate('/admission')}>ভর্তি</Link>
            <Link href={withTemplate('/results')}>রেজাল্ট</Link>
            <Link href="/student/login">শিক্ষার্থী লগইন</Link>
            <Link href="/login">লগইন</Link>
          </div>
        </div>
      </div>
      <div className="nt-copy">
        © {year} {info?.instituteName || ''} — সব অধিকার সংরক্ষিত
      </div>
    </footer>
  );
}

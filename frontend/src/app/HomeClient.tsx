'use client';

import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import InstitutionLogo from '@/components/InstitutionLogo';
import Link from 'next/link';
import { api, type ApiResult, type PublicDirector, type PublicDivisionInfo, type PublicEvent, type PublicInfo, type PublicNotice, type PublicTestimonial } from '@/lib/api';
import { useAuth } from '@/components/AuthProvider';
import { useLang } from '@/lib/i18n';
import { classBn, CLASS_ORDER, telHref, toBn, waHref } from '@/lib/utils';
import { EmptyState } from '@/components/graphics';
import { PublicFooter } from '@/components/PublicChrome';
import PublicAdmissionBanner from '@/components/PublicAdmissionBanner';
import InstallApp from '@/components/InstallApp';
import { DivisionSwitchesProvider, useDivisionSwitches } from '@/lib/divisionSwitches';
import { PublicInfoProvider } from '@/lib/usePublicInfo';
import type { HomepageInitialData } from '@/lib/homepageInitial';
import { DIVISION_CLS, DIVISION_ORDER, type DivisionKey } from '@/lib/divisions';
import { useHomepageTemplate } from '@/lib/homepageTemplate';
import { useInstitutionIdentity } from '@/lib/institutionIdentity';
import NewHomepage from '@/components/template/NewHomepage';
import BoardResultsSection from '@/components/BoardResultsSection';
import VideoGallerySection from '@/components/VideoGallerySection';

// Layout effect on the client only (avoids the SSR useLayoutEffect warning).
const useIsomorphicLayoutEffect = typeof window !== 'undefined' ? useLayoutEffect : useEffect;

// Institution name/contact/slogan/goal/map come from DB settings
// (publicInfo) — no institution values in code; blanks while loading.

const scrollToId = (id: string) => {
  document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
};

const classLabel = (c: string, lang: string, t: (s: string) => string, label?: string) =>
  lang === 'bn' ? (label || classBn(c)) + ' ' + t('শ্রেণি') : 'Class ' + c;

const icTeacher = (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M12 4 2.5 9 12 14l9.5-5L12 4z" />
    <path d="M6.5 11.5V16c0 1.5 2.5 2.5 5.5 2.5s5.5-1 5.5-2.5v-4.5" />
    <path d="M21 9v5" />
  </svg>
);


// Bengali digits → ASCII (used by the wa.me link helper below).
const BN_DIGITS: Record<string, string> = { '০': '0', '১': '1', '২': '2', '৩': '3', '৪': '4', '৫': '5', '৬': '6', '৭': '7', '৮': '8', '৯': '9' };

const icPhone = (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3.1 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.1 4.2 2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7c.13.96.36 1.9.7 2.8a2 2 0 0 1-.45 2.1L8.1 9.9a16 16 0 0 0 6 6l1.3-1.3a2 2 0 0 1 2.1-.45c.9.34 1.84.57 2.8.7A2 2 0 0 1 22 16.9z" />
  </svg>
);

// WhatsApp brand glyph (filled) — a director's mobile links to wa.me.
const icWhatsApp = (
  <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
    <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413z" />
  </svg>
);

// Mobile → wa.me link for a Bangladeshi mobile (Bengali digits are
// converted first). Reuses BN_DIGITS above.
const waLink = (mobile: string) => {
  const d = mobile.replace(/[০-৯]/g, (c) => BN_DIGITS[c] || c).replace(/\D/g, '');
  if (!d) return '';
  const intl = d.startsWith('880') ? d : d.startsWith('0') ? '880' + d.slice(1) : '880' + d;
  return 'https://wa.me/' + intl;
};

const icChevron = (
  <svg className="pub-chev" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="m6 9 6 6 6-6" />
  </svg>
);

const icMosque = (
  <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
    <path d="M12 2.6c.35 1.05-.4 1.7-1.25 1.9C9 5.2 7.5 7 7.5 9.2v.8h9v-.8c0-2.2-1.5-4-3.25-4.7-.85-.2-1.6-.85-1.25-1.9z" />
    <rect x="5" y="10" width="14" height="9.4" rx="1" />
    <rect x="2.4" y="7" width="1.9" height="12.4" rx=".95" />
    <rect x="19.7" y="7" width="1.9" height="12.4" rx=".95" />
  </svg>
);

const icCrescent = (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M20 13.5A8.5 8.5 0 0 1 10.5 4 8.5 8.5 0 1 0 20 13.5z" />
    <path d="M17.6 3.4l.65 1.7 1.7.65-1.7.65-.65 1.7-.65-1.7-1.7-.65 1.7-.65.65-1.7z" fill="currentColor" stroke="none" />
  </svg>
);

const icMonitor = (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <rect x="3" y="4" width="18" height="12" rx="2" />
    <path d="M9 20h6M12 16v4" />
  </svg>
);

const icMail = (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <rect x="2.5" y="4.5" width="19" height="15" rx="2" />
    <path d="m3.5 6.5 8.5 6 8.5-6" />
  </svg>
);

const icPin = (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0z" />
    <circle cx="12" cy="10" r="3" />
  </svg>
);

// Hero division blocks render in DIVISION_ORDER for the 2x2 grid;
// names/subs/images come from the DB and stay in Bengali in both
// languages (proper names).
// Class icon colours in the nav dropdown (approved v2 mockup): one colour
// per class for the 10MS-style coloured number tiles (৫ red, ৬ purple,
// ৭ green, ৮ orange, ৯ amber, ১০ blue), in CLASS_ORDER.
const CLASS_COLORS = ['#ef4444', '#8b5cf6', '#22c55e', '#f97316', '#eab308', '#3b82f6'];

// Division card icons (structural, per key). The name/sub/img on each
// card come from the DB (DivisionInfo, edited from /division-customize)
// — no institution values in code (2026-12-13).
const DIVISION_ICONS: Record<DivisionKey, JSX.Element> = {
  madrasa: icMosque,
  quran: icCrescent,
  coaching: icTeacher,
  computer: icMonitor,
};

// Director Panel (approved radiant mockup, 2026-12-04): desktop and
// mobile both show the directors in one row. The list comes only from
// the DB (/api/public/directors, edited from /directors) — a skeleton
// shows while it loads and the section is hidden when there are none.

// Events marquee (approved 2026-12-04, Ten Minute School gallery style):
// two rows of event photos scrolling forever in opposite directions. The
// marquee shows the photos only, like 10 Minute School's gallery wall,
// and tapping a photo opens a popup with its title, date and
// description. The list comes only from the DB (/api/public/events,
// edited from /events) — a skeleton shows while it loads and the
// section is hidden when there are none.

// A marquee half must be wider than the viewport, otherwise a gap opens at
// the end of the -50% loop. Repeat a short list until it has at least `min`
// photos (this matters when the admin keeps very few active events).
const repeatTo = (items: PublicEvent[], min: number): PublicEvent[] => {
  if (items.length === 0) return items;
  const out: PublicEvent[] = [];
  while (out.length < min) out.push(...items);
  return out.slice(0, Math.max(min, items.length));
};

// Notice board (approved template v4): short month names for the navy date
// block, and the category → tag colour class.
const MONTHS_SHORT_BN = ['জানু', 'ফেব্রু', 'মার্চ', 'এপ্রিল', 'মে', 'জুন', 'জুলাই', 'আগস্ট', 'সেপ্টে', 'অক্টো', 'নভে', 'ডিসে'];
const CATEGORY_CLASS: Record<string, string> = {
  'জরুরি': 'cat-urgent',
  'বকেয়া': 'cat-dues',
  'ভর্তি': 'cat-admission',
  'রুটিন': 'cat-routine',
  'অন্যান্য': 'cat-other',
};
const noticeDateParts = (ymd: string) => {
  const p = String(ymd || '').slice(0, 10).split('-');
  if (p.length < 3) return { day: '—', monthYear: '' };
  const m = parseInt(p[1], 10);
  return {
    day: toBn(parseInt(p[2], 10)),
    monthYear: (MONTHS_SHORT_BN[m - 1] || '') + ' ' + toBn(p[0]),
  };
};

const icDownload = (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M12 3v11" />
    <path d="m7.5 10.5 4.5 4.5 4.5-4.5" />
    <path d="M4 17v2a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-2" />
  </svg>
);

// Testimonials (10 Minute School style, bottom of the homepage). The
// rows come only from the DB (/api/public/testimonials, edited from
// /testimonials) — a skeleton shows while they load and the section is
// hidden when there are none.
// Long comments collapse after this many characters; the green "আরও দেখুন"
// expands that card in place. Short comments show in full, no link.
const TESTI_TRUNC = 140;

const icStar = (
  <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
    <path d="M12 2.5l2.95 5.98 6.6.96-4.78 4.66 1.13 6.59L12 17.57l-5.9 3.12 1.13-6.59L2.45 9.44l6.6-.96L12 2.5z" />
  </svg>
);

// Flat-illustration avatars (10 Minute School style): male — short brown
// hair, blue shirt + tie; female — brown bob, blue top. Not real photos.
const avatarMale = (
  <svg viewBox="0 0 50 50" aria-hidden="true">
    <path d="M10 50c0-8 6-13 15-13s15 5 15 13z" fill="#2b6cb0" />
    <path d="M21 38l4-3 4 3-4 2z" fill="#fff" />
    <path d="M25 39l-2 4 2 5 2-5z" fill="#1e3a8a" />
    <circle cx="25" cy="22" r="11" fill="#f2c9a0" />
    <path d="M14 21c0-6.5 5-11 11-11s11 4.5 11 11c-2-4.5-5.5-6.5-11-6.5S16 16.5 14 21z" fill="#6b4423" />
  </svg>
);
const avatarFemale = (
  <svg viewBox="0 0 50 50" aria-hidden="true">
    <path d="M10 50c0-8 6-13 15-13s15 5 15 13z" fill="#2b6cb0" />
    <circle cx="25" cy="21" r="13" fill="#6b4423" />
    <circle cx="25" cy="23" r="10" fill="#f2c9a0" />
    <path d="M15 22c0-6 4.5-10 10-10s10 4 10 10c-1.5-4-4.5-6-10-6s-8.5 2-10 6z" fill="#6b4423" />
  </svg>
);

// Homepage template switch (owner panel): 'green-gold' renders the new
// cream/green/gold homepage; anything else (incl. any fetch failure)
// renders the classic homepage below, unchanged.
export default function PublicHomePage({
  initial,
}: {
  initial: HomepageInitialData;
}) {
  return (
    <PublicInfoProvider initial={initial.info}>
      <DivisionSwitchesProvider initial={initial.divisionSwitches}>
        <PublicHomePageInner initial={initial} />
      </DivisionSwitchesProvider>
    </PublicInfoProvider>
  );
}

function PublicHomePageInner({ initial }: { initial: HomepageInitialData }) {
  const template = useHomepageTemplate();
  if (template === 'green-gold') return <NewHomepage initial={initial} />;
  return <ClassicHomePage initial={initial} />;
}

function ClassicHomePage({ initial }: { initial: HomepageInitialData }) {
  const { t, lang } = useLang();
  const identity = useInstitutionIdentity();
  const { user, logout } = useAuth();
  const [info, setInfo] = useState<PublicInfo | null>(initial.info);
  const [notices, setNotices] = useState<PublicNotice[] | null>(initial.notices);
  const [showAllNotices, setShowAllNotices] = useState(false);
  // Testimonials/directors/events/division cards come only from the DB:
  // null while the first fetch is in flight (skeleton), [] when the DB
  // has none (section hidden). No demo/fallback rows in code.
  const [testimonials, setTestimonials] = useState<PublicTestimonial[] | null>(initial.testimonials);
  const [expandedTesti, setExpandedTesti] = useState<Record<number, boolean>>({});
  // Directors — from /api/public/directors. Tapping a card expands it
  // (openDirector).
  const [directors, setDirectors] = useState<PublicDirector[] | null>(initial.directors);
  const [openDirector, setOpenDirector] = useState<number | null>(null);
  // Events marquee — from /api/public/events.
  const [events, setEvents] = useState<PublicEvent[] | null>(initial.events);
  // Division cards (name/sub/img) — DivisionInfo rows from
  // /api/public/division-content (infos), edited from
  // /division-customize.
  const [divisionInfos, setDivisionInfos] = useState<PublicDivisionInfo[] | null>(initial.divisionInfos);
  // Tap-to-open event popup: the tapped photo's full details. While it is
  // open the marquee is paused (see the imperative pub-events-paused
  // toggle below — it must NOT live in the section's React className).
  const [openEvent, setOpenEvent] = useState<PublicEvent | null>(null);
  // Escape closes the event popup (the message popup has no Escape key).
  useEffect(() => {
    if (!openEvent) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpenEvent(null); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [openEvent]);
  // Pause the marquee while the event popup is open. The paused class is
  // toggled imperatively on the section element (NOT in its React
  // className): the scroll-reveal observer adds .reveal-in to this element
  // directly, and a React className rewrite would wipe it — the section
  // would fall back to .reveal (opacity 0) and stay black after the popup
  // closes. Toggling imperatively keeps .reveal-in intact.
  const eventsSectionRef = useRef<HTMLElement | null>(null);
  useEffect(() => {
    eventsSectionRef.current?.classList.toggle('pub-events-paused', !!openEvent);
  }, [openEvent]);
  const testiTrackRef = useRef<HTMLDivElement | null>(null);
  const testiDragRef = useRef({ dragging: false, moved: false, startX: 0, startScroll: 0 });
  const testiInitRef = useRef(false);
  // Director Panel carousel: same swipe/drag pattern as testimonials.
  const dirTrackRef = useRef<HTMLDivElement | null>(null);
  const dirDragRef = useRef({ dragging: false, moved: false, startX: 0, startScroll: 0 });
  const dirInitRef = useRef(false);
  // Loading flags: the sections must show "loading", NOT the "no data"
  // empty state, while the first fetch is still in flight. On a cold start
  // (Neon waking) the fetch can take many seconds, and the empty state
  // shown meanwhile made it look as if there were no teachers.
  const [infoLoading, setInfoLoading] = useState(!initial.info);
  // Hamburger menu (replaces the top nav bar, 2026-12-07): hamOpen =
  // the panel is open; hamGroup = which main menu's sub-items are
  // shown ('classes' | 'divisions' | 'others'), null = the three main
  // menus. Opening a group hides the other main menus; ‹ goes back.
  const [hamOpen, setHamOpen] = useState(false);
  const [hamGroup, setHamGroup] = useState<string | null>(null);
  // Student login state (2026-12-07): when a student is logged in, the
  // header shows "আমার ড্যাশবোর্ড" instead of "শিক্ষার্থী লগইন".
  const [studentLoggedIn, setStudentLoggedIn] = useState(false);
  // Owner-panel division switches: only ON divisions show as cards /
  // menu entries. Fail-open (all shown) until/unless the fetch succeeds.
  const { switches: divisionSwitches } = useDivisionSwitches();
  const infosByKey = new Map((divisionInfos || []).map((r) => [r.division, r]));
  const visibleDivisions = DIVISION_ORDER.filter(
    (k) => divisionSwitches[k] !== false && infosByKey.get(k)?.name,
  ).map((k) => {
    const r = infosByKey.get(k)!;
    return { key: k, name: r.name, sub: r.sub, img: r.img, cls: DIVISION_CLS[k], icon: DIVISION_ICONS[k] };
  });
  useEffect(() => {
    let cancelled = false;
    api.studentMe().then((r) => {
      if (!cancelled) setStudentLoggedIn(r.ok);
    });
    return () => {
      cancelled = true;
    };
  }, []);
  const [msgOpen, setMsgOpen] = useState(false);
  const [msgName, setMsgName] = useState('');
  const [msgPhone, setMsgPhone] = useState('');
  const [msgText, setMsgText] = useState('');
  const [msgSending, setMsgSending] = useState(false);
  const [msgSent, setMsgSent] = useState(false);
  const [msgError, setMsgError] = useState('');
  const sendMessage = async () => {
    if (!msgName.trim() || !msgPhone.trim() || !msgText.trim()) {
      setMsgError(t('নাম, মোবাইল নম্বর ও মেসেজ — তিনটিই লিখুন।'));
      return;
    }
    setMsgError('');
    setMsgSending(true);
    try {
      const res = await fetch('/api/public/messages', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: msgName.trim(), phone: msgPhone.trim(), message: msgText.trim() }),
      });
      if (!res.ok) throw new Error('send failed');
      setMsgSent(true);
      setMsgName('');
      setMsgPhone('');
      setMsgText('');
    } catch {
      setMsgError(t('মেসেজ পাঠানো যায়নি। আবার চেষ্টা করুন।'));
    } finally {
      setMsgSending(false);
    }
  };

  useEffect(() => {
    let cancelled = false;
    // One retry per call: on a cold start the first request can fail or
    // time out while Neon wakes from scale-to-zero; the retry lands on a
    // warm function/DB and succeeds. Without the retry the sections stayed
    // on their "no data" empty state after a single cold-start failure.
    const withRetry = async <T,>(
      fn: () => Promise<ApiResult<T>>,
      onOk: (d: T) => void,
      setLoading: (b: boolean) => void,
    ) => {
      const r1 = await fn();
      if (cancelled) return;
      if (r1.ok) {
        onOk(r1.data);
        setLoading(false);
        return;
      }
      await new Promise((res) => setTimeout(res, 2000));
      if (cancelled) return;
      const r2 = await fn();
      if (cancelled) return;
      if (r2.ok) onOk(r2.data);
      setLoading(false);
    };
    withRetry(api.publicInfo, setInfo, setInfoLoading);
    api.publicNotices().then((r) => {
      if (cancelled) return;
      if (r.ok) setNotices(r.data);
      else setNotices([]);
    });
    api.publicTestimonials().then((r) => {
      if (!cancelled) setTestimonials(r.ok ? r.data : []);
    });
    api.publicDirectors().then((r) => {
      if (!cancelled) setDirectors(r.ok ? r.data : []);
    });
    api.publicEvents().then((r) => {
      if (!cancelled) setEvents(r.ok ? r.data : []);
    });
    // No division param = infos only (the division cards' name/sub/img).
    api.publicDivisionContent('').then((r) => {
      if (!cancelled) setDivisionInfos(r.ok ? r.data.infos || [] : []);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  // Scroll reveal: light fade-in + slight slide-up as sections/cards enter
  // the viewport (transform + opacity only, no layout thrash). The observer
  // adds .reveal-in; the CSS handles the transition and respects
  // prefers-reduced-motion. Re-runs when async data lands (or the notice
  // list / class search changes) so freshly mounted cards are observed too.
  // Elements already revealed are skipped (.reveal:not(.reveal-in)).
  useEffect(() => {
    const els = Array.from(document.querySelectorAll<HTMLElement>('.reveal:not(.reveal-in)'));
    if (!els.length) return;
    if (!('IntersectionObserver' in window)) {
      els.forEach((el) => el.classList.add('reveal-in'));
      return;
    }
    const io = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            (entry.target as HTMLElement).classList.add('reveal-in');
            io.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.12, rootMargin: '0px 0px -32px 0px' },
    );
    els.forEach((el) => io.observe(el));
    return () => io.disconnect();
  }, [info, notices, testimonials, directors, events, divisionInfos, infoLoading, showAllNotices]);


  // Testimonials carousel: mouse drag (touch scrolls natively). On release
  // the track snaps to the nearest card. The first view starts half a card
  // in, so a partial card peeks from the left edge like 10 Minute School.
  useIsomorphicLayoutEffect(() => {
    const track = testiTrackRef.current;
    if (!track || testiInitRef.current) return;
    testiInitRef.current = true;
    const first = track.querySelector<HTMLElement>('.testi-card');
    if (!first) return;
    track.scrollLeft = Math.round((first.offsetWidth + 20) / 2);
  }, [testimonials]);

  const testiCardStep = () => {
    const track = testiTrackRef.current;
    const first = track?.querySelector<HTMLElement>('.testi-card');
    return first ? first.offsetWidth + 20 : 390;
  };

  const onTestiPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerType !== 'mouse') return;
    const track = testiTrackRef.current;
    if (!track) return;
    testiDragRef.current = { dragging: true, moved: false, startX: e.clientX, startScroll: track.scrollLeft };
    track.setPointerCapture(e.pointerId);
  };

  const onTestiPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const d = testiDragRef.current;
    const track = testiTrackRef.current;
    if (!d.dragging || !track) return;
    const dx = e.clientX - d.startX;
    if (Math.abs(dx) > 6) d.moved = true;
    track.scrollLeft = d.startScroll - dx;
  };

  const onTestiPointerUp = () => {
    const d = testiDragRef.current;
    const track = testiTrackRef.current;
    if (!d.dragging) return;
    d.dragging = false;
    if (!track || !d.moved) return;
    const idx = Math.round(track.scrollLeft / testiCardStep());
    track.scrollTo({ left: idx * testiCardStep(), behavior: 'smooth' });
  };

  // A drag must not trigger the card's "আরও দেখুন" button underneath it.
  const onTestiClickCapture = (e: React.MouseEvent<HTMLDivElement>) => {
    if (testiDragRef.current.moved) {
      e.preventDefault();
      e.stopPropagation();
      testiDragRef.current.moved = false;
    }
  };

  // Director Panel carousel: swipe/drag left-right like the testimonials.
  // The middle director starts centred, with the others peeking from the
  // sides. Cards snap to centre (CSS scroll-snap: mandatory +
  // scroll-snap-align: center), so no JS snap is needed — the drag only
  // moves the track and the browser centres a card. Runs once the DB
  // list has rendered.
  useIsomorphicLayoutEffect(() => {
    const track = dirTrackRef.current;
    if (!track || dirInitRef.current || !directors || directors.length === 0) return;
    dirInitRef.current = true;
    const cards = track.querySelectorAll<HTMLElement>('.pub-dir-card');
    const mid = cards[Math.floor(cards.length / 2)];
    if (!mid) return;
    track.scrollLeft = Math.round(mid.offsetLeft - (track.clientWidth - mid.offsetWidth) / 2);
  }, [directors]);

  const onDirPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerType !== 'mouse') return;
    const track = dirTrackRef.current;
    if (!track) return;
    dirDragRef.current = { dragging: true, moved: false, startX: e.clientX, startScroll: track.scrollLeft };
    track.setPointerCapture(e.pointerId);
  };

  const onDirPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const d = dirDragRef.current;
    const track = dirTrackRef.current;
    if (!d.dragging || !track) return;
    const dx = e.clientX - d.startX;
    if (Math.abs(dx) > 6) d.moved = true;
    track.scrollLeft = d.startScroll - dx;
  };

  const onDirPointerUp = () => {
    dirDragRef.current.dragging = false;
  };

  // A drag must not trigger the card's tap-to-expand underneath it.
  const onDirClickCapture = (e: React.MouseEvent<HTMLDivElement>) => {
    if (dirDragRef.current.moved) {
      e.preventDefault();
      e.stopPropagation();
      dirDragRef.current.moved = false;
    }
  };

  const instituteName = info?.instituteName || '—';
  const instituteNameEn = info?.instituteNameEn || '';
  const address = info?.address || '—';
  const phone = info?.phone || '—';
  const email = info?.email || '—';
  const phoneTel = telHref(info?.phone);
  const wa = waHref(info?.phone);
  const mapLat = info?.mapLat || '';
  const mapLng = info?.mapLng || '';

  return (
    <div className="pub">
      {/* Preload the hero background photo so the browser fetches it immediately
          instead of only after the CSS is parsed — it is the page's LCP image. */}
      {identity.known && !identity.isCustomer && <link rel="preload" as="image" href="/qap-hero-bg.webp" />}
      <header className="pub-topbar">
        <a className="pub-brand" href="#top" onClick={(e) => { e.preventDefault(); window.scrollTo({ top: 0, behavior: 'smooth' }); }}>
          <InstitutionLogo />
          <span>
            <b>{instituteName}</b>
            <small>{instituteNameEn}</small>
          </span>
        </a>
        <div className="pub-top-actions">
          <a className="pub-icon-btn" href={phoneTel} aria-label={t('ফোন')}>
            {icPhone}
          </a>
          {user ? (
            <>
              <Link className="pub-login-btn" href="/dashboard">{t('ড্যাশবোর্ড')}</Link>
              <button
                type="button"
                className="pub-login-btn secondary"
                onClick={async () => { await logout(); }}
              >
                {t('লগআউট')}
              </button>
            </>
          ) : (
            <>
              {studentLoggedIn && (
                <Link className="pub-login-btn" href="/student">{t('আমার ড্যাশবোর্ড')}</Link>
              )}
              <Link className="pub-login-btn" href="/login">{t('লগইন')}</Link>
            </>
          )}
          <button
            type="button"
            className="pub-ham-btn"
            onClick={() => { setHamOpen(!hamOpen); setHamGroup(null); }}
            aria-expanded={hamOpen}
            aria-label={t('মেনু')}
          >
            <span />
            <span />
            <span />
          </button>
        </div>
        {/* Hamburger menu — replaces the top nav bar. Main menus first;
            tapping one shows ONLY its sub-items (other main menus hide);
            ‹ goes back to the main menus, X (or an outside tap) closes. */}
        {hamOpen && (
          <>
            <button type="button" className="pub-ham-backdrop" aria-hidden="true" tabIndex={-1} onClick={() => { setHamOpen(false); setHamGroup(null); }} />
            <div className="pub-ham-panel" role="dialog" aria-label={t('মেনু')}>
              <div className="pub-ham-head">
                {hamGroup && (
                  <button type="button" className="pub-ham-back" onClick={() => setHamGroup(null)} aria-label={t('ফিরুন')}>‹</button>
                )}
                <b>{hamGroup === 'classes' ? t('ক্লাস ৫-১০') : hamGroup === 'divisions' ? t('বিভাগ') : hamGroup === 'others' ? t('অন্যান্য') : t('মেনু')}</b>
                <button type="button" className="pub-ham-close" onClick={() => { setHamOpen(false); setHamGroup(null); }} aria-label={t('বন্ধ করুন')}>×</button>
              </div>
              {hamGroup === null ? (
                <div className="pub-ham-list">
                  {divisionSwitches.coaching && (
                    <button type="button" className="pub-ham-item" onClick={() => setHamGroup('classes')}>
                      <span>{t('ক্লাস ৫-১০')}</span><span className="pub-ham-chev">›</span>
                    </button>
                  )}
                  <button type="button" className="pub-ham-item" onClick={() => setHamGroup('divisions')}>
                    <span>{t('বিভাগ')}</span><span className="pub-ham-chev">›</span>
                  </button>
                  <button type="button" className="pub-ham-item" onClick={() => setHamGroup('others')}>
                    <span>{t('অন্যান্য')}</span><span className="pub-ham-chev">›</span>
                  </button>
                  <hr />
                  <Link href={studentLoggedIn ? '/student' : '/student/login'} onClick={() => { setHamOpen(false); setHamGroup(null); }}>
                    {studentLoggedIn ? t('আমার ড্যাশবোর্ড') : t('শিক্ষার্থী লগইন')}
                  </Link>
                </div>
              ) : hamGroup === 'classes' ? (
                <div className="pub-ham-list">
                  {(info?.classes?.length
                    ? info.classes.map((c) => ({ name: c.className, label: c.labelBn }))
                    : identity.known && !identity.isCustomer
                      ? CLASS_ORDER.map((c) => ({ name: c as string, label: undefined as string | undefined }))
                      : []
                  ).map((c, i) => (
                    <Link key={c.name} href="/division/coaching" onClick={() => { setHamOpen(false); setHamGroup(null); }}>
                      <span className="pub-dd-ic" style={{ background: CLASS_COLORS[i % CLASS_COLORS.length] }}>{toBn(i + 5)}</span>
                      {classLabel(c.name, lang, t, c.label)}
                    </Link>
                  ))}
                  <hr />
                  <Link href="/division/coaching" onClick={() => { setHamOpen(false); setHamGroup(null); }}>
                    <span className="pub-dd-ic" style={{ background: '#16a34a' }}>{t('সব')}</span>
                    {t('সব ক্লাস দেখুন')}
                  </Link>
                </div>
              ) : hamGroup === 'divisions' ? (
                <div className="pub-ham-list">
                  {visibleDivisions.map((d) => (
                    <Link key={d.key} href={`/division/${d.key}`} onClick={() => { setHamOpen(false); setHamGroup(null); }}>
                      <span className={`pub-dd-ic ${d.cls}`} style={{ background: 'var(--glow)' }}>{d.icon}</span>
                      {d.name} {d.sub}
                    </Link>
                  ))}
                </div>
              ) : (
                <div className="pub-ham-list">
                  {divisionSwitches.coaching && (
                    <>
                      <Link href="/division/coaching" onClick={() => { setHamOpen(false); setHamGroup(null); }}>{t('রুটিন')}</Link>
                      <Link href="/division/coaching#teachers" onClick={() => { setHamOpen(false); setHamGroup(null); }}>{t('শিক্ষকবৃন্দ')}</Link>
                    </>
                  )}
                  <button type="button" onClick={() => { setHamOpen(false); setHamGroup(null); scrollToId('notices'); }}>{t('নোটিশ')}</button>
                  <button type="button" onClick={() => { setHamOpen(false); setHamGroup(null); scrollToId('results'); }}>{t('রেজাল্ট')}</button>
                </div>
              )}
            </div>
          </>
        )}
      </header>

      {/* Admission banner — thin red strip directly below the header, above
          the hero (shared component, also shown on every division page). */}
      <PublicAdmissionBanner initial={initial} />

      {/* PWA install — renders nothing unless the browser offers it (or iOS). */}
      <InstallApp />

      <section
        className="pub-hero reveal"
        id="top"
        style={
          identity.known && !identity.isCustomer
            ? undefined
            : { backgroundImage: 'linear-gradient(180deg, rgba(7,11,29,.52), rgba(7,11,29,.58) 45%, rgba(7,11,29,.68))' }
        }
      >
        <div className="pub-hero-stars" aria-hidden="true" />
        <div className="pub-hero-arc" aria-hidden="true" />
        <InstitutionLogo className="pub-hero-logo" />
        <h1 className="pub-hero-slogan">
          <span className="slogan-line">{info?.slogan ? t(info.slogan) : '—'}</span>
        </h1>
        <div className="pub-hero-goal-pill">{identity.isCustomer || !identity.known ? t('লক্ষ্য উদ্দেশ্য:') : t('QAP- এর লক্ষ্য উদ্দেশ্য:')}</div>
        <p className="pub-hero-goal-text">
          {info?.goalText ? t(info.goalText) : '—'}
        </p>
        {divisionInfos === null ? (
          <div className="div-grid" id="divisions" aria-busy="true" aria-label={t('লোড হচ্ছে…')}>
            <span className="skel skel-card" />
            <span className="skel skel-card" />
            <span className="skel skel-card" />
            <span className="skel skel-card" />
          </div>
        ) : (
          <div className={`div-grid div-grid-count-${visibleDivisions.length}`} id="divisions">
            {visibleDivisions.map((d) => (
              <Link key={d.key} href={`/division/${d.key}`} className={`div-block ${d.cls}`}>
                {d.img ? <img className="div-photo" src={d.img} alt={d.name} loading="lazy" /> : null}
                <span className="div-ic" aria-hidden="true">{d.icon}</span>
                <div className="div-name">{d.name}</div>
                <div className="div-sub">{d.sub}</div>
              </Link>
            ))}
          </div>
        )}
        <a className="pub-hero-cta-call" href={phoneTel}>
          {t('ভর্তি হতে যোগাযোগ করুন')} - {phone}
        </a>
      </section>

      {/* Director Panel — above the notice board (approved radiant mockup,
          2026-12-04). Dark section, radiant gradient cards, red wave shape
          below. Directors in one row on desktop and mobile, from the DB
          (/directors); skeleton while loading, hidden when none. */}
      {directors === null ? (
        <section className="pub-section" aria-busy="true" aria-label={t('লোড হচ্ছে…')}>
          <span className="skel skel-title" style={{ marginLeft: 'auto', marginRight: 'auto' }} />
          <div className="skel-row">
            <span className="skel skel-card" />
            <span className="skel skel-card" />
            <span className="skel skel-card" />
          </div>
        </section>
      ) : directors.length > 0 ? (
      <section className="pub-directors reveal" id="directors">
        <div className="pub-dir-stars" aria-hidden="true" />
        <div className="pub-dir-arc" aria-hidden="true" />
        <h2 className="pub-dir-title">{t('পরিচালক প্যানেল')}</h2>
        <div
          className="pub-dir-grid"
          ref={dirTrackRef}
          onPointerDown={onDirPointerDown}
          onPointerMove={onDirPointerMove}
          onPointerUp={onDirPointerUp}
          onPointerLeave={onDirPointerUp}
          onClickCapture={onDirClickCapture}
        >
          {directors.map((d) => {
            const open = openDirector === d.id;
            const quals = (d.qualifications || '').split('\n').map((q) => q.trim()).filter(Boolean);
            const wa = d.mobile ? waLink(d.mobile) : '';
            return (
              <article
                className={'pub-dir-card' + (open ? ' open' : '')}
                key={d.id}
                onClick={() => setOpenDirector(open ? null : d.id)}
                aria-expanded={open}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    setOpenDirector(open ? null : d.id);
                  }
                }}
              >
                <div className="pub-dir-photo">
                  {d.photo ? (
                    <img src={d.photo} alt={d.name} loading="lazy" />
                  ) : (
                    <span className="pub-dir-initial" aria-hidden="true">{d.name.trim().charAt(0)}</span>
                  )}
                </div>
                <div className="pub-dir-name">{d.name}</div>
                <span className="pub-dir-role">{t(d.role)}</span>
                {open && (quals.length > 0 || wa) && (
                  <div className="pub-dir-detail">
                    {quals.length > 0 && (
                      <>
                        <div className="pub-dir-qual-title">{t('শিক্ষাগত যোগ্যতা')}</div>
                        <ul className="pub-dir-quals">
                          {quals.map((q, qi) => (
                            <li key={qi}>{q}</li>
                          ))}
                        </ul>
                      </>
                    )}
                    {wa && (
                      <a
                        className="pub-dir-mobile"
                        href={wa}
                        target="_blank"
                        rel="noopener noreferrer"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <span className="pub-dir-wa" aria-hidden="true">{icWhatsApp}</span>
                        {d.mobile}
                      </a>
                    )}
                  </div>
                )}
              </article>
            );
          })}
        </div>
        <div className="pub-dir-wave" aria-hidden="true" />
      </section>
      ) : null}

      {/* Notice board — right after the four-division group (approved v4).
          Only a downloadable notice shows its "PDF ডাউনলোড" button; the
          per-notice toggle is controlled from the backend/admin. */}
      <section className="pub-section reveal" id="notices">
        <h2>{t('নোটিশ বোর্ড')}</h2>
        {!notices || notices.length === 0 ? (
          <EmptyState kind="generic">{t('এখনো কোনো নোটিশ প্রকাশিত হয়নি।')}</EmptyState>
        ) : (
          <>
            <div className="notice-toolbar">
              <span>{t('সর্বমোট {n}টি নোটিশ', { n: toBn(notices.length) })}</span>
            </div>
            <div className="notice-list">
              {(showAllNotices ? notices : notices.slice(0, 2)).map((n) => {
                const i = notices.indexOf(n);
                const dp = noticeDateParts(n.date);
                const catCls = CATEGORY_CLASS[n.category] || 'cat-other';
                return (
                  <article className="notice-card nb-card" key={n.id}>
                    <div className="nb-date" aria-hidden="true">
                      <b>{dp.day}</b>
                      <span>{dp.monthYear}</span>
                    </div>
                    <div className="nb-body">
                      <div className="nb-top">
                        {n.category ? <span className={`nb-tag ${catCls}`}>{t(n.category)}</span> : <span />}
                        <span className="nb-no muted">{t('নোটিশ নং {no}', { no: toBn(i + 1) })}</span>
                      </div>
                      <b className="nb-title">{n.title}</b>
                      <p>{n.body}</p>
                    </div>
                    {n.downloadable && (
                      <a className="nb-pdf" href={`/notice/${n.id}`} target="_blank" rel="noopener noreferrer">
                        {icDownload} {t('PDF ডাউনলোড')}
                      </a>
                    )}
                  </article>
                );
              })}
            </div>
            {notices.length > 2 && (
              <button
                type="button"
                className="notice-more"
                onClick={() => setShowAllNotices(!showAllNotices)}
                aria-expanded={showAllNotices}
              >
                <span className="notice-more-main">
                  <span className={'notice-more-chev' + (showAllNotices ? ' open' : '')}>{icChevron}</span>
                  {showAllNotices ? t('কম দেখুন') : t('আরও দেখুন')}
                </span>
                {!showAllNotices && (
                  <span className="notice-more-sub">
                    {t('এ যাবৎকালের আরও {n}টি নোটিশ দেখতে ক্লিক করুন', { n: toBn(notices.length - 2) })}
                  </span>
                )}
              </button>
            )}
          </>
        )}
      </section>

      {/* Events marquee — below the notice board, above the testimonials
          (approved 2026-12-04, Ten Minute School gallery style): two rows
          of event photos scrolling forever in opposite directions. The top
          row moves right-to-left, the bottom row left-to-right; hovering
          pauses both. Each row's photo list is duplicated so the -50% loop
          is seamless; the bottom row is rotated by half so the two rows
          show different photos. Photos only, no captions — like 10MS.
          Tapping a photo opens a popup with its title, date and
          description (the admin's text from /events); while the popup is
          open the marquee pauses. Skeleton while loading; hidden when
          the DB has no active events. */}
      {events === null ? (
        <section className="pub-section" aria-busy="true" aria-label={t('লোড হচ্ছে…')}>
          <span className="skel skel-title" style={{ marginLeft: 'auto', marginRight: 'auto' }} />
          <div className="skel-row">
            <span className="skel skel-card" />
            <span className="skel skel-card" />
            <span className="skel skel-card" />
          </div>
        </section>
      ) : events.length > 0 ? (
      <section className="pub-events reveal" id="events" ref={eventsSectionRef}>
        <h2 className="pub-events-title">{t('আমাদের ইভেন্টসমূহ')}</h2>
        <p className="pub-events-sub">{t('প্রতিষ্ঠানের বিভিন্ন অনুষ্ঠানের মুহূর্তগুলো')}</p>
        <div className="events-row">
          <div className="events-track events-track-l">
            {[...repeatTo(events, 6), ...repeatTo(events, 6)].map((e, i) => (
              <button type="button" className="events-item" key={`a-${i}`} onClick={() => setOpenEvent(e)} aria-label={e.title || t('ইভেন্টের ছবি')}>
                <img className="events-img" src={e.image} alt={e.title || t('ইভেন্টের ছবি')} loading="lazy" draggable={false} />
              </button>
            ))}
          </div>
        </div>
        <div className="events-row">
          <div className="events-track events-track-r">
            {[...repeatTo([...events.slice(3), ...events.slice(0, 3)], 6), ...repeatTo([...events.slice(3), ...events.slice(0, 3)], 6)].map((e, i) => (
              <button type="button" className="events-item" key={`b-${i}`} onClick={() => setOpenEvent(e)} aria-label={e.title || t('ইভেন্টের ছবি')}>
                <img className="events-img" src={e.image} alt={e.title || t('ইভেন্টের ছবি')} loading="lazy" draggable={false} />
              </button>
            ))}
          </div>
        </div>
      </section>
      ) : null}

      {/* Event popup — tapping a marquee photo shows its full details:
          photo, title, date and the admin's description from /events.
          Same overlay/modal pattern as the message popup. Closes on the
          backdrop, the X button, or the Escape key. */}
      {openEvent && (
        <div className="pub-msg-overlay" onClick={() => setOpenEvent(null)}>
          <div className="pub-msg-modal pub-event-modal" onClick={(e) => e.stopPropagation()} role="dialog" aria-modal="true" aria-label={openEvent.title || t('ইভেন্টের ছবি')}>
            <img className="pub-event-photo" src={openEvent.image} alt={openEvent.title || t('ইভেন্টের ছবি')} />
            <button type="button" className="pub-event-close" aria-label={t('বন্ধ করুন')} onClick={() => setOpenEvent(null)}>✕</button>
            <div className="pub-event-body">
              <b className="pub-event-title">{openEvent.title || t('ইভেন্টের ছবি')}</b>
              {openEvent.eventDate && <span className="pub-event-date">{openEvent.eventDate}</span>}
              {openEvent.description && <p className="pub-event-desc">{openEvent.description}</p>}
            </div>
          </div>
        </div>
      )}

      {/* Video gallery — below the events (approved mockup
          video-gallery-v1.html, 2026-12-21); hidden when empty. */}
      <VideoGallerySection variant="classic" />

      {/* Board exam results (approved mockup v2, 2026-12-21) */}
      <BoardResultsSection variant="classic" initialRows={initial.boardResults} initialInfos={initial.divisionInfos} />

      {/* Testimonials — above the contact section at the very bottom
          of the homepage (10 Minute School style: black section, orange
          stars, gradient heading, full-bleed drag/swipe carousel,
          dark-gradient cards). From the DB (/testimonials); skeleton
          while loading, hidden when none. */}
      {testimonials === null ? (
        <section className="pub-section" aria-busy="true" aria-label={t('লোড হচ্ছে…')}>
          <span className="skel skel-title" style={{ marginLeft: 'auto', marginRight: 'auto' }} />
          <div className="skel-row">
            <span className="skel skel-card" />
            <span className="skel skel-card" />
            <span className="skel skel-card" />
          </div>
        </section>
      ) : testimonials.length > 0 ? (
      <section className="testi reveal" id="testimonials">
        <div className="testi-stars" aria-hidden="true">
          {icStar}{icStar}{icStar}{icStar}{icStar}
        </div>
        <h2 className="testi-heading">
          {t('কেন আমরাই শিক্ষার্থী')} <span className="testi-grad">{t('ও')}</span>
          <br />
          {t('অভিভাবকদের প্রথম')} <span className="testi-grad">{t('পছন্দ?')}</span>
        </h2>
        <div
          className="testi-track"
          ref={testiTrackRef}
          onPointerDown={onTestiPointerDown}
          onPointerMove={onTestiPointerMove}
          onPointerUp={onTestiPointerUp}
          onPointerCancel={onTestiPointerUp}
          onClickCapture={onTestiClickCapture}
        >
          {testimonials.map((tm, ti) => {
            const long = tm.comment.length > TESTI_TRUNC;
            const open = !!expandedTesti[tm.id];
            const text = long && !open ? tm.comment.slice(0, TESTI_TRUNC).trimEnd() + '...' : tm.comment;
            return (
              <article className={`testi-card tg-${tm.gradient || 'maroon'} reveal`} key={tm.id} style={{ transitionDelay: `${ti * 60}ms` }}>
                <p className="testi-comment">{text}</p>
                {long && (
                  <button
                    type="button"
                    className="testi-more"
                    onClick={() => setExpandedTesti((prev) => ({ ...prev, [tm.id]: !prev[tm.id] }))}
                    aria-expanded={open}
                  >
                    {open ? t('কম দেখুন') : t('আরও দেখুন')}
                  </button>
                )}
                <div className="testi-foot">
                  <span className="testi-avatar" aria-hidden="true">
                    {tm.avatarKind === 'female' ? avatarFemale : avatarMale}
                  </span>
                  <span className="testi-who">
                    <b>{tm.name}</b>
                    <small>{tm.classLabel}</small>
                  </span>
                </div>
              </article>
            );
          })}
        </div>
      </section>
      ) : null}

      {/* ভর্তির জন্য যোগাযোগ — হোমপেজের একেবারে নিচে, শিক্ষার্থীদের
          মন্তব্যের নিচে (2026-12-07); ম্যাপ সবসময় স্যাটেলাইট মোডে (t=k)। */}
      <section className="pub-section reveal" id="contact">
        <h2>{t('ভর্তির জন্য যোগাযোগ')}</h2>
        <div className="contact-grid">
          <a className="contact-card" href={phoneTel}>
            <span className="contact-ic" aria-hidden="true">{icPhone}</span>
            <span>
              <small>{t('ফোন')}</small>
              <b>{phone}</b>
            </span>
          </a>
          <a className="contact-card" href={'mailto:' + email}>
            <span className="contact-ic" aria-hidden="true">{icMail}</span>
            <span>
              <small>{t('ইমেইল')}</small>
              <b>{email}</b>
            </span>
          </a>
          <div className="contact-card">
            <span className="contact-ic" aria-hidden="true">{icPin}</span>
            <span>
              <small>{t('ঠিকানা')}</small>
              <b>{address}</b>
            </span>
          </div>
        </div>
        {mapLat && mapLng && (
        <div className="pub-map">
          <iframe
            title={t('আমাদের অবস্থান')}
            src={`https://www.google.com/maps?q=${mapLat},${mapLng}&z=16&t=k&output=embed`}
            loading="lazy"
            referrerPolicy="no-referrer-when-downgrade"
          />
          <a className="pub-map-directions" href={`https://www.google.com/maps/dir/?api=1&destination=${mapLat},${mapLng}`} target="_blank" rel="noreferrer">
            {t('Google Maps-এ দিকনির্দেশনা')}
          </a>
        </div>
        )}
        {directors && directors.length > 0 && (
          <p className="pub-director">
            {t('পরিচালক')}: {directors[0].name}
          </p>
        )}
      </section>

      <div className="reveal">
        <PublicFooter instituteName={instituteName} instituteNameEn={instituteNameEn} phone={phone} email={email} address={address} />
      </div>

      {/* Floating WhatsApp button — number from DB settings. */}
      {wa && (
      <a
        className="pub-wa-fab"
        href={wa}
        target="_blank"
        rel="noopener noreferrer"
        aria-label="WhatsApp"
        title="WhatsApp"
      >
        <img src="/whatsapp-icon.png" alt="WhatsApp" width="56" height="56" />
      </a>
      )}

      {/* Floating message button — opens the direct-message form. */}
      <button
        type="button"
        className="pub-msg-fab"
        aria-label={t('মেসেজ পাঠান')}
        title={t('মেসেজ পাঠান')}
        onClick={() => { setMsgOpen(true); setMsgSent(false); setMsgError(''); }}
      >
        <svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="#fff" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z" /></svg>
      </button>

      {msgOpen && (
        <div className="pub-msg-overlay" onClick={() => setMsgOpen(false)}>
          <div className="pub-msg-modal" onClick={(e) => e.stopPropagation()}>
            <div className="pub-msg-head">
              <b>{t('মেসেজ পাঠান')}</b>
              <button type="button" className="pub-msg-close" aria-label={t('বন্ধ করুন')} onClick={() => setMsgOpen(false)}>✕</button>
            </div>
            {msgSent ? (
              <p className="pub-msg-done">{t('আপনার মেসেজটি পাঠানো হয়েছে। শীঘ্রই উত্তর দেওয়া হবে।')}</p>
            ) : (
              <>
                <label>{t('নাম')}</label>
                <input value={msgName} onChange={(e) => setMsgName(e.target.value)} placeholder={t('আপনার নাম')} />
                <label>{t('মোবাইল নম্বর')}</label>
                <input value={msgPhone} onChange={(e) => setMsgPhone(e.target.value)} placeholder="01XXXXXXXXX" inputMode="tel" />
                <label>{t('মেসেজ')}</label>
                <textarea value={msgText} onChange={(e) => setMsgText(e.target.value)} placeholder={t('আপনার মেসেজ লিখুন...')} rows={4} />
                {msgError && <p className="pub-msg-error">{msgError}</p>}
                <button type="button" className="pub-msg-send" onClick={sendMessage} disabled={msgSending}>
                  {msgSending ? t('পাঠানো হচ্ছে...') : t('মেসেজ পাঠান')}
                </button>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

'use client';

import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { api, type ApiResult, type PublicInfo, type PublicNotice, type RoutineData } from '@/lib/api';
import { useAuth } from '@/components/AuthProvider';
import { useLang } from '@/lib/i18n';
import { addDays, classBn, CLASS_ORDER, dayIndexFromDate, DAY_NAMES, fmtDateBn, money, toBn } from '@/lib/utils';
import { EmptyState } from '@/components/graphics';

// Layout effect on the client only (avoids the SSR useLayoutEffect warning).
const useIsomorphicLayoutEffect = typeof window !== 'undefined' ? useLayoutEffect : useEffect;

const FALLBACK_FEES: Record<string, number> = {
  Five: 500,
  Six: 600,
  Seven: 700,
  Eight: 800,
  Nine: 1000,
  Ten: 1000,
};
const PHONE_BN = '০১৭৭৬-৯৯৭৬৮৮';
const PHONE_TEL = 'tel:01776997688';
const EMAIL = 'qap2k25@gmail.com';
const ADDRESS_BN = 'শিবপুর, আটঘরিয়া, পাবনা';

const scrollToId = (id: string) => {
  document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
};

const classLabel = (c: string, lang: string, t: (s: string) => string) =>
  lang === 'bn' ? classBn(c) + ' ' + t('শ্রেণি') : 'Class ' + c;

const icBook = (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M12 6.5C10.5 4.8 8 4 4.5 4v13c3.5 0 6 .8 7.5 2.5C13.5 17.8 16 17 19.5 17V4c-3.5 0-6 .8-7.5 2.5z" />
    <path d="M12 6.5v13" />
  </svg>
);

const icTeacher = (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M12 4 2.5 9 12 14l9.5-5L12 4z" />
    <path d="M6.5 11.5V16c0 1.5 2.5 2.5 5.5 2.5s5.5-1 5.5-2.5v-4.5" />
    <path d="M21 9v5" />
  </svg>
);

const icBatch = (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <circle cx="9" cy="8" r="3.5" />
    <path d="M3.5 19c.6-3.2 2.8-5 5.5-5s4.9 1.8 5.5 5" />
    <circle cx="17" cy="9" r="2.8" />
    <path d="M15.8 14.3c2.2.4 3.8 1.9 4.2 4.7" />
  </svg>
);

const icExam = (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M4 4v15.5h16" />
    <path d="M8.5 16v-5M12.5 16V8M16.5 16v-3" />
  </svg>
);

const icRoutine = (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <rect x="3.5" y="5" width="17" height="15.5" rx="2" />
    <path d="M3.5 9.5h17M8 3v4M16 3v4" />
    <path d="M7.5 13.5h.01M11 13.5h.01M14.5 13.5h.01M7.5 17h.01M11 17h.01" />
  </svg>
);

const icPhone = (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3.1 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.1 4.2 2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7c.13.96.36 1.9.7 2.8a2 2 0 0 1-.45 2.1L8.1 9.9a16 16 0 0 0 6 6l1.3-1.3a2 2 0 0 1 2.1-.45c.9.34 1.84.57 2.8.7A2 2 0 0 1 22 16.9z" />
  </svg>
);

const icSearch = (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <circle cx="11" cy="11" r="7" />
    <path d="m20 20-3.8-3.8" />
  </svg>
);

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

const FEATURES = [
  { icon: icTeacher, title: 'অভিজ্ঞ শিক্ষক', text: 'প্রতিটি বিষয়ে অভিজ্ঞ ও যত্নশীল শিক্ষক।' },
  { icon: icBatch, title: 'ছোট ব্যাচে পড়ানো', text: 'ছোট ব্যাচে প্রত্যেক ছাত্রের প্রতি আলাদা নজর।' },
  { icon: icExam, title: 'নিয়মিত পরীক্ষা', text: 'সাপ্তাহিক ও মাসিক পরীক্ষায় নিয়মিত মূল্যায়ন।' },
  { icon: icRoutine, title: 'সাপ্তাহিক রুটিন', text: 'সপ্তাহজুড়ে সাজানো রুটিনে ধারাবাহিক পড়াশোনা।' },
];

// Hero division blocks, in DOM order for the 2x2 grid:
// row 1: আধুনিক মাদ্রাসা | নূরানী কোরআন — row 2: আদর্শ কোচিং | কম্পিউটার.
// Division names stay in Bengali in both languages (proper names).
const DIVISIONS = [
  { key: 'madrasa', name: 'আধুনিক মাদ্রাসা', sub: 'বিভাগ', img: '/divisions/madrasa.webp', cls: 'div-madrasa', icon: icMosque },
  { key: 'quran', name: 'নূরানী কোরআন', sub: 'শিক্ষা', img: '/divisions/quran.webp', cls: 'div-quran', icon: icCrescent },
  { key: 'coaching', name: 'আদর্শ কোচিং', sub: 'বিভাগ', img: '/divisions/coaching.webp', cls: 'div-coaching', icon: icTeacher },
  { key: 'computer', name: 'কম্পিউটার', sub: 'ট্রেনিং', img: '/divisions/computer.webp', cls: 'div-computer', icon: icMonitor },
];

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

export default function PublicHomePage() {
  const { t, lang, setLang } = useLang();
  const { user, logout } = useAuth();
  const [info, setInfo] = useState<PublicInfo | null>(null);
  const [notices, setNotices] = useState<PublicNotice[] | null>(null);
  const [routine, setRoutine] = useState<RoutineData | null>(null);
  // Loading flags: the sections must show "loading", NOT the "no data"
  // empty state, while the first fetch is still in flight. On a cold start
  // (Neon waking) the fetch can take many seconds, and the empty state
  // shown meanwhile made it look as if there were no teachers / no routine.
  const [infoLoading, setInfoLoading] = useState(true);
  const [routineLoading, setRoutineLoading] = useState(true);
  const [selClass, setSelClass] = useState<string>('Eight');
  const [highlightClass, setHighlightClass] = useState<string>('');
  const [openMenu, setOpenMenu] = useState<string | null>(null);
  const [searchOpen, setSearchOpen] = useState(false);
  const [classQuery, setClassQuery] = useState('');
  const fitRef = useRef<HTMLDivElement | null>(null);
  const sheetRef = useRef<HTMLDivElement | null>(null);
  const [fit, setFit] = useState({ scale: 1, height: 0 });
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
    withRetry(api.publicRoutine, setRoutine, setRoutineLoading);
    api.publicNotices().then((r) => {
      if (cancelled) return;
      if (r.ok) setNotices(r.data);
      else setNotices([]);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  // Fit-to-width: scale the routine sheet down on narrow screens (phones)
  // so the whole sheet is visible with nothing cut off — same behaviour as
  // the management routine page. Desktop is untouched (scale 1).
  useIsomorphicLayoutEffect(() => {
    const measure = () => {
      const wrap = fitRef.current;
      const sheet = sheetRef.current;
      if (!wrap || !sheet) return;
      const wrapW = wrap.clientWidth;
      const sheetW = sheet.scrollWidth;
      if (sheetW <= wrapW) {
        setFit((f) => (f.scale === 1 ? f : { scale: 1, height: 0 }));
        return;
      }
      const scale = Math.max(0.2, Math.min(1, (wrapW - 12) / sheetW));
      setFit({ scale, height: Math.ceil(sheet.offsetHeight * scale) + 12 });
    };
    measure();
    const ro = new ResizeObserver(measure);
    if (fitRef.current) ro.observe(fitRef.current);
    if (sheetRef.current) ro.observe(sheetRef.current);
    window.addEventListener('resize', measure);
    window.addEventListener('orientationchange', measure);
    return () => {
      ro.disconnect();
      window.removeEventListener('resize', measure);
      window.removeEventListener('orientationchange', measure);
    };
  }, [routine, selClass]);

  const classes = useMemo(() => {
    if (info?.classes?.length) return info.classes;
    return CLASS_ORDER.map((c) => ({ className: c, monthlyFee: FALLBACK_FEES[c] }));
  }, [info]);

  const feeFor = (c: string) => classes.find((x) => x.className === c)?.monthlyFee ?? FALLBACK_FEES[c] ?? 0;

  // Top-bar search: filter the class cards by class name (English or Bengali).
  const visibleClasses = useMemo(() => {
    const q = classQuery.trim().toLowerCase();
    if (!q) return CLASS_ORDER;
    return CLASS_ORDER.filter((c) => c.toLowerCase().includes(q) || classBn(c).includes(classQuery.trim()));
  }, [classQuery]);

  // Distinct subjects per class, from the published routine cells.
  const subjectCount = (c: string) => {
    if (!routine) return 0;
    const s = new Set(routine.savedCells.filter((x) => x.className === c && x.subject).map((x) => x.subject));
    return s.size;
  };

  const periods = useMemo(() => {
    if (!routine) return [1, 2, 3];
    const maxP = Math.max(
      0,
      ...routine.savedCells.filter((x) => x.className === selClass).map((x) => Number(x.period)),
      routine.periodTimes.length,
    );
    const n = Math.max(1, maxP);
    return Array.from({ length: n }, (_, i) => i + 1);
  }, [routine, selClass]);

  const timeFor = (p: number) =>
    routine?.periodTimes.find((x) => Number(x.period) === p) || { start: '', end: '' };

  const cellFor = (dayIndex: number, period: number) =>
    routine?.savedCells.find((x) => x.className === selClass && x.dayIndex === dayIndex && Number(x.period) === period);

  const datedRows = () => {
    if (!routine) return [] as { di: number; date: string }[];
    const rows: { di: number; date: string }[] = [];
    for (let i = 0; i < routine.rangeDays; i++) {
      const d = addDays(routine.rangeStart, i);
      rows.push({ di: dayIndexFromDate(d), date: d });
    }
    return rows;
  };

  const pickClassCard = (c: string) => {
    setSelClass(c);
    setHighlightClass(c);
    scrollToId('routine');
  };

  const instituteName = info?.instituteName || t('অনুসন্ধানী শিক্ষালয় পাবনা');
  const address = info?.address || t(ADDRESS_BN);
  const phone = info?.phone || PHONE_BN;
  const email = info?.email || EMAIL;
  const teachers = info?.teachers || [];
  const year = toBn(new Date().getFullYear());

  return (
    <div className="pub">
      <header className="pub-topbar">
        <a className="pub-brand" href="#top" onClick={(e) => { e.preventDefault(); window.scrollTo({ top: 0, behavior: 'smooth' }); }}>
          <img src="/qap-logo.png" alt="QAP logo" />
          <span>
            <b>{instituteName}</b>
            <small>Quest Academy Pabna</small>
          </span>
        </a>
        <div className="pub-top-actions">
          <button
            type="button"
            className="pub-icon-btn"
            onClick={() => setSearchOpen(!searchOpen)}
            aria-label={t('অনুসন্ধান')}
            aria-expanded={searchOpen}
          >
            {icSearch}
          </button>
          <a className="pub-icon-btn" href={PHONE_TEL} aria-label={t('ফোন')}>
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
            <Link className="pub-login-btn" href="/login">{t('লগইন')}</Link>
          )}
        </div>
        {searchOpen && (
          <div className="pub-search-row">
            <input
              type="search"
              autoFocus
              value={classQuery}
              onChange={(e) => setClassQuery(e.target.value)}
              placeholder={t('খুঁজুন')}
              aria-label={t('খুঁজুন')}
              onKeyDown={(e) => { if (e.key === 'Enter') scrollToId('classes'); }}
            />
            <button type="button" className="btn" onClick={() => scrollToId('classes')}>
              {t('খুঁজুন')}
            </button>
          </div>
        )}
        <nav className="pub-navrow">
          {openMenu && (
            <button type="button" className="pub-dd-backdrop" aria-hidden="true" tabIndex={-1} onClick={() => setOpenMenu(null)} />
          )}
          <div className="pub-dd">
            <button
              type="button"
              className="pub-dd-btn"
              onClick={() => setOpenMenu(openMenu === 'classes' ? null : 'classes')}
              aria-expanded={openMenu === 'classes'}
            >
              {t('ক্লাস ৫-১০')} {icChevron}
            </button>
            {openMenu === 'classes' && (
              <div className="pub-dd-menu">
                {CLASS_ORDER.map((c) => (
                  <button
                    key={c}
                    type="button"
                    onClick={() => { setSelClass(c); setHighlightClass(c); setOpenMenu(null); scrollToId('classes'); }}
                  >
                    {classLabel(c, lang, t)}
                  </button>
                ))}
              </div>
            )}
          </div>
          <div className="pub-dd">
            <button
              type="button"
              className="pub-dd-btn"
              onClick={() => setOpenMenu(openMenu === 'divisions' ? null : 'divisions')}
              aria-expanded={openMenu === 'divisions'}
            >
              {t('বিভাগ')} {icChevron}
            </button>
            {openMenu === 'divisions' && (
              <div className="pub-dd-menu">
                {DIVISIONS.map((d) => (
                  <button key={d.key} type="button" onClick={() => { setOpenMenu(null); scrollToId('divisions'); }}>
                    {d.name} {d.sub}
                  </button>
                ))}
              </div>
            )}
          </div>
          <div className="pub-dd">
            <button
              type="button"
              className="pub-dd-btn"
              onClick={() => setOpenMenu(openMenu === 'lang' ? null : 'lang')}
              aria-expanded={openMenu === 'lang'}
            >
              {t('ইংলিশ')} {icChevron}
            </button>
            {openMenu === 'lang' && (
              <div className="pub-dd-menu">
                <button type="button" onClick={() => { setLang('bn'); setOpenMenu(null); }}>বাংলা</button>
                <button type="button" onClick={() => { setLang('en'); setOpenMenu(null); }}>English</button>
              </div>
            )}
          </div>
          <div className="pub-dd">
            <button
              type="button"
              className="pub-dd-btn"
              onClick={() => setOpenMenu(openMenu === 'others' ? null : 'others')}
              aria-expanded={openMenu === 'others'}
            >
              {t('অন্যান্য')} {icChevron}
            </button>
            {openMenu === 'others' && (
              <div className="pub-dd-menu">
                <button type="button" onClick={() => { setOpenMenu(null); scrollToId('routine'); }}>{t('রুটিন')}</button>
                <button type="button" onClick={() => { setOpenMenu(null); scrollToId('notices'); }}>{t('নোটিশ')}</button>
                <button type="button" onClick={() => { setOpenMenu(null); scrollToId('contact'); }}>{t('যোগাযোগ')}</button>
              </div>
            )}
          </div>
        </nav>
      </header>

      <section className="pub-hero" id="top">
        <div className="pub-hero-stars" aria-hidden="true" />
        <div className="pub-hero-arc" aria-hidden="true" />
        <img className="pub-hero-logo" src="/qap-logo.png" alt="QAP logo" />
        <div className="pub-hero-badge">{t('ভর্তি চলছে')}</div>
        <h1>
          <span>{t('আনন্দে শিখি,')}</span>
          <br />
          <span className="h1-amber">{t('আত্মবিশ্বাসে এগিয়ে যাই')}</span>
        </h1>
        <p className="pub-hero-sub">
          {t('এক জায়গায় পঞ্চম থেকে দশম শ্রেণি, নূরানী কোরআন ও কম্পিউটার শিক্ষা!')}
        </p>
        <div className="div-grid" id="divisions">
          {DIVISIONS.map((d) => (
            <div key={d.key} className={`div-block ${d.cls}`}>
              <img className="div-photo" src={d.img} alt={d.name} loading="lazy" />
              <span className="div-ic" aria-hidden="true">{d.icon}</span>
              <div className="div-name">{d.name}</div>
              <div className="div-sub">{d.sub}</div>
            </div>
          ))}
        </div>
        <a className="pub-hero-cta-call" href={PHONE_TEL}>
          {t('ভর্তি হতে যোগাযোগ করুন')} - {phone}
        </a>
      </section>

      {/* Notice board — right after the four-division group (approved v4).
          Only a downloadable notice shows its "PDF ডাউনলোড" button; the
          per-notice toggle is controlled from the backend/admin. */}
      <section className="pub-section" id="notices">
        <h2>{t('নোটিশ বোর্ড')}</h2>
        {!notices || notices.length === 0 ? (
          <EmptyState kind="generic">{t('এখনো কোনো নোটিশ প্রকাশিত হয়নি।')}</EmptyState>
        ) : (
          <>
            <div className="notice-toolbar">
              <span>{t('সর্বমোট {n}টি নোটিশ', { n: toBn(notices.length) })}</span>
            </div>
            <div className="notice-list">
              {notices.map((n, i) => {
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
          </>
        )}
      </section>

      <section className="pub-section" id="classes">
        <h2>{t('শ্রেণিসমূহ')}</h2>
        <p className="pub-sub">{t('আদর্শ কোচিং বিভাগ')} — {t('শিবপুর, আটঘরিয়া, পাবনা')}</p>
        <div className="class-grid">
          {visibleClasses.length === 0 && (
            <p className="muted">{t('কোনো ক্লাস পাওয়া যায়নি।')}</p>
          )}
          {visibleClasses.map((c) => {
            const i = CLASS_ORDER.indexOf(c);
            const n = subjectCount(c);
            return (
              <button
                type="button"
                key={c}
                className={`class-card cc-${i}${highlightClass === c ? ' selected' : ''}`}
                onClick={() => pickClassCard(c)}
              >
                <span className="class-ic" aria-hidden="true">{icBook}</span>
                <span className="class-name">{classLabel(c, lang, t)}</span>
                <span className="class-en">{c}</span>
                <span className="class-fee">
                  {money(feeFor(c))} <small>/ {t('প্রতি মাসে')}</small>
                </span>
                {n > 0 && (
                  <span className="class-subjects">
                    {toBn(n)} {t('বিষয়')}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </section>

      <section className="pub-section pub-why">
        <h2>{t('কেন QAP')}</h2>
        <div className="feat-grid">
          {FEATURES.map((f) => (
            <div className="feat-card" key={f.title}>
              <span className="feat-ic" aria-hidden="true">{f.icon}</span>
              <h3>{t(f.title)}</h3>
              <p>{t(f.text)}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="pub-section" id="teachers">
        <h2>{t('আমাদের শিক্ষকবৃন্দ')}</h2>
        {infoLoading ? (
          <p className="muted">{t('লোড হচ্ছে…')}</p>
        ) : teachers.length === 0 ? (
          <EmptyState kind="teachers">{t('কোনো শিক্ষকের তথ্য পাওয়া যায়নি।')}</EmptyState>
        ) : (
          <div className="teacher-grid">
            {teachers.map((tc, i) => (
              <div className="teacher-card" key={tc.name + '-' + i}>
                <span className="teacher-ic" aria-hidden="true">{icTeacher}</span>
                <div>
                  <b>{tc.name}</b>
                  {(tc.designation || tc.department) && (
                    <div className="muted">
                      {[tc.designation, tc.department].filter(Boolean).join(' • ')}
                    </div>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      <section className="pub-section" id="routine">
        <h2>{t('ক্লাসের রুটিন')}</h2>
        <div className="pub-class-pills">
          {CLASS_ORDER.map((c) => (
            <button
              type="button"
              key={c}
              className={selClass === c ? 'btn small' : 'btn small secondary'}
              onClick={() => setSelClass(c)}
            >
              {classLabel(c, lang, t)}
            </button>
          ))}
        </div>
        {!routine && routineLoading ? (
          <p className="muted">{t('লোড হচ্ছে…')}</p>
        ) : !routine ? (
          <EmptyState kind="generic">{t('রুটিন এখনো প্রকাশিত হয়নি।')}</EmptyState>
        ) : (
          <div
            className={'routine-fit' + (fit.scale < 1 ? ' fitted' : '')}
            ref={fitRef}
            style={fit.scale < 1 ? { height: fit.height } : undefined}
          >
            <div
              className="routine-sheet"
              ref={sheetRef}
              style={fit.scale < 1 ? { transform: 'scale(' + fit.scale + ')', transformOrigin: 'top left' } : undefined}
            >
              <div className="wm">
                <img src="/qap-logo.png" alt="" />
              </div>
              <div className="routine-head">
                <div className="en">QUEST ACADEMY, PABNA (QAP)</div>
                <div style={{ fontWeight: 700 }}>{t('অনুসন্ধানী শিক্ষালয় পাবনা')}</div>
                <div>{t('আদর্শ কোচিং বিভাগ')}</div>
                <div>{t('শিবপুর, আটঘরিয়া, পাবনা')}</div>
              </div>
              <div className="routine-classline">
                {t('শ্রেণীঃ')} {selClass}
              </div>
              <table className="routine-table">
                <thead>
                  <tr>
                    <th rowSpan={3} className="corner-cell" style={{ width: 110 }}>
                      <span className="c-tr">{t('সময়')}</span>
                      <span className="c-bl">{t('বার')}</span>
                    </th>
                    <th colSpan={periods.length}>{t('সকাল')}</th>
                  </tr>
                  <tr>
                    {periods.map((p) => {
                      const tt = timeFor(p);
                      return (
                        <th key={p}>
                          {toBn(tt.start)}-{toBn(tt.end)}
                        </th>
                      );
                    })}
                  </tr>
                  <tr>
                    {periods.map((p) => (
                      <th key={p}>{t('{n}ম ঘণ্টা', { n: toBn(p) })}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {datedRows().map((r, idx) => {
                    const dayName = DAY_NAMES[r.di];
                    const isExam = dayName === 'সোমবার';
                    const isOff = dayName === 'রবিবার';
                    const dayCell = (
                      <td className="daycol">
                        {dayName}
                        <br />
                        <span style={{ fontWeight: 400, fontSize: 12 }}>{fmtDateBn(r.date)}</span>
                      </td>
                    );
                    if (isExam)
                      return (
                        <tr key={'ex-' + idx}>
                          {dayCell}
                          <td className="off" colSpan={periods.length}>
                            {t('পরীক্ষা')}
                          </td>
                        </tr>
                      );
                    if (isOff)
                      return (
                        <tr key={'off-' + idx}>
                          {dayCell}
                          <td className="off" colSpan={periods.length}>
                            {t('ছুটি')}
                          </td>
                        </tr>
                      );
                    return (
                      <tr key={'d-' + idx}>
                        {dayCell}
                        {periods.map((p) => {
                          const v = cellFor(r.di, p);
                          return (
                            <td key={p} className="cell pub-cell">
                              {v?.subject ? (
                                <>
                                  <div className="subj">{v.subject}</div>
                                  <div className="tchr">({v.teacher || '—'})</div>
                                </>
                              ) : (
                                <span className="muted">—</span>
                              )}
                            </td>
                          );
                        })}
                      </tr>
                    );
                  })}
                </tbody>
              </table>
              <p style={{ marginTop: 10 }}>{t('বিঃদ্রঃ রুটিন পরিবর্তনশীল; পরীক্ষার দিন ও ছুটির দিনে ক্লাস হবে না।')}</p>
            </div>
          </div>
        )}
      </section>

      <section className="pub-section" id="contact">
        <h2>{t('ভর্তির জন্য যোগাযোগ')}</h2>
        <div className="contact-grid">
          <a className="contact-card" href={PHONE_TEL}>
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
        <div className="pub-map">
          <iframe
            title={t('আমাদের অবস্থান')}
            src="https://www.google.com/maps?q=24.0569908,89.3527286&z=16&output=embed"
            loading="lazy"
            referrerPolicy="no-referrer-when-downgrade"
          />
          <a className="pub-map-directions" href="https://www.google.com/maps/dir/?api=1&destination=24.0569908,89.3527286" target="_blank" rel="noreferrer">
            {t('Google Maps-এ দিকনির্দেশনা')}
          </a>
        </div>
        <p className="pub-director">
          {t('পরিচালক')}: {t('মোঃ রাকিবুল ইসলাম')}
        </p>
      </section>

      <footer className="pub-footer">
        <div className="pub-footer-inner">
          <div className="pub-footer-brand">
            <img src="/qap-logo.png" alt="QAP logo" />
            <b>{instituteName}</b>
            <small>Quest Academy Pabna</small>
            <div className="pub-social">
              <a href="https://www.facebook.com/Questacademypabna" target="_blank" rel="noreferrer" aria-label="Facebook" title="Facebook" style={{ background: '#1877F2' }}>
                <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="#fff" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M18 2h-3a5 5 0 0 0-5 5v3H7v4h3v8h4v-8h3l1-4h-4V7a1 1 0 0 1 1-1h3z" /></svg>
              </a>
              <a href="#" aria-label="Twitter" title="Twitter" style={{ background: '#1DA1F2' }}>
                <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="#fff" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M23 3a10.9 10.9 0 0 1-3.14 1.53 4.48 4.48 0 0 0-7.86 3v1A10.66 10.66 0 0 1 3 4s-4 9 5 13a11.64 11.64 0 0 1-7 2c9 5 20 0 20-11.5a4.5 4.5 0 0 0-.08-.83A7.72 7.72 0 0 0 23 3z" /></svg>
              </a>
              <a href="#" aria-label="Instagram" title="Instagram" style={{ background: '#E1306C' }}>
                <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="#fff" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect x="2" y="2" width="20" height="20" rx="5" ry="5" /><path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z" /><line x1="17.5" y1="6.5" x2="17.51" y2="6.5" /></svg>
              </a>
              <a href="#" aria-label="YouTube" title="YouTube" style={{ background: '#FF0000' }}>
                <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="#fff" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M22.54 6.42a2.78 2.78 0 0 0-1.94-2C18.88 4 12 4 12 4s-6.88 0-8.6.46a2.78 2.78 0 0 0-1.94 2A29 29 0 0 0 1 11.75a29 29 0 0 0 .46 5.33A2.78 2.78 0 0 0 3.4 19c1.72.46 8.6.46 8.6.46s6.88 0 8.6-.46a2.78 2.78 0 0 0 1.94-2 29 29 0 0 0 .46-5.25 29 29 0 0 0-.46-5.33z" /><polygon points="9.75 15.02 15.5 11.75 9.75 8.48 9.75 15.02" fill="#fff" stroke="none" /></svg>
              </a>
              <a href="#" aria-label="TikTok" title="TikTok" style={{ background: '#000000', border: '1px solid rgba(255,255,255,.35)' }}>
                <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="#fff" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M9 18V5l12-2v13" /><circle cx="6" cy="18" r="3" /><circle cx="18" cy="16" r="3" /></svg>
              </a>
              <a href="https://wa.me/8801776997688" target="_blank" rel="noreferrer" aria-label="WhatsApp" title="WhatsApp" style={{ background: '#25D366' }}>
                <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="#fff" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z" /></svg>
              </a>
            </div>
          </div>
          <div className="pub-footer-cols">
            <div>
              <b>{t('শ্রেণিসমূহ')}</b>
              <a href="#classes">{t('পঞ্চম শ্রেণি')}</a>
              <a href="#classes">{t('ষষ্ঠ শ্রেণি')}</a>
              <a href="#classes">{t('সপ্তম শ্রেণি')}</a>
              <a href="#classes">{t('অষ্টম শ্রেণি')}</a>
              <a href="#classes">{t('নবম শ্রেণি')}</a>
              <a href="#classes">{t('দশম শ্রেণি')}</a>
            </div>
            <div>
              <b>{t('দ্রুত লিংক')}</b>
              <a href="#notices">{t('নোটিশ')}</a>
              <a href="#routine">{t('রুটিন')}</a>
              <a href="#contact">{t('যোগাযোগ')}</a>
              <Link href="/login">{t('লগইন')}</Link>
            </div>
          </div>
        </div>
        <div className="pub-footer-contact">
          {t('ফোন')}: {phone} • {t('ইমেইল')}: {email} • {address}
        </div>
        <div className="pub-copy">© {year} {instituteName} — {t('সব অধিকার সংরক্ষিত')}</div>
      </footer>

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

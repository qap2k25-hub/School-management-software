'use client';

import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { api, type ApiResult, type BannerSettings, type PublicBanner, type PublicInfo, type PublicNotice, type PublicTestimonial, type RoutineData } from '@/lib/api';
import { useAuth } from '@/components/AuthProvider';
import { useLang } from '@/lib/i18n';
import { addDays, classBn, CLASS_ORDER, dayIndexFromDate, DAY_NAMES, fmtDateBn, money, toBn } from '@/lib/utils';
import { EmptyState } from '@/components/graphics';
import { PublicFooter } from '@/components/PublicChrome';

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

// External-link bullet used for the "আমাদের বৈশিষ্ট্য" list (the icon the
// user picked: a square outline with an up-right arrow).
const icExternalLink = (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6" />
    <polyline points="15 3 21 3 21 9" />
    <line x1="10" y1="14" x2="21" y2="3" />
  </svg>
);

// WhatsApp brand glyph (filled) — the teacher mobile number links to wa.me.
const icWhatsApp = (
  <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
    <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413z" />
  </svg>
);

// Bengali digits → ASCII, then a wa.me link for a Bangladeshi mobile
// (০১৩০০-৯৪৯২৫১ → https://wa.me/8801300949251).
const BN_DIGITS: Record<string, string> = { '০': '0', '১': '1', '২': '2', '৩': '3', '৪': '4', '৫': '5', '৬': '6', '৭': '7', '৮': '8', '৯': '9' };
const waLink = (mobile: string) => {
  const d = mobile.replace(/[০-৯]/g, (c) => BN_DIGITS[c] || c).replace(/\D/g, '');
  if (!d) return '';
  const intl = d.startsWith('880') ? d : d.startsWith('0') ? '880' + d.slice(1) : '880' + d;
  return 'https://wa.me/' + intl;
};

// Banner phone → tel: link (০১৭৭৬-৯৯৭৬৮৮ → tel:+8801776997688). A leading
// '+' is kept as-is; a leading 01 becomes +880.
const telLink = (phone: string) => {
  const hasPlus = phone.trim().startsWith('+');
  const d = phone.replace(/[০-৯]/g, (c) => BN_DIGITS[c] || c).replace(/\D/g, '');
  if (!d) return '';
  if (hasPlus) return 'tel:+' + d;
  if (d.startsWith('880')) return 'tel:+' + d;
  if (d.startsWith('0')) return 'tel:+880' + d.slice(1);
  return 'tel:+880' + d;
};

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

// "আমাদের বৈশিষ্ট্য" — heading + icon-bulleted list (no cards, no icons
// per feature). Items in the user's order; title is bold, text follows.
const FEATURES: { title?: string; text: string }[] = [
  { title: 'অভিজ্ঞ শিক্ষক', text: 'প্রতিটি বিষয়ে অভিজ্ঞ ও যত্নশীল শিক্ষক।' },
  { title: 'ছোট ব্যাচে পড়ানো', text: 'ছোট ব্যাচে প্রত্যেক ছাত্রের প্রতি আলাদা নজর।' },
  { title: 'সাপ্তাহিক রুটিন', text: 'সপ্তাহজুড়ে সাজানো রুটিনে ধারাবাহিক পড়াশোনা।' },
  { title: 'সাপ্তাহিক ও মাসিক পরীক্ষার ব্যবস্থা', text: 'নিয়মিত মূল্যায়ন।' },
  { text: 'পাঠ্য বইয়ের প্রতিটি অধ্যায়ের উপর স্পেশাল শীট প্রদান।' },
  { text: 'সাপ্তাহিক ও মাসিক পরীক্ষায় ৮০% এর বেশি নম্বর পাওয়া শিক্ষার্থীদের পুরস্কৃত করা।' },
  { text: 'শিক্ষার্থীদের প্রতিটি পরীক্ষায় ন্যূনতম ৫০% নম্বর পাওয়া বাধ্যতামূলক। অন্যথায় নিয়ম অনুযায়ী শাস্তিমূলক ব্যবস্থা গ্রহণ করা হবে।' },
  { text: 'অভিভাবকের মতামত গ্রহণ।' },
  { text: 'শান্ত ও নিরিবিলি পরিবেশে পাঠদান।' },
  { text: 'শিক্ষার্থীদের দুর্বল বিষয়গুলোতে গুরুত্ব প্রদান।' },
  { text: 'শিক্ষার্থীদের কাঙ্ক্ষিত ফলাফল না হওয়ার কারণ অনুসন্ধান পূর্বক যথাযথ ব্যবস্থা নেওয়া।' },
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

// Testimonials (10 Minute School style, bottom of the homepage). The three
// demo rows below are the initial state AND the fallback: the section shows
// them immediately (they are SSR'd into the HTML), and the public API
// replaces them with the admin-managed rows when it returns data. The admin
// edits/replaces them later from the testimonials panel (/testimonials).
const DEMO_TESTIMONIALS: PublicTestimonial[] = [
  {
    id: -1,
    name: 'তুসার',
    classLabel: 'নবম শ্রেণি',
    comment:
      'QAP-এ ভর্তি হওয়ার পর পড়াশোনায় অনেক আত্মবিশ্বাস বেড়েছে। শিক্ষকরা প্রতিটা বিষয় খুব যত্ন নিয়ে পড়ান, আর নিয়মিত মডেল টেস্টের কারণে পরীক্ষার ভয়টাই চলে গেছে। এখন কঠিন বিষয়গুলোও সহজ মনে হয়।',
    avatarKind: 'male',
    gradient: 'maroon',
  },
  {
    id: -2,
    name: 'ফাতিমা',
    classLabel: 'অষ্টম শ্রেণি',
    comment:
      'নূরানী কোরআন ক্লাসে আমি খুব উপকৃত হয়েছি। ধাপে ধাপে সহজভাবে শেখানো হয়েছে, তাজবিদ এখন অনেক সহজ লাগছে।',
    avatarKind: 'female',
    gradient: 'olive',
  },
  {
    id: -3,
    name: 'রাফি',
    classLabel: 'দশম শ্রেণি',
    comment:
      'আদর্শ কোচিং বিভাগের মডেল টেস্টগুলো একদম পরীক্ষার মতো। নিয়মিত মডেল টেস্টের মাধ্যমে নিজেকে যাচাই করতে পারছি, এখন আত্মবিশ্বাস অনেক বেড়েছে। শিক্ষকরা দুর্বল বিষয়ে আলাদা গুরুত্ব দেন।',
    avatarKind: 'male',
    gradient: 'navy',
  },
];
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

export default function PublicHomePage() {
  const { t, lang, setLang } = useLang();
  const { user, logout } = useAuth();
  const [info, setInfo] = useState<PublicInfo | null>(null);
  const [notices, setNotices] = useState<PublicNotice[] | null>(null);
  const [showAllNotices, setShowAllNotices] = useState(false);
  // Testimonials start as the demo rows (SSR'd into the HTML) and are
  // replaced by the admin-managed rows when the public API returns data.
  const [testimonials, setTestimonials] = useState<PublicTestimonial[]>(DEMO_TESTIMONIALS);
  const [expandedTesti, setExpandedTesti] = useState<Record<number, boolean>>({});
  const testiTrackRef = useRef<HTMLDivElement | null>(null);
  const testiDragRef = useRef({ dragging: false, moved: false, startX: 0, startScroll: 0 });
  const testiInitRef = useRef(false);
  const [routine, setRoutine] = useState<RoutineData | null>(null);
  // Loading flags: the sections must show "loading", NOT the "no data"
  // empty state, while the first fetch is still in flight. On a cold start
  // (Neon waking) the fetch can take many seconds, and the empty state
  // shown meanwhile made it look as if there were no teachers / no routine.
  const [infoLoading, setInfoLoading] = useState(true);
  const [routineLoading, setRoutineLoading] = useState(true);
  const [selClass, setSelClass] = useState<string>('Eight');
  const [openTeacher, setOpenTeacher] = useState<number | null>(null);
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
  // Admission banner (red strip below the header): the X hides it for
  // this visit; it comes back on the next page load.
  const [bannerOpen, setBannerOpen] = useState(true);
  // Uploaded banner from the admin panel (null = none active → the built-in
  // HTML admission banner below is shown instead).
  const [activeBanner, setActiveBanner] = useState<PublicBanner | null>(null);
  // HTML admission banner text settings from the admin panel (null = not
  // loaded yet, or the fetch failed → the hardcoded defaults below are used
  // so the banner still shows exactly as before).
  const [bannerSettings, setBannerSettings] = useState<BannerSettings | null>(null);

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
    api.publicTestimonials().then((r) => {
      if (cancelled) return;
      if (r.ok && r.data.length) setTestimonials(r.data);
    });
    api.publicActiveBanner().then((r) => {
      if (cancelled) return;
      if (r.ok && r.data) setActiveBanner(r.data);
    });
    api.publicBannerSettings().then((r) => {
      if (cancelled) return;
      if (r.ok && r.data) setBannerSettings(r.data);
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
  }, [info, notices, testimonials, infoLoading, showAllNotices, classQuery]);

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

  const instituteName = info?.instituteName || t('অনুসন্ধানী শিক্ষালয় পাবনা');
  const address = info?.address || t(ADDRESS_BN);
  const phone = info?.phone || PHONE_BN;
  const email = info?.email || EMAIL;
  const teachers = info?.teachers || [];

  // HTML admission banner text — from the admin's banner settings when
  // loaded, otherwise the hardcoded defaults (the banner looks exactly as
  // before). The text goes through t() so the English translations of the
  // default strings still work; admin-entered text shows as-is.
  const bs = bannerSettings;
  const bLine1 = bs?.line1 ?? 'আদর্শ কোচিং বিভাগে';
  const bBadge = bs?.badge ?? 'ভর্তি চলছে!';
  const bLine3 = bs?.line3 ?? 'পঞ্চম শ্রেণী থেকে দশম শ্রেণী পর্যন্ত';
  const bGreenLabel = bs?.greenLabel ?? 'ভর্তি হতে';
  const bGreenText = bs?.greenText ?? 'ভর্তি হতে যোগাযোগ করুন';
  const bRedLabel = bs?.redLabel ?? 'কল করুন';
  const bPhone = bs?.phone ? bs.phone : PHONE_BN;
  const bPhoneTel = (bs?.phone ? telLink(bs.phone) : '') || PHONE_TEL;
  const bShowPhoto = bs?.showPhoto ?? true;
  const bIsActive = bs?.isActive ?? true;

  return (
    <div className="pub">
      {/* Preload the hero background photo so the browser fetches it immediately
          instead of only after the CSS is parsed — it is the page's LCP image. */}
      <link rel="preload" as="image" href="/qap-hero-bg.webp" />
      <header className="pub-topbar">
        <a className="pub-brand" href="#top" onClick={(e) => { e.preventDefault(); window.scrollTo({ top: 0, behavior: 'smooth' }); }}>
          <img src="/qap-logo.webp" alt="QAP logo" />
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
          <div className="pub-dd">
            <button
              type="button"
              className="pub-dd-btn"
              onClick={() => setOpenMenu(openMenu === 'classes' ? null : 'classes')}
              aria-expanded={openMenu === 'classes'}
            >
              {t('ক্লাস ৫-১০')} {icChevron}
            </button>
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
          </div>
        </nav>
        {/* Open nav menu as a full-width bar below the nav row (a flex item
            inside the sticky header, NOT inside the scrolling .pub-navrow).
            The old absolutely-positioned .pub-dd-menu was clipped invisible
            because .pub-navrow's overflow-x: auto makes overflow-y compute
            to auto. The bar is positioned (z-index 50) so it stays above
            the fixed backdrop (z-index 45) and its items stay tappable. */}
        {openMenu && (
          <>
            <button type="button" className="pub-dd-backdrop" aria-hidden="true" tabIndex={-1} onClick={() => setOpenMenu(null)} />
            <div className="pub-dd-bar">
              {openMenu === 'classes' && CLASS_ORDER.map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => { setSelClass(c); setHighlightClass(c); setOpenMenu(null); scrollToId('classes'); }}
                >
                  {classLabel(c, lang, t)}
                </button>
              ))}
              {openMenu === 'divisions' && DIVISIONS.map((d) => (
                <Link key={d.key} href={`/division/${d.key}`} onClick={() => setOpenMenu(null)}>
                  {d.name} {d.sub}
                </Link>
              ))}
              {openMenu === 'lang' && (
                <>
                  <button type="button" onClick={() => { setLang('bn'); setOpenMenu(null); }}>বাংলা</button>
                  <button type="button" onClick={() => { setLang('en'); setOpenMenu(null); }}>English</button>
                </>
              )}
              {openMenu === 'others' && (
                <>
                  <button type="button" onClick={() => { setOpenMenu(null); scrollToId('routine'); }}>{t('রুটিন')}</button>
                  <button type="button" onClick={() => { setOpenMenu(null); scrollToId('notices'); }}>{t('নোটিশ')}</button>
                  <button type="button" onClick={() => { setOpenMenu(null); scrollToId('contact'); }}>{t('যোগাযোগ')}</button>
                </>
              )}
            </div>
          </>
        )}
      </header>

      {/* Admission banner — thin red strip directly below the header, above
          the hero (10 Minute School style, confirmed design v16): real QAP
          logo (perfectly circular, never squished), three-line text block
          vertically centred in the strip, the QAP children photo in the
          middle, two buttons with a small label above each. Real HTML text
          and real buttons — nothing baked into an image, so nothing looks
          squished/flat the way the AI mockups did. The X hides it for this
          visit. When the admin has uploaded an active banner image from the
          banners panel (/banners), that image is shown here instead. */}
      {bannerOpen && (
        activeBanner ? (
          <div className="ad-banner ad-banner-img" role="region" aria-label={activeBanner.title || t('ব্যানার')}>
            <button type="button" className="ad-close" aria-label={t('বন্ধ করুন')} onClick={() => setBannerOpen(false)}>✕</button>
            {activeBanner.linkUrl ? (
              <a href={activeBanner.linkUrl} target="_blank" rel="noreferrer">
                <img className="ad-uploaded-img" src={activeBanner.imageUrl} alt={activeBanner.title || t('ব্যানার')} />
              </a>
            ) : (
              <img className="ad-uploaded-img" src={activeBanner.imageUrl} alt={activeBanner.title || t('ব্যানার')} />
            )}
          </div>
        ) : bIsActive ? (
          <div className="ad-banner" role="region" aria-label={t('নতুন ব্যাচে ভর্তি চলছে!')}>
            <button type="button" className="ad-close" aria-label={t('বন্ধ করুন')} onClick={() => setBannerOpen(false)}>✕</button>
            <div className="ad-left">
              <img className="ad-logo" src="/qap-logo.webp" alt="QAP logo" />
              <div className="ad-text">
                <span className="ad-line1">{t(bLine1)}</span>
                <span className="ad-badge">{t(bBadge)}</span>
                <span className="ad-line3">{t(bLine3)}</span>
              </div>
            </div>
            {bShowPhoto && (
              <div className="ad-photo-wrap">
                <img
                  className="ad-photo"
                  src="/qap-banner-children.webp"
                  alt={t('QAP-এর শিক্ষার্থীরা')}
                  onError={(e) => { (e.currentTarget.parentElement as HTMLElement | null)?.remove(); }}
                />
              </div>
            )}
            <div className="ad-actions">
              <div className="ad-act">
                <span className="ad-act-label">{t(bGreenLabel)}</span>
                <a className="ad-btn ad-btn-green" href={bPhoneTel}>
                  <span className="ad-btn-ic" aria-hidden="true">{icPhone}</span>
                  <span className="ad-btn-full">{t(bGreenText)}</span>
                  <span className="ad-btn-short">{t('যোগাযোগ করুন')}</span>
                </a>
              </div>
              <div className="ad-act">
                <span className="ad-act-label">{t(bRedLabel)}</span>
                <a className="ad-btn ad-btn-red" href={bPhoneTel}>
                  <span className="ad-btn-ic" aria-hidden="true">{icPhone}</span>
                  <span className="ad-btn-full">{t(bRedLabel)} {bPhone}</span>
                  <span className="ad-btn-short">{bPhone}</span>
                </a>
              </div>
            </div>
          </div>
        ) : null
      )}

      <section className="pub-hero reveal" id="top">
        <div className="pub-hero-stars" aria-hidden="true" />
        <div className="pub-hero-arc" aria-hidden="true" />
        <img className="pub-hero-logo" src="/qap-logo.webp" alt="QAP logo" />
        <h1 className="pub-hero-slogan">
          <span className="slogan-line">{t('সুপ্ত প্রতিভা বিকাশের সোপান – অনুসন্ধান')}</span>
        </h1>
        <p className="pub-hero-sub">
          {t('এক জায়গায় পঞ্চম থেকে দশম শ্রেণি, নূরানী কোরআন ও কম্পিউটার শিক্ষা!')}
        </p>
        <div className="div-grid" id="divisions">
          {DIVISIONS.map((d) => (
            <Link key={d.key} href={`/division/${d.key}`} className={`div-block ${d.cls}`}>
              <img className="div-photo" src={d.img} alt={d.name} loading="lazy" />
              <span className="div-ic" aria-hidden="true">{d.icon}</span>
              <div className="div-name">{d.name}</div>
              <div className="div-sub">{d.sub}</div>
            </Link>
          ))}
        </div>
        <a className="pub-hero-cta-call" href={PHONE_TEL}>
          {t('ভর্তি হতে যোগাযোগ করুন')} - {phone}
        </a>
      </section>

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

      <section className="pub-section reveal" id="classes">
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
                className={`class-card cc-${i} reveal${highlightClass === c ? ' selected' : ''}`}
                style={{ transitionDelay: `${i * 60}ms` }}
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

      <section className="pub-section pub-why reveal">
        <h2>{t('আমাদের বৈশিষ্ট্য')}</h2>
        <div className="feat-list">
          {FEATURES.map((f, i) => (
            <div className="feat-item reveal" key={i} style={{ transitionDelay: `${Math.min(i, 8) * 40}ms` }}>
              <span className="feat-link-ic" aria-hidden="true">{icExternalLink}</span>
              <p>
                {f.title ? <b>{t(f.title)}</b> : null}
                {f.title ? ' — ' : null}
                {t(f.text)}
              </p>
            </div>
          ))}
        </div>
      </section>

      <section className="pub-section reveal" id="teachers">
        <h2>{t('আমাদের শিক্ষকবৃন্দ')}</h2>
        {infoLoading ? (
          <p className="muted">{t('লোড হচ্ছে…')}</p>
        ) : teachers.length === 0 ? (
          <EmptyState kind="teachers">{t('কোনো শিক্ষকের তথ্য পাওয়া যায়নি।')}</EmptyState>
        ) : (
          <div className="teacher-grid">
            {teachers.map((tc, i) => {
              const hasDetails = !!(tc.qualifications || tc.mobile);
              const open = openTeacher === i;
              const wa = tc.mobile ? waLink(tc.mobile) : '';
              return (
                <div className="teacher-card reveal" key={tc.name + '-' + i} style={{ transitionDelay: `${i * 70}ms` }}>
                  {hasDetails ? (
                    <button
                      type="button"
                      className="teacher-head"
                      onClick={() => setOpenTeacher(open ? null : i)}
                      aria-expanded={open}
                    >
                      {tc.photo ? (
                        <img className="teacher-photo" src={tc.photo} alt="" loading="lazy" />
                      ) : (
                        <span className="teacher-ic" aria-hidden="true">{icTeacher}</span>
                      )}
                      <b>{tc.name}</b>
                      <span className={'teacher-chev' + (open ? ' open' : '')} aria-hidden="true">{icChevron}</span>
                    </button>
                  ) : (
                    <div className="teacher-head static">
                      {tc.photo ? (
                        <img className="teacher-photo" src={tc.photo} alt="" loading="lazy" />
                      ) : (
                        <span className="teacher-ic" aria-hidden="true">{icTeacher}</span>
                      )}
                      <b>{tc.name}</b>
                    </div>
                  )}
                  {open && hasDetails && (
                    <div className="teacher-details">
                      {tc.qualifications && (
                        <div className="teacher-detail">
                          <span className="td-ic" aria-hidden="true">{icTeacher}</span>
                          <div>
                            <small>{t('শিক্ষাগত যোগ্যতা')}</small>
                            <p>{tc.qualifications}</p>
                          </div>
                        </div>
                      )}
                      {tc.mobile && (
                        wa ? (
                          <a className="teacher-detail td-link" href={wa} target="_blank" rel="noreferrer">
                            <span className="td-ic wa" aria-hidden="true">{icWhatsApp}</span>
                            <div>
                              <small>{t('মোবাইল')}</small>
                              <p>{tc.mobile}</p>
                            </div>
                          </a>
                        ) : (
                          <div className="teacher-detail">
                            <span className="td-ic wa" aria-hidden="true">{icWhatsApp}</span>
                            <div>
                              <small>{t('মোবাইল')}</small>
                              <p>{tc.mobile}</p>
                            </div>
                          </div>
                        )
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </section>

      <section className="pub-section reveal" id="routine">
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
                <img src="/qap-logo.webp" alt="" />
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

      <section className="pub-section reveal" id="contact">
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

      {/* Testimonials — very bottom of the homepage, just above the footer
          (10 Minute School style: black section, orange stars, gradient
          heading, full-bleed drag/swipe carousel, dark-gradient cards). */}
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

      <div className="reveal">
        <PublicFooter instituteName={instituteName} phone={phone} email={email} address={address} />
      </div>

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

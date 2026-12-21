'use client';

// Designed division / class banner cards (approved mockups
// division-banner-madrasah-v7, division-banner-nazera-hifz-v3 and
// class-cards-all-v3, 2026-12-21). One shared component renders the
// card exactly as designed — badge, two-line title, subject mini-cards,
// gold ribbon, book stack, faint Arabic calligraphy in the empty areas
// and the person's circular photo + name card on the right — fully
// responsive (desktop grid, phone absolute photo column).
//
// People always come from the database: the principal's name/title are
// the admin Settings fields (publicInfo.principalName/principalTitle),
// the photo is that person's teacher record (else the first director,
// else the principal card image); a class card shows the class teacher
// from the teacher records, falling back to the principal. The only
// code fallback is the approved mockup's own name/title, used solely
// when the DB fields are empty AND the division name itself matched the
// designed banner (see divisionBannerDesign) — other institutions keep
// their DB banner image and never see it.
import type { CSSProperties } from 'react';
import type { PublicDirector, PublicInfo } from '@/lib/api';

export interface BannerPerson {
  name: string;
  role: string;
  photo: string;
}

export interface BannerDesign {
  // CSS modifier: 'academic' | 'nazera' | '' (class cards use vars).
  variant: string;
  // Class-card colour set + pattern/shape classes ('' for divisions).
  c1: string;
  c2: string;
  acc: string;
  light: string;
  shape: string;
  pattern: string;
  badge: string;
  titleTop: string;
  titleBottom: string;
  sub: string;
  subjects: string[];
  // Subject mini-cards from this index on get the gold top bar
  // (academic subjects on the division banner, extras on class cards).
  goldFrom: number;
  ribbon: string;
  books: string[];
  // Faint calligraphy words (5 on class cards, 6 on division banners).
  calli: string[];
}

const CALLI = ['ٱقْرَأْ', 'الحديث', 'العلمُ نورٌ', 'القرآن', 'العلم', 'السنة'];
const BN_DIGITS = ['১', '২', '৩', '৪', '৫', '৬', '৭', '৮', '৯'];

// Subject mini-card icons (line SVGs from the mockups), cycled.
const ICON_PATHS = [
  'M12 3l2 4h-4zM5 21v-8a7 7 0 0 1 14 0v8M3 21h18',
  'M4 19V6a2 2 0 0 1 2-2h13v13H6a2 2 0 0 0-2 2zM4 19a2 2 0 0 0 2 2h13',
  'M17 3l4 4L9 19l-5 1 1-5zM14.5 5.5l4 4',
  'M4 5a2 2 0 0 1 2-2h14v16H6a2 2 0 0 0-2 2zM4 19a2 2 0 0 1 2-2h14',
  'M5 20L12 4l7 16M8.2 14h7.6',
  'M12 4v7M8.5 7.5h7M6 15l5 5M11 15l-5 5M16.5 14.5h.01M16.5 19.5h.01',
  'M12 6c-2-1.5-4.5-2-8-2v14c3.5 0 6 .5 8 2 2-1.5 4.5-2 8-2V4c-3.5 0-6 .5-8 2zM12 6v14',
  'M20 13A8.5 8.5 0 1 1 11 4a7 7 0 0 0 9 9z',
  'M12 4v16M6 8h12M6 16h12',
];
const ICON_COLOURS = ['#b8860b', '#14284b', '#b22222', '#0e7490', '#1d4ed8', '#c2410c', '#6d28d9', '#0f766e', '#be123c'];

export function DesignedBanner({
  design,
  person,
  subjects,
  books,
}: {
  design: BannerDesign;
  person: BannerPerson | null;
  // DB subjects/books when the admin has entered them; the design's
  // curated list is only the fallback.
  subjects?: string[];
  books?: string[];
}) {
  const subs = (subjects && subjects.length ? subjects : design.subjects).slice(0, 9);
  const bookRows = books && books.length ? books.slice(0, 4) : design.books;
  const style = {
    '--c1': design.c1,
    '--c2': design.c2,
    '--acc': design.acc,
    '--light': design.light,
    '--cols': Math.min(subs.length, 9),
  } as CSSProperties;
  return (
    <section
      className={`dbn ${design.variant ? `dbn-${design.variant}` : ''} ${design.shape} ${design.pattern}`.trim()}
      style={style}
      aria-label={`${design.titleTop} ${design.titleBottom}`}
    >
      <span className="dbn-spark" style={{ top: 26, right: '44%', fontSize: 18 }} aria-hidden="true">✦</span>
      <span className="dbn-spark" style={{ top: 78, right: 10, fontSize: 13 }} aria-hidden="true">✦</span>
      {design.calli.map((w, i) => (
        <span key={i} className={`dbn-calli dbn-c${i + 1}${i % 2 === 1 ? ' dbn-cw' : ''}`} aria-hidden="true">
          {w}
        </span>
      ))}
      <div className="dbn-left">
        <span className="dbn-badge">{design.badge}</span>
        <h1 className={`dbn-title${design.titleTop.length > 12 ? ' dbn-title-long' : ''}`}>
          {design.titleTop}
          <span className="dbn-title-light">{design.titleBottom}</span>
        </h1>
        <p className="dbn-sub">{design.sub}</p>
        <div className={`dbn-subjects${subs.length > 6 ? ' dbn-subjects-9' : ''}`}>
          {subs.map((s, i) => (
            <div key={`${s}-${i}`} className={`dbn-subject${i >= design.goldFrom ? ' dbn-acad' : ''}${i >= 6 ? ' dbn-extra' : ''}`}>
              <div className="dbn-subject-top">{BN_DIGITS[i] || i + 1}</div>
              <div className="dbn-subject-ic" aria-hidden="true">
                <svg viewBox="0 0 24 24" fill="none" stroke={!design.variant && design.acc ? design.acc : ICON_COLOURS[i % ICON_COLOURS.length]} strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                  <path d={ICON_PATHS[i % ICON_PATHS.length]} />
                </svg>
              </div>
              <div className={`dbn-subject-nm${s.length > 8 ? ' dbn-long' : ''}`}>{s}</div>
            </div>
          ))}
        </div>
        <div className="dbn-ribbon">{design.ribbon}</div>
        <div className="dbn-stack" aria-hidden="true">
          {bookRows.map((b, i) => (
            <div key={i} className={`dbn-book dbn-b${i + 1}`}>{b}</div>
          ))}
        </div>
      </div>
      {person && person.name ? (
        <div className="dbn-right">
          <div className="dbn-circle-wrap">
            <div className="dbn-circle">
              {person.photo ? (
                <img src={person.photo} alt={person.name} />
              ) : (
                <span className="dbn-avatar" aria-hidden="true">{person.name.trim().charAt(0)}</span>
              )}
            </div>
          </div>
          <div className="dbn-namecard">
            <div className="dbn-n1">{person.name}</div>
            {person.role ? <div className="dbn-n2">{person.role}</div> : null}
          </div>
        </div>
      ) : null}
    </section>
  );
}

// ---- Division banners -------------------------------------------------
// Designed only when BOTH the structural key and the DB division name
// match the approved design: key 'madrasa' named একাডেমিক/কিতাব… gets
// the green v7 banner, key 'quran' named নাজেরা/হিফজ… gets the purple
// v3 banner (no green). Every other division/institution (QAP's
// আধুনিক মাদ্রাসা / নূরানী কোরআন, coaching, computer, a school core
// division…) returns null and the page keeps its DB banner image.
export function divisionBannerDesign(key: string, divName: string): BannerDesign | null {
  const name = (divName || '').trim();
  const top = name.replace(/\s*বিভাগ\s*$/, '').trim();
  if (key === 'madrasa' && /একাডেমিক|কিতাব/.test(name)) {
    return {
      variant: 'academic', c1: '', c2: '', acc: '#1cab55', light: '#3ad483', shape: '', pattern: '',
      badge: 'প্লে থেকে দাওরায়ে হাদিস',
      titleTop: top || 'একাডেমিক/কিতাব', titleBottom: 'বিভাগ',
      sub: 'প্লে থেকে উচ্চ মাধ্যমিক এবং দাওরায়ে হাদিস পর্যন্ত',
      subjects: ['কোরআন', 'হাদিস', 'আরবি', 'বাংলা', 'ইংরেজি', 'গণিত'],
      goldFrom: 3,
      ribbon: 'একাডেমিক ও কিতাবি শিক্ষা একসাথে',
      books: ['কোরআন ও হাদিস', 'আরবি ও ফিকহ', 'বাংলা ও ইংরেজি', 'গণিত ও বিজ্ঞান'],
      calli: CALLI,
    };
  }
  if (key === 'quran' && /নাজেরা|হিফজ/.test(name)) {
    return {
      variant: 'nazera', c1: '', c2: '', acc: '#6d28d9', light: '#e9d5ff', shape: '', pattern: '',
      badge: 'কায়দা থেকে হিফজ সম্পন্ন',
      titleTop: top || 'নাজেরা ও হিফজ', titleBottom: 'বিভাগ',
      sub: 'সহিহ তিলাওয়াত ও পবিত্র কোরআন মুখস্থকরণ',
      subjects: ['কায়দা', 'আমপারা', 'নাজেরা', 'হিফজ', 'তাজবিদ', 'দোয়া'],
      goldFrom: 99,
      ribbon: 'নাজেরা ও হিফজ শিক্ষা একসাথে',
      books: ['সহিহ তিলাওয়াত', 'তাজবিদের নিয়ম', 'হিফজ ও পুনরাবৃত্তি', 'মাসনুন দোয়া ও আদব'],
      calli: CALLI,
    };
  }
  return null;
}

// ---- Class cards ------------------------------------------------------
// 14 classes Play–Dawra (class-cards-all-v3): every class its own
// colour set AND pattern/shape. Subjects are the curated highlighted
// list (mobile shows the first 6, desktop all 9); the page passes DB
// subjects instead when the admin has entered them. No monthly fee on
// the card. An unknown class key falls back to a rotating design with
// the DB class name as its title, so a class added later still gets a
// designed card.
interface ClassDesignRow {
  keys: string[];
  nameMatch: RegExp;
  c1: string; c2: string; acc: string; light: string;
  titleTop: string; titleBottom: string; sub: string;
  subjects: string[]; books: string[];
}
const CLASS_DESIGNS: ClassDesignRow[] = [
  { keys: ['play'], nameMatch: /প্লে/, c1: '#173a6b', c2: '#081c3a', acc: '#2563eb', light: '#7dd3fc', titleTop: 'প্লে', titleBottom: 'শ্রেণি', sub: 'খেলার ছলে শেখার শুরু', subjects: ['বাংলা', 'ইংরেজি', 'গণিত', 'আরবি', 'কোরআন', 'ছবি আঁকা', 'দোয়া', 'ছড়া', 'খেলাধুলা'], books: ['বাংলা ও ইংরেজি', 'গণিত ও আরবি', 'কোরআন ও ছবি আঁকা', 'আদব ও আখলাক'] },
  { keys: ['nursery'], nameMatch: /নার্সারি/, c1: '#5b21b6', c2: '#2e1065', acc: '#7c3aed', light: '#c4b5fd', titleTop: 'নার্সারি', titleBottom: 'শ্রেণি', sub: 'অক্ষর ও সংখ্যার ভিত্তি', subjects: ['বাংলা', 'ইংরেজি', 'গণিত', 'আরবি', 'কায়দা', 'দোয়া', 'ছবি আঁকা', 'পরিবেশ', 'হাতের লেখা'], books: ['বাংলা ও ইংরেজি', 'গণিত ও আরবি', 'কায়দা ও দোয়া', 'আদব ও আখলাক'] },
  { keys: ['one'], nameMatch: /প্রথম/, c1: '#9d174d', c2: '#500724', acc: '#db2777', light: '#f9a8d4', titleTop: 'প্রথম', titleBottom: 'শ্রেণি', sub: 'পড়া-লেখার শক্ত ভিত্তি', subjects: ['বাংলা', 'ইংরেজি', 'গণিত', 'আরবি', 'কোরআন', 'পরিবেশ', 'দোয়া', 'ছবি আঁকা', 'হাতের লেখা'], books: ['বাংলা ও ইংরেজি', 'গণিত ও আরবি', 'কোরআন ও পরিবেশ', 'আদব ও আখলাক'] },
  { keys: ['two'], nameMatch: /দ্বিতীয়/, c1: '#b45309', c2: '#451a03', acc: '#d97706', light: '#fcd34d', titleTop: 'দ্বিতীয়', titleBottom: 'শ্রেণি', sub: 'সহিহ তিলাওয়াতের অনুশীলন', subjects: ['বাংলা', 'ইংরেজি', 'গণিত', 'আরবি', 'কোরআন', 'পরিবেশ', 'আকাইদ', 'দোয়া', 'ছবি আঁকা'], books: ['বাংলা ও ইংরেজি', 'গণিত ও আরবি', 'কোরআন ও পরিবেশ', 'আদব ও আখলাক'] },
  { keys: ['three'], nameMatch: /তৃতীয়/, c1: '#0f766e', c2: '#042f2e', acc: '#0d9488', light: '#5eead4', titleTop: 'তৃতীয়', titleBottom: 'শ্রেণি', sub: 'জ্ঞান ও আমলের সমন্বয়', subjects: ['বাংলা', 'ইংরেজি', 'গণিত', 'বিজ্ঞান', 'আরবি', 'কোরআন', 'বিশ্ব পরিচিতি', 'আকাইদ', 'ফিকহ'], books: ['বাংলা ও ইংরেজি', 'গণিত ও বিজ্ঞান', 'আরবি ও কোরআন', 'আদব ও আখলাক'] },
  { keys: ['four'], nameMatch: /চতুর্থ/, c1: '#1e40af', c2: '#172554', acc: '#3b82f6', light: '#93c5fd', titleTop: 'চতুর্থ', titleBottom: 'শ্রেণি', sub: 'বোঝে পড়া, নিয়মিত অনুশীলন', subjects: ['বাংলা', 'ইংরেজি', 'গণিত', 'বিজ্ঞান', 'আরবি', 'কোরআন', 'বিশ্ব পরিচিতি', 'আকাইদ', 'ফিকহ'], books: ['বাংলা ও ইংরেজি', 'গণিত ও বিজ্ঞান', 'আরবি ও কোরআন', 'আদব ও আখলাক'] },
  { keys: ['five'], nameMatch: /পঞ্চম/, c1: '#a21caf', c2: '#4a044e', acc: '#c026d3', light: '#f0abfc', titleTop: 'পঞ্চম', titleBottom: 'শ্রেণি', sub: 'প্রাথমিক সমাপনীর প্রস্তুতি', subjects: ['বাংলা', 'ইংরেজি', 'গণিত', 'বিজ্ঞান', 'আরবি', 'কোরআন', 'বিশ্ব পরিচিতি', 'আকাইদ', 'ফিকহ'], books: ['বাংলা ও ইংরেজি', 'গণিত ও বিজ্ঞান', 'আরবি ও কোরআন', 'আদব ও আখলাক'] },
  { keys: ['six'], nameMatch: /ষষ্ঠ/, c1: '#be123c', c2: '#4c0519', acc: '#e11d48', light: '#fda4af', titleTop: 'ষষ্ঠ', titleBottom: 'শ্রেণি', sub: 'মাধ্যমিকের নতুন যাত্রা', subjects: ['বাংলা', 'ইংরেজি', 'গণিত', 'বিজ্ঞান', 'আরবি', 'কোরআন', 'তথ্য প্রযুক্তি', 'আকাইদ', 'ফিকহ'], books: ['বাংলা ও ইংরেজি', 'গণিত ও বিজ্ঞান', 'আরবি ও কোরআন', 'আদব ও আখলাক'] },
  { keys: ['seven'], nameMatch: /সপ্তম/, c1: '#0369a1', c2: '#082f49', acc: '#0284c7', light: '#7dd3fc', titleTop: 'সপ্তম', titleBottom: 'শ্রেণি', sub: 'গভীর মনোযোগে অধ্যয়ন', subjects: ['বাংলা', 'ইংরেজি', 'গণিত', 'বিজ্ঞান', 'আরবি', 'কোরআন', 'তথ্য প্রযুক্তি', 'আকাইদ', 'ফিকহ'], books: ['বাংলা ও ইংরেজি', 'গণিত ও বিজ্ঞান', 'আরবি ও কোরআন', 'আদব ও আখলাক'] },
  { keys: ['eight'], nameMatch: /অষ্টম/, c1: '#7c2d12', c2: '#431407', acc: '#ea580c', light: '#fdba74', titleTop: 'অষ্টম', titleBottom: 'শ্রেণি', sub: 'দাখিলের ভিত্তি মজবুত করা', subjects: ['বাংলা', 'ইংরেজি', 'গণিত', 'বিজ্ঞান', 'আরবি', 'কোরআন', 'তথ্য প্রযুক্তি', 'আকাইদ', 'ফিকহ'], books: ['বাংলা ও ইংরেজি', 'গণিত ও বিজ্ঞান', 'আরবি ও কোরআন', 'আদব ও আখলাক'] },
  { keys: ['nine'], nameMatch: /নবম/, c1: '#065f46', c2: '#022c22', acc: '#059669', light: '#6ee7b7', titleTop: 'নবম', titleBottom: 'শ্রেণি', sub: 'দাখিল পরীক্ষার প্রস্তুতি', subjects: ['কোরআন', 'হাদিস', 'আরবি', 'বাংলা', 'ইংরেজি', 'গণিত', 'বিজ্ঞান', 'আকাইদ', 'ফিকহ'], books: ['কোরআন ও হাদিস', 'আরবি ও বাংলা', 'ইংরেজি ও গণিত', 'আদব ও আখলাক'] },
  { keys: ['ten'], nameMatch: /দশম/, c1: '#713f12', c2: '#422006', acc: '#ca8a04', light: '#fde047', titleTop: 'দশম', titleBottom: 'শ্রেণি', sub: 'দাখিলে সাফল্যের লক্ষ্য', subjects: ['কোরআন', 'হাদিস', 'আরবি', 'বাংলা', 'ইংরেজি', 'গণিত', 'বিজ্ঞান', 'আকাইদ', 'ফিকহ'], books: ['কোরআন ও হাদিস', 'আরবি ও বাংলা', 'ইংরেজি ও গণিত', 'আদব ও আখলাক'] },
  { keys: ['alim', 'eleven', 'twelve'], nameMatch: /আলিম/, c1: '#581c87', c2: '#3b0764', acc: '#9333ea', light: '#d8b4fe', titleTop: 'আলিম', titleBottom: 'শ্রেণি', sub: 'উচ্চতর কিতাবি শিক্ষা', subjects: ['কোরআন', 'হাদিস', 'আরবি', 'ফিকহ', 'বাংলা', 'ইংরেজি', 'তথ্য প্রযুক্তি', 'আকাইদ', 'বালাগাত'], books: ['কোরআন ও হাদিস', 'আরবি ও ফিকহ', 'বাংলা ও ইংরেজি', 'আদব ও আখলাক'] },
  { keys: ['dawra', 'dawrah', 'dawra-e-hadith', 'hadith'], nameMatch: /দাওরা/, c1: '#111827', c2: '#030712', acc: '#b45309', light: '#fbbf24', titleTop: 'দাওরায়ে', titleBottom: 'হাদিস', sub: 'সিহাহ সিত্তাহ অধ্যয়ন', subjects: ['বুখারি', 'মুসলিম', 'তিরমিজি', 'আবু দাউদ', 'নাসাঈ', 'ইবনে মাজাহ', 'মুয়াত্তা', 'তাহাবি', 'মিশকাত'], books: ['বুখারি ও মুসলিম', 'তিরমিজি ও আবু দাউদ', 'নাসাঈ ও ইবনে মাজাহ', 'আদব ও আখলাক'] },
];

// ---- Auto-generated banner for a NEW class added in admin ----------
// Rakibul (2026-12-21): adding a class in admin must auto-generate a
// suitable banner card — no manual design step. The 14 known classes
// keep their exact v3 design; any other key/name is classified by
// level (early / primary / secondary / dakhil / alim / dawra /
// quran-hifz / computer / general, from Bengali or English words and
// numbers in the key or DB name), gets that level's highlighted
// subjects + sub-line as the fallback (DB subjects still win), and a
// theme (colour set + pattern + shape) chosen deterministically by
// hashing the class key/name within the level's pool — the same new
// class always renders the same design on every device, and different
// new classes normally get different designs.
interface LevelDesign {
  pool: number[];
  sub: string;
  subjects: string[];
  bottom: string;
}
const LEVEL_DESIGNS: Record<string, LevelDesign> = {
  early: { pool: [0, 1, 2, 3], sub: 'খেলার ছলে শেখার শুরু', bottom: 'শ্রেণি', subjects: ['বাংলা', 'ইংরেজি', 'গণিত', 'আরবি', 'কোরআন', 'ছবি আঁকা', 'দোয়া', 'ছড়া', 'খেলাধুলা'] },
  primary: { pool: [2, 3, 4, 5, 6], sub: 'পড়া-লেখার শক্ত ভিত্তি', bottom: 'শ্রেণি', subjects: ['বাংলা', 'ইংরেজি', 'গণিত', 'বিজ্ঞান', 'আরবি', 'কোরআন', 'বিশ্ব পরিচিতি', 'আকাইদ', 'ফিকহ'] },
  secondary: { pool: [7, 8, 9, 10, 11], sub: 'গভীর মনোযোগে অধ্যয়ন', bottom: 'শ্রেণি', subjects: ['বাংলা', 'ইংরেজি', 'গণিত', 'বিজ্ঞান', 'আরবি', 'কোরআন', 'তথ্য প্রযুক্তি', 'আকাইদ', 'ফিকহ'] },
  dakhil: { pool: [10, 11, 9], sub: 'দাখিল পরীক্ষার প্রস্তুতি', bottom: 'শ্রেণি', subjects: ['কোরআন', 'হাদিস', 'আরবি', 'বাংলা', 'ইংরেজি', 'গণিত', 'বিজ্ঞান', 'আকাইদ', 'ফিকহ'] },
  alim: { pool: [12, 13, 10], sub: 'উচ্চতর কিতাবি শিক্ষা', bottom: 'শ্রেণি', subjects: ['কোরআন', 'হাদিস', 'আরবি', 'ফিকহ', 'বাংলা', 'ইংরেজি', 'তথ্য প্রযুক্তি', 'আকাইদ', 'বালাগাত'] },
  dawra: { pool: [13, 12], sub: 'সিহাহ সিত্তাহ অধ্যয়ন', bottom: 'হাদিস', subjects: ['বুখারি', 'মুসলিম', 'তিরমিজি', 'আবু দাউদ', 'নাসাঈ', 'ইবনে মাজাহ', 'মুয়াত্তা', 'তাহাবি', 'মিশকাত'] },
  quran: { pool: [1, 6, 12], sub: 'সহিহ তিলাওয়াত ও পবিত্র কোরআন মুখস্থকরণ', bottom: 'বিভাগ', subjects: ['কায়দা', 'আমপারা', 'নাজেরা', 'হিফজ', 'তাজবিদ', 'দোয়া', 'মাসনুন দোয়া', 'আদব', 'আখলাক'] },
  computer: { pool: [8, 5, 0], sub: 'কম্পিউটার দক্ষতা অর্জন', bottom: 'কোর্স', subjects: ['কম্পিউটার', 'টাইপিং', 'ইন্টারনেট', 'ওয়ার্ড', 'এক্সেল', 'পাওয়ারপয়েন্ট', 'ইমেইল', 'গ্রাফিক্স', 'প্রোগ্রামিং'] },
  general: { pool: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13], sub: 'জ্ঞান ও আমলের সমন্বয়', bottom: 'শ্রেণি', subjects: ['কোরআন', 'হাদিস', 'আরবি', 'বাংলা', 'ইংরেজি', 'গণিত', 'বিজ্ঞান', 'আকাইদ', 'ফিকহ'] },
};

function classLevel(key: string, name: string): string {
  const s = `${key} ${name}`.toLowerCase();
  if (/hifz|nazera|quran|qaida|কায়দা|নাজেরা|হিফজ|কোরআন|তাজবিদ/.test(s)) return 'quran';
  if (/dawra|hadith|takmil|দাওরা|হাদিস|তাকমিল/.test(s)) return 'dawra';
  if (/alim|fazil|kamil|hsc|আলিম|ফাজিল|কামিল|উচ্চ মাধ্যমিক/.test(s)) return 'alim';
  if (/computer|ict|কম্পিউটার/.test(s)) return 'computer';
  if (/play|nursery|kg|pre|শিশু|প্লে|নার্সারি/.test(s)) return 'early';
  // Numeric level: English/Bengali digits or class words in key/name.
  const bnDigits = '০১২৩৪৫৬৭৮৯';
  const digit = s.match(/[0-9]/) || s.match(/[০-৯]/);
  let num = digit ? (bnDigits.includes(digit[0]) ? bnDigits.indexOf(digit[0]) : Number(digit[0])) : NaN;
  // Two-digit classes (11/12) read as alim level.
  const two = s.match(/\b(11|12)\b/) || s.match(/১১|১২/);
  if (two) num = 11;
  if (Number.isNaN(num)) {
    const words: [RegExp, number][] = [
      [/প্রথম|\bone\b/, 1], [/দ্বিতীয়|\btwo\b/, 2], [/তৃতীয়|\bthree\b/, 3],
      [/চতুর্থ|\bfour\b/, 4], [/পঞ্চম|\bfive\b/, 5], [/ষষ্ঠ|\bsix\b/, 6],
      [/সপ্তম|\bseven\b/, 7], [/অষ্টম|\beight\b/, 8], [/নবম|\bnine\b/, 9],
      [/দশম|\bten\b/, 10],
    ];
    const hit = words.find(([re]) => re.test(s));
    if (hit) num = hit[1];
  }
  if (!Number.isNaN(num)) {
    if (num <= 2) return 'primary';
    if (num <= 5) return 'primary';
    if (num <= 8) return 'secondary';
    if (num <= 10) return 'dakhil';
    return 'alim';
  }
  return 'general';
}

// Stable hash (FNV-1a) of the class identity — deterministic theme
// selection for auto-generated cards, no randomness, no DB field.
function stableHash(s: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}

export function classBannerDesign(classKey: string, className: string): BannerDesign {
  const key = (classKey || '').trim().toLowerCase();
  const name = (className || '').trim();
  let idx = CLASS_DESIGNS.findIndex((d) => d.keys.includes(key));
  if (idx < 0 && name) idx = CLASS_DESIGNS.findIndex((d) => d.nameMatch.test(name));
  if (idx >= 0) {
    const row = CLASS_DESIGNS[idx];
    return {
      variant: '', c1: row.c1, c2: row.c2, acc: row.acc, light: row.light,
      shape: `dbn-shape${idx % 4}`, pattern: `dbn-design${idx}`,
      badge: 'ভর্তি চলছে',
      titleTop: row.titleTop, titleBottom: row.titleBottom, sub: row.sub,
      subjects: row.subjects, goldFrom: 6, ribbon: 'সব বিষয় একসাথে',
      books: row.books, calli: CALLI.slice(0, 5),
    };
  }
  // New/unknown class: auto-generate from its level + identity.
  const level = LEVEL_DESIGNS[classLevel(key, name)];
  const themeIdx = level.pool[stableHash(key || name) % level.pool.length];
  const theme = CLASS_DESIGNS[themeIdx];
  // Title from the DB name: a trailing শ্রেণি/বিভাগ/কোর্স becomes the
  // big second line; otherwise the level's word does.
  const suffix = name.match(/^(.*?)\s+(শ্রেণি|বিভাগ|কোর্স)$/);
  const titleTop = (suffix ? suffix[1] : name).trim() || theme.titleTop;
  const titleBottom = suffix ? suffix[2] : level.bottom;
  return {
    variant: '', c1: theme.c1, c2: theme.c2, acc: theme.acc, light: theme.light,
    shape: `dbn-shape${themeIdx % 4}`, pattern: `dbn-design${themeIdx}`,
    badge: 'ভর্তি চলছে',
    titleTop, titleBottom, sub: level.sub,
    subjects: level.subjects, goldFrom: 6, ribbon: 'সব বিষয় একসাথে',
    books: booksFromSubjects(level.subjects), calli: CALLI.slice(0, 5),
  };
}

// Book-stack rows derived from DB subjects (pairs + আদব ও আখলাক),
// used only when the admin's own subject list replaces the curated one.
export function booksFromSubjects(subjects: string[]): string[] {
  const rows: string[] = [];
  for (let i = 0; i + 1 < subjects.length && rows.length < 3; i += 2)
    rows.push(`${subjects[i]} ও ${subjects[i + 1]}`);
  if (rows.length && rows.length < 4) rows.push('আদব ও আখলাক');
  return rows;
}

// ---- People (all DB) ---------------------------------------------------
const clean = (s?: string | null) => (s || '').trim();
const isDemo = (s: string) => /ডেমো|demo/i.test(s);

// Principal from DB: Settings name/title first, then the first
// director; photo from the matching teacher record, then the
// director's photo, then the principal card image. `mockupFallback`
// (the approved banner's own name/title) is used only when the caller
// has already matched a designed division banner and the DB is empty.
export function principalPerson(
  info: PublicInfo | null,
  directors: PublicDirector[],
  mockupFallback = false,
): BannerPerson | null {
  const director = directors[0] || null;
  const settingName = clean(info?.principalName);
  let name = settingName && !isDemo(settingName) ? settingName : '';
  if (!name && director && !isDemo(clean(director.name))) name = clean(director.name);
  let role = clean(info?.principalTitle) || (name && director ? clean(director.role) : '');
  if (!name && mockupFallback) name = 'আব্দুল্লাহ আল ফারুক';
  if (!role && name) role = mockupFallback ? 'প্রতিষ্ঠাতা ও প্রিন্সিপাল' : 'প্রিন্সিপাল';
  if (!name) return null;
  const teacher = (info?.teachers || []).find(
    (t) => t.photo && (clean(t.nameBn) === name || clean(t.name) === name),
  );
  const photo = teacher?.photo || director?.photo || clean(info?.principalCardImage) || '';
  return { name, role, photo };
}

// Class teacher from the teacher records: a teacher whose class list
// or department names this class (key, English name or Bengali label).
// Falls back to the principal. Role line: শ্রেণি শিক্ষক · designation.
export function classTeacherPerson(
  info: PublicInfo | null,
  directors: PublicDirector[],
  classKey: string,
  classNames: string[],
): BannerPerson | null {
  const needles = [classKey, ...classNames].map((s) => clean(s).toLowerCase()).filter(Boolean);
  const teacher = (info?.teachers || []).find((t) => {
    const classes = (t.classes || []).map((c) => clean(c).toLowerCase());
    if (classes.some((c) => needles.includes(c))) return true;
    const dept = clean(t.department).toLowerCase();
    return !!dept && needles.some((n) => n.length > 2 && dept.includes(n));
  });
  if (teacher && clean(teacher.nameBn || teacher.name) && !isDemo(clean(teacher.nameBn || teacher.name))) {
    const designation = clean(teacher.designation) || clean(teacher.department);
    const role = designation
      ? designation.includes('শ্রেণি শিক্ষক')
        ? designation
        : `শ্রেণি শিক্ষক · ${designation}`
      : 'শ্রেণি শিক্ষক';
    return { name: clean(teacher.nameBn || teacher.name), role, photo: teacher.photo || '' };
  }
  return principalPerson(info, directors, false);
}

'use client';

// New template (green-gold) class page — banner-card design from
// class-cards-all-v3 (2026-12-21): each of the 14 classes Play–Dawra
// has its own colour AND pattern, subject mini-cards (6 on phone, 9
// on desktop; DB subjects when entered, else the curated highlighted
// list), gold ribbon, book stack, faint Arabic calligraphy and the
// class teacher's circular photo + name card on the right (teacher
// record, principal fallback; no monthly fee on the card). Below it:
// description, মাসিক
// বেতন, full-width green ভর্তি হোন + outline কল করুন buttons, one
// premium box of icon rows, then পাঠদানের সিস্টেম / শ্রেণিকক্ষে যা যা
// থাকছে / ইসলামি শিক্ষার সমন্বয় (dark green) / প্রশ্নোত্তর sections
// and this class's own routine table at the bottom. All content from
// the DB; empty sections hide. Works for Play–Ten even without a
// ClassDetail row (label/fee then come from coreClasses).
import { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  api,
  type PublicClassDetail,
  type PublicClassInfo,
  type PublicDirector,
} from '@/lib/api';
import { usePublicInfo } from '@/lib/usePublicInfo';
import { money, telHref } from '@/lib/utils';
import { coreClassLabel, withTemplate } from '@/lib/homepageTemplate';
import NewHeader, { NewFooter } from './NewHeader';
import Reveal from './Reveal';
import PublicRoutine from '@/components/PublicRoutine';
import {
  DesignedBanner,
  booksFromSubjects,
  classBannerDesign,
  classTeacherPerson,
} from '@/components/DesignedBanner';


const ROW_ICONS = [
  // book
  <svg key="book" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20V2H6.5A2.5 2.5 0 0 0 4 4.5v15z" /><path d="M4 19.5A2.5 2.5 0 0 0 6.5 22H20v-5" /></svg>,
  // check circle
  <svg key="check" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="10" /><path d="m8.5 12.2 2.4 2.4 4.6-5" /></svg>,
  // star
  <svg key="star" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 2.5l2.95 5.98 6.6.96-4.78 4.66 1.13 6.59L12 17.57l-5.9 3.12 1.13-6.59L2.45 9.44l6.6-.96L12 2.5z" /></svg>,
  // users
  <svg key="users" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" /><circle cx="9" cy="7" r="4" /><path d="M22 21v-2a4 4 0 0 0-3-3.9M16 3.1a4 4 0 0 1 0 7.8" /></svg>,
  // crescent
  <svg key="crescent" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M20 13.5A8.5 8.5 0 0 1 10.5 4 8.5 8.5 0 1 0 20 13.5z" /></svg>,
  // monitor
  <svg key="monitor" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><rect x="3" y="4" width="18" height="12" rx="2" /><path d="M9 20h6M12 16v4" /></svg>,
];

const lines = (s?: string | null): string[] =>
  (s || '').split(/\n+/).map((x) => x.trim()).filter(Boolean);

// Seeded section text = lead paragraph on the first line, then one
// card item per line (exactly as the v76 preview stored it).
const leadAndItems = (s?: string | null) => {
  const all = lines(s);
  return { lead: all[0] || '', items: all.slice(1).map((t) => ({ title: t })) };
};

function PremiumBox({
  eyebrow,
  title,
  lead,
  items,
  dark,
}: {
  eyebrow: string;
  title: string;
  lead?: string;
  items: { title: string; text?: string }[];
  dark?: boolean;
}) {
  if (!items.length && !lead) return null;
  return (
    <section className={'nt-detail-sec' + (dark ? ' nt-islamic-box' : '')}>
      <div className="nt-detail-eyebrow">{eyebrow}</div>
      <h4 className="nt-detail-title">{title}</h4>
      {lead ? <p className="nt-detail-lead">{lead}</p> : null}
      <div className="nt-detail-grid">
        {items.map((item, i) => (
          <div className="nt-detail-card" key={i}>
            <span className="nt-detail-icon" aria-hidden="true">
              {ROW_ICONS[i % ROW_ICONS.length]}
            </span>
            <span className="nt-detail-text">
              <b>{item.title}</b>
              {item.text ? <span>{item.text}</span> : null}
            </span>
          </div>
        ))}
      </div>
    </section>
  );
}

export default function NewClassPage({
  classKey,
  detail,
  coreClass,
}: {
  classKey: string;
  detail: PublicClassDetail | null;
  coreClass: PublicClassInfo | null;
}) {
  const info = usePublicInfo();
  const [directors, setDirectors] = useState<PublicDirector[]>([]);
  const [openFaq, setOpenFaq] = useState<number | null>(null);

  useEffect(() => {
    let cancelled = false;
    api.publicDirectors().then((r) => {
      if (!cancelled && r.ok) setDirectors(r.data);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  const className =
    coreClass?.className || classKey.charAt(0).toUpperCase() + classKey.slice(1);
  const label = coreClass ? coreClassLabel(coreClass) : detail?.name || className;
  const name = detail?.name || label;
  const description = detail?.description || '';
  const fee = detail?.fee || coreClass?.monthlyFee || 0;

  // Designed banner card for this class (own colour + pattern).
  // Subjects: the DB list (detail.subjects, else syllabus subjects)
  // when the admin has entered them, else the design's curated
  // highlighted list. No monthly fee on the card.
  const design = classBannerDesign(classKey, name);
  const dbSubjects = (detail?.subjects || '')
    .split(/[,،\n]/)
    .map((s) => s.trim())
    .filter(Boolean);
  const syllabusSubjects = (detail?.syllabus || []).map((y) => y.subject.trim()).filter(Boolean);
  const cardSubjects = dbSubjects.length ? dbSubjects : syllabusSubjects;
  // Class teacher from the teacher records (class list / department),
  // else the principal (Settings + director/teacher record).
  const bannerPerson = classTeacherPerson(info, directors, classKey, [className, label, name]);


  return (
    <div className="nt-page">
      <Reveal />
      <NewHeader active="classes" />
      <main className="nt-sec nt-class-main">
        <DesignedBanner
          design={design}
          person={bannerPerson}
          subjects={cardSubjects.length ? cardSubjects : undefined}
          books={cardSubjects.length ? booksFromSubjects(cardSubjects) : undefined}
        />

        <div className="nt-class-intro">
          {description ? <p className="nt-class-desc">{description}</p> : null}
          {fee > 0 && (
            <p className="nt-fee-line">
              মাসিক বেতন <b>{money(fee)}</b>
            </p>
          )}
          <Link href={withTemplate(`/admission?class=${classKey}`)} className="nt-admit-btn">
            ভর্তি হোন
          </Link>
          {info?.phone ? (
            <a href={telHref(info.phone)} className="nt-call-btn">
              কল করুন {info.phone}
            </a>
          ) : null}
        </div>

        <PremiumBox
          eyebrow="পাঠদানের সিস্টেম"
          title={`${label}-এ আমাদের পাঠদান পদ্ধতি`}
          {...leadAndItems(detail?.teachingSystem)}
        />
        <PremiumBox
          eyebrow="শ্রেণিকক্ষ"
          title="শ্রেণিকক্ষে যা যা থাকছে"
          {...leadAndItems(detail?.classroomItems)}
        />
        <PremiumBox
          eyebrow="আধুনিক ও ইসলামি শিক্ষা"
          title="আধুনিক শিক্ষার পাশাপাশি ইসলামি শিক্ষার সমন্বয়"
          {...leadAndItems(detail?.islamicIntegration)}
          dark
        />

        {detail && detail.faq.length > 0 && (
          <section className="nt-detail-sec">
            <div className="nt-detail-eyebrow">প্রশ্নোত্তর</div>
          <h4 className="nt-detail-title">সাধারণ জিজ্ঞাসা</h4>
            <div className="nt-faq-list">
              {detail.faq.map((q, i) => {
                const open = openFaq === i;
                return (
                  <div className="nt-faq-item" key={q.id ?? i}>
                    <button
                      type="button"
                      className="nt-faq-head"
                      aria-expanded={open}
                      onClick={() => setOpenFaq(open ? null : i)}
                    >
                      <span>{q.question}</span>
                      <span className="nt-faq-sign" aria-hidden="true">{open ? '－' : '＋'}</span>
                    </button>
                    {open && <p>{q.answer}</p>}
                  </div>
                );
              })}
            </div>
          </section>
        )}

        {/* This class's own routine at the bottom (যার যার ক্লাস, তার
            তার রুটিন) — the shared dated routine sheet locked to this
            class. */}
        <section className="nt-detail-sec">
          <h4 className="nt-detail-title">🗓️ {label}-এর ক্লাস রুটিন</h4>
          <p className="nt-detail-lead">প্রতিটি শ্রেণির নিজস্ব রুটিন — যার যার ক্লাস, তার তার রুটিন।</p>
          <div className="nt-routine-box">
            <PublicRoutine fixedClass={className} hideTitle hideDivisionLine />
          </div>
        </section>
      </main>
      <NewFooter />
    </div>
  );
}

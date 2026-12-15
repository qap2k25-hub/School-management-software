'use client';

// New template (green-gold) class page — design from
// preview-qap-full-v76.html: wide premium gradient banner (12 colours
// rotating by class) with the class name/description on the left and
// the class teacher's circular photo on the right, description, মাসিক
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
import { CORE_CLASS_ORDER, coreClassLabel, withTemplate } from '@/lib/homepageTemplate';
import NewHeader, { NewFooter, useOnDivisions } from './NewHeader';
import Reveal from './Reveal';
import PublicRoutine from '@/components/PublicRoutine';

// 12 premium banner gradients, rotating by class index (Play = 0).
const BANNER_GRADIENTS = [
  'linear-gradient(120deg,#14532d,#166534 55%,#15803d)',
  'linear-gradient(120deg,#0f172a,#1e3a5f 55%,#2563eb)',
  'linear-gradient(120deg,#4a044e,#701a75 55%,#a21caf)',
  'linear-gradient(120deg,#7c2d12,#9a3412 55%,#ea580c)',
  'linear-gradient(120deg,#083344,#155e75 55%,#0891b2)',
  'linear-gradient(120deg,#500724,#831843 55%,#db2777)',
  'linear-gradient(120deg,#1a2e05,#3f6212 55%,#65a30d)',
  'linear-gradient(120deg,#172554,#1e40af 55%,#7c3aed)',
  'linear-gradient(120deg,#451a03,#92400e 55%,#d97706)',
  'linear-gradient(120deg,#022c22,#065f46 55%,#0d9488)',
  'linear-gradient(120deg,#111827,#374151 55%,#b45309)',
  'linear-gradient(120deg,#3b0764,#6d28d9 55%,#db2777)',
];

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
  const { multi } = useOnDivisions();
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
  const index = (CORE_CLASS_ORDER as readonly string[]).indexOf(className);
  const gradient = BANNER_GRADIENTS[(index < 0 ? 0 : index) % BANNER_GRADIENTS.length];
  const label = coreClass ? coreClassLabel(coreClass) : detail?.name || className;
  const name = detail?.name || label;
  const description = detail?.description || '';
  const subjects = (detail?.subjects || '')
    .split(/[,،]/)
    .map((s) => s.trim())
    .filter(Boolean);
  const fee = detail?.fee || coreClass?.monthlyFee || 0;

  // Class teacher: first teacher whose department mentions this class,
  // else the first director, else the first teacher.
  const teachers = info?.teachers || [];
  const matched = teachers.find((t) => {
    const dept = (t.department || '').toLowerCase();
    return dept.includes(classKey) || dept.includes(className.toLowerCase());
  });
  const director = directors[0] || null;
  // Prefer a real photo: matched teacher with photo, else the
  // director (whose photo is set), else any teacher.
  const teacher =
    matched?.photo ? matched : director?.photo ? null : matched || teachers.find((t) => t.photo) || teachers[0] || null;
  const cleanRole = (r: string) =>
    multi ? r : r.replace(/\s*বিভাগ\s*/g, ' ').trim();
  const bannerPerson = teacher
    ? { name: teacher.name, role: cleanRole(teacher.designation || teacher.department || ''), photo: teacher.photo || '' }
    : director
      ? { name: director.name, role: cleanRole(director.role), photo: director.photo }
      : null;


  return (
    <div className="nt-page">
      <Reveal />
      <NewHeader active="classes" />
      <main className="nt-sec nt-class-main">
        <div className="nt-classbanner" style={{ background: gradient }}>
          <div className="nt-classbanner-text">
            <span className="nt-classbanner-badge">ভর্তি চলছে</span>
            <h1>
              {name.replace(/\s*শ্রেণি\s*$/, '')}
              {/শ্রেণি\s*$/.test(name) ? <span className="nt-classbanner-shreni"> শ্রেণি</span> : null}
            </h1>
            {detail?.bannerDescription ? <p>{detail.bannerDescription}</p> : null}
            {subjects.length > 0 && (
              <div className="nt-classbanner-books">
                {subjects.map((s) => (
                  <span key={s}>{s}</span>
                ))}
              </div>
            )}
          </div>
          {bannerPerson && (
            <div className="nt-classbanner-teacher">
              {bannerPerson.photo ? (
                <img src={bannerPerson.photo} alt={bannerPerson.name} />
              ) : (
                <span className="nt-classbanner-avatar" aria-hidden="true">
                  {bannerPerson.name.trim().charAt(0)}
                </span>
              )}
              <div className="nt-classbanner-tname">
                {bannerPerson.name}
                <small>শ্রেণি শিক্ষক{bannerPerson.role ? ` · ${bannerPerson.role}` : ''}</small>
              </div>
            </div>
          )}
        </div>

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

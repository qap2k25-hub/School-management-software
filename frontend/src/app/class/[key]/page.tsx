'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { api, type PublicClassDetail, type PublicInfo, type PublicTestimonial } from '@/lib/api';
import { useLang } from '@/lib/i18n';
import {
  CLASS_DETAILS,
  CLASS_KEYS,
  DEFAULT_PAYMENT_INFO,
  STD_ACCORDION,
  STD_EXCLUSIVE,
  STD_FAQ,
  subjectsToSyllabus,
  type ClassKey,
} from '@/lib/classes';
import { money } from '@/lib/utils';
import { PublicFooter, PublicTopbar } from '@/components/PublicChrome';
import PublicAdmissionBanner from '@/components/PublicAdmissionBanner';
import PublicRoutine from '@/components/PublicRoutine';
import PublicTeachers from '@/components/PublicTeachers';

// Public class detail page — opened by tapping a class pill on the
// coaching division page (or a class link anywhere else). Modelled on
// the 10 Minute School course page flow the user approved: banner →
// title → description → fee → big CTA → "এই ক্লাসে যা থাকছে" checklist
// → "কী কী থাকছে" accordion → instructors (the coaching
// division's teachers, automatically) → exclusive features → syllabus →
// testimonials (the site's, automatically) → how to pay → FAQ → other
// classes → full routine table for this class at the bottom → sticky
// bottom bar with the fee + "ভর্তি হোন". Content comes from the admin
// (/class-customize) via the public API; with no rows for a class the
// hardcoded defaults from lib/classes.ts are shown instead. The page
// works for ANY class key the API returns — a class added later from the
// admin (e.g. 'four') gets its page with no code change. "ভর্তি হোন"
// opens the online admission form (/admission?class=<key>); the call
// number stays next to it for anyone who prefers to phone the office.
const icChevron = (
  <svg className="pub-chev" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="m6 9 6 6 6-6" />
  </svg>
);

const icStar = (
  <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
    <path d="M12 2.5l2.95 5.98 6.6.96-4.78 4.66 1.13 6.59L12 17.57l-5.9 3.12 1.13-6.59L2.45 9.44l6.6-.96L12 2.5z" />
  </svg>
);

// Flat-illustration avatars (10 Minute School style) — same as the
// homepage testimonials section.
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

// Demo testimonials — the fallback when the public API returns none
// (same rows as the homepage).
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

const TESTI_TRUNC = 140;
const SYL_VISIBLE = 4;

export default function ClassDetailPage({ params }: { params: { key: string } }) {
  const { t } = useLang();
  const [info, setInfo] = useState<PublicInfo | null>(null);

  useEffect(() => {
    api.publicInfo().then((r) => {
      if (r.ok) setInfo(r.data);
    });
  }, []);

  const [detail, setDetail] = useState<PublicClassDetail | null>(null);
  const [allClasses, setAllClasses] = useState<PublicClassDetail[]>([]);
  useEffect(() => {
    let alive = true;
    api.publicClassDetails(params.key).then((r) => {
      if (alive && r.ok && r.data.length) setDetail(r.data[0]);
    });
    api.publicClassDetails().then((r) => {
      if (alive && r.ok) setAllClasses(r.data);
    });
    return () => {
      alive = false;
    };
  }, [params.key]);

  // Testimonials — the site's existing ones, automatically (same API as
  // the homepage); the demo rows show while they load / when none exist.
  const [testimonials, setTestimonials] = useState<PublicTestimonial[]>(DEMO_TESTIMONIALS);
  useEffect(() => {
    let alive = true;
    api.publicTestimonials().then((r) => {
      if (alive && r.ok && r.data.length) setTestimonials(r.data);
    });
    return () => {
      alive = false;
    };
  }, []);

  // Banner image — /class-banners/<key>.png when the file exists; the
  // navy→green gradient underneath is the fallback (the <img> hides
  // itself on a 404, so the page never breaks before the images are
  // uploaded).
  const [bannerImgOk, setBannerImgOk] = useState(true);
  useEffect(() => {
    setBannerImgOk(true);
  }, [params.key]);

  const [openAcc, setOpenAcc] = useState<number | null>(0);
  const [openSyl, setOpenSyl] = useState<number | null>(null);
  const [showAllSyl, setShowAllSyl] = useState(false);
  const [openFaq, setOpenFaq] = useState<number | null>(null);
  const [expandedTesti, setExpandedTesti] = useState<Record<number, boolean>>({});

  const instituteName = info?.instituteName || t('অনুসন্ধানী শিক্ষালয় পাবনা');
  const address = info?.address || t('শিবপুর, আটঘরিয়া, পাবনা');
  const phone = info?.phone || '০১৭৭৬-৯৯৭৬৮৮';
  const email = info?.email || 'qap2k25@gmail.com';

  const key = params.key;
  const fallback = CLASS_DETAILS[key as ClassKey];

  // Routine sheet class name ('Five'..'Ten') — the page key is lowercase
  // ('five'..'ten'); capitalising it also works for a class added later
  // from the admin (e.g. 'four' → 'Four').
  const routineClass = key.charAt(0).toUpperCase() + key.slice(1);

  if (!detail && !fallback) {
    return (
      <div className="pub">
        <PublicTopbar instituteName={instituteName} />
        <section className="pub-section" style={{ textAlign: 'center' }}>
          <h2>{t('শ্রেণি পাওয়া যায়নি।')}</h2>
          <p>
            <Link href="/division/coaching">{t('← সব ক্লাস')}</Link>
          </p>
        </section>
        <PublicFooter instituteName={instituteName} phone={phone} email={email} address={address} />
      </div>
    );
  }

  // Admin's values when the API returned a row, otherwise the hardcoded
  // defaults. An empty admin field falls back to the hardcoded one too.
  const name = detail?.name || fallback?.name || '';
  const subjects = detail?.subjects || fallback?.subjects || '';
  const description = detail?.description || fallback?.description || '';
  const fee = detail ? detail.fee : fallback?.fee ?? 0;
  const featuresToShow =
    detail && detail.features.length
      ? detail.features.map((f) => f.text)
      : fallback?.features ?? [];
  const accordionToShow =
    detail && detail.accordion.length
      ? detail.accordion.map((a) => ({ title: a.title, description: a.description }))
      : fallback?.accordion ?? STD_ACCORDION;
  const exclusiveToShow =
    detail && detail.exclusive.length
      ? detail.exclusive.map((e) => ({ title: e.title, description: e.description }))
      : fallback?.exclusive ?? STD_EXCLUSIVE;
  const syllabusToShow =
    detail && detail.syllabus.length
      ? detail.syllabus.map((y) => ({ subject: y.subject, topics: y.topics }))
      : fallback?.syllabus ?? subjectsToSyllabus(subjects);
  const faqToShow =
    detail && detail.faq.length
      ? detail.faq.map((q) => ({ question: q.question, answer: q.answer }))
      : fallback?.faq ?? STD_FAQ;
  const paymentInfo = detail?.paymentInfo || fallback?.paymentInfo || DEFAULT_PAYMENT_INFO;

  const others =
    allClasses.length > 0
      ? allClasses.filter((c) => c.key !== key).map((c) => ({ key: c.key, name: c.name, fee: c.fee }))
      : CLASS_KEYS.filter((k) => k !== key).map((k) => ({
          key: k,
          name: CLASS_DETAILS[k].name,
          fee: CLASS_DETAILS[k].fee,
        }));

  const sylVisible = showAllSyl ? syllabusToShow : syllabusToShow.slice(0, SYL_VISIBLE);

  return (
    <div className="pub cls-page">
      <PublicTopbar instituteName={instituteName} />

      <PublicAdmissionBanner />

      <div className="div-back">
        <Link href="/division/coaching">{t('← সব ক্লাস')}</Link>
        <span> • </span>
        <Link href="/">{t('প্রথম পাতা')}</Link>
      </div>

      <section className="pub-section cls-detail">
        {/* Banner — ONLY the banner image (the class name, year,
            subjects and badge are already baked into the image, so no
            HTML text is overlaid on it). When no image exists for a
            class yet, the navy→green gradient + name/subjects fallback
            (approved demo look) shows instead. */}
        <div className={'cls-banner' + (bannerImgOk ? ' cls-banner-imgonly' : '')}>
          {bannerImgOk ? (
            <img
              className="cls-banner-img"
              src={`/class-banners/${key}.png`}
              alt=""
              onError={() => setBannerImgOk(false)}
            />
          ) : (
            <div className="cls-banner-text">
              <span className="cls-badge">{name}</span>
              <h1>{name}</h1>
              <p>{subjects}</p>
            </div>
          )}
        </div>

        <h2 className="cls-title">
          {name} — {subjects}
        </h2>
        <p className="cls-desc">{description}</p>

        <p className="cls-fee">
          {t('মাসিক বেতন')} <b>{money(fee)}</b>
        </p>

        <div className="cls-cta">
          <Link className="cls-cta-enroll" href={`/admission?class=${key}`}>
            {t('ভর্তি হোন')}
          </Link>
          <a className="cls-cta-call" href="tel:01776997688">
            {t('কল করুন')} {phone}
          </a>
        </div>

        <h2>{t('এই ক্লাসে যা থাকছে')}</h2>
        <div className="cls-features">
          {featuresToShow.map((text, i) => (
            <div className="cls-feature" key={i}>
              <span className="cls-check" aria-hidden="true">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
                  <polyline points="20 6 9 17 4 12" />
                </svg>
              </span>
              <span>{text}</span>
            </div>
          ))}
        </div>

        {/* কী কী থাকছে — expandable items, first one open by default. */}
        <h2>{t('কী কী থাকছে')}</h2>
        <div className="cls-acc">
          {accordionToShow.map((a, i) => {
            const open = openAcc === i;
            return (
              <div className="cls-acc-item" key={i}>
                <button
                  type="button"
                  className="cls-acc-head"
                  onClick={() => setOpenAcc(open ? null : i)}
                  aria-expanded={open}
                >
                  <span>{a.title}</span>
                  <span className={'cls-acc-chev' + (open ? ' open' : '')} aria-hidden="true">
                    {icChevron}
                  </span>
                </button>
                {open && <p className="cls-acc-body">{a.description}</p>}
              </div>
            );
          })}
        </div>

        {/* কোর্স ইনস্ট্রাক্টর — the coaching division's teachers,
            automatically (same component as the coaching page). */}
        <PublicTeachers title={t('কোর্স ইনস্ট্রাক্টর')} />

        {/* কোর্স এক্সক্লুসিভ ফিচার */}
        <h2>{t('কোর্স এক্সক্লুসিভ ফিচার')}</h2>
        <div className="cls-excl-grid">
          {exclusiveToShow.map((e, i) => (
            <div className="cls-excl-card" key={i}>
              <span className="cls-excl-star" aria-hidden="true">★</span>
              <b>{e.title}</b>
              <p>{e.description}</p>
            </div>
          ))}
        </div>

        {/* কোর্স সিলেবাস — expandable subject rows. */}
        <h2>{t('কোর্স সিলেবাস')}</h2>
        <div className="cls-acc">
          {sylVisible.map((y, i) => {
            const open = openSyl === i;
            return (
              <div className="cls-acc-item" key={i}>
                <button
                  type="button"
                  className="cls-acc-head"
                  onClick={() => setOpenSyl(open ? null : i)}
                  aria-expanded={open}
                >
                  <span>{y.subject}</span>
                  <span className={'cls-acc-chev' + (open ? ' open' : '')} aria-hidden="true">
                    {icChevron}
                  </span>
                </button>
                {open && <p className="cls-acc-body">{y.topics}</p>}
              </div>
            );
          })}
        </div>
        {syllabusToShow.length > SYL_VISIBLE && (
          <button
            type="button"
            className="cls-more-btn"
            onClick={() => {
              setShowAllSyl(!showAllSyl);
              setOpenSyl(null);
            }}
          >
            {showAllSyl
              ? t('কম দেখুন')
              : t('সব দেখুন') + ` (${syllabusToShow.length})`}
          </button>
        )}

        {/* শিক্ষার্থীরা যা বলছে — the site's testimonials, automatically. */}
        <h2>{t('শিক্ষার্থীরা যা বলছে')}</h2>
        <div className="testi-stars" aria-hidden="true">
          {icStar}{icStar}{icStar}{icStar}{icStar}
        </div>
        <div className="testi-track">
          {testimonials.map((tm) => {
            const long = tm.comment.length > TESTI_TRUNC;
            const open = !!expandedTesti[tm.id];
            const text = long && !open ? tm.comment.slice(0, TESTI_TRUNC).trimEnd() + '...' : tm.comment;
            return (
              <article className={`testi-card tg-${tm.gradient || 'maroon'}`} key={tm.id}>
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

        {/* যেভাবে পেমেন্ট করবেন */}
        <h2>{t('যেভাবে পেমেন্ট করবেন')}</h2>
        <div className="cls-pay">
          <p>{paymentInfo}</p>
        </div>

        {/* সচরাচর জিজ্ঞাসা */}
        <h2>{t('সচরাচর জিজ্ঞাসা')}</h2>
        <div className="cls-acc">
          {faqToShow.map((q, i) => {
            const open = openFaq === i;
            return (
              <div className="cls-acc-item" key={i}>
                <button
                  type="button"
                  className="cls-acc-head"
                  onClick={() => setOpenFaq(open ? null : i)}
                  aria-expanded={open}
                >
                  <span>{q.question}</span>
                  <span className={'cls-acc-chev' + (open ? ' open' : '')} aria-hidden="true">
                    {icChevron}
                  </span>
                </button>
                {open && <p className="cls-acc-body">{q.answer}</p>}
              </div>
            );
          })}
        </div>

        <div className="div-cta">
          <b>{t('ভর্তি হতে যোগাযোগ করুন')}</b>
          <a className="pub-hero-cta-call" href="tel:01776997688">
            {t('কল করুন')} — {phone}
          </a>
          <p className="muted">
            {t('ঠিকানা')}: {address} • {t('ইমেইল')}: {email}
          </p>
        </div>

        <h2>{t('অন্যান্য শ্রেণি')}</h2>
        <div className="cls-other-grid">
          {others.map((o) => (
            <Link key={o.key} href={`/class/${o.key}`} className="cls-other">
              <b>{o.name}</b>
              <span>
                {t('মাসিক বেতন')} {money(o.fee)}
              </span>
            </Link>
          ))}
        </div>

        {/* Full routine table for THIS class — moved here from the coaching
            division page (2026-12-08): the division page has no routine
            section anymore. fixedClass locks the sheet to this class and
            hides the class pills; the sheet is visible as soon as the
            page opens. */}
        <PublicRoutine fixedClass={routineClass} />
      </section>

      <PublicFooter instituteName={instituteName} phone={phone} email={email} address={address} />

      {/* Sticky bottom bar — fee + "ভর্তি হোন", like the 10 Minute School
          course page. The page has bottom padding (cls-page) so the bar
          never covers text or the footer. */}
      <div className="cls-sticky-bar">
        <div className="cls-sticky-inner">
          <span className="cls-sticky-fee">
            {t('মাসিক বেতন')} <b>{money(fee)}</b>
          </span>
          <a className="cls-sticky-enroll" href={`/admission?class=${key}`}>
            {t('ভর্তি হোন')}
          </a>
        </div>
      </div>
    </div>
  );
}

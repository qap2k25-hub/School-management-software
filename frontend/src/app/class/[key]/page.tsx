'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { api, type PublicClassDetail, type PublicInfo, type PublicTestimonial } from '@/lib/api';
import { useLang } from '@/lib/i18n';
import { money, telHref } from '@/lib/utils';
import { PublicFooter, PublicTopbar } from '@/components/PublicChrome';
import PublicAdmissionBanner from '@/components/PublicAdmissionBanner';
import PublicRoutine from '@/components/PublicRoutine';
import PublicTeachers from '@/components/PublicTeachers';
import { useHomepageTemplate, coreClassByKey, withTemplate } from '@/lib/homepageTemplate';
import { useInstitutionIdentity } from '@/lib/institutionIdentity';
import NewClassPage from '@/components/template/NewClassPage';
import NewHeader, { NewFooter } from '@/components/template/NewHeader';

// Public class detail page — opened by tapping a class pill on the
// coaching division page (or a class link anywhere else). Modelled on
// the 10 Minute School course page flow the user approved: banner →
// title → description → fee → big CTA → "কী কী থাকছে" accordion →
// instructors (the coaching division's teachers, automatically) →
// exclusive features → syllabus → testimonials (the site's,
// automatically) → FAQ → other classes → full routine table for this
// class at the bottom → sticky bottom bar with the fee + "ভর্তি হোন".
// (The "এই ক্লাসে যা থাকছে" checklist and the "যেভাবে পেমেন্ট করবেন"
// section were removed from every class page at the user's request,
// 2026-12-08.) Content comes only from the database (the admin edits it
// from /class-customize; the public API serves it) — no code fallback
// (2026-12-13): while it loads a skeleton shows, a section with no rows
// is hidden, and a class key with no DB row is "not found". The page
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

const TESTI_TRUNC = 140;
const SYL_VISIBLE = 4;

export default function ClassDetailPage({ params }: { params: { key: string } }) {
  const { t } = useLang();
  const identity = useInstitutionIdentity();
  const template = useHomepageTemplate();
  const [info, setInfo] = useState<PublicInfo | null>(null);

  useEffect(() => {
    api.publicInfo().then((r) => {
      if (r.ok) setInfo(r.data);
    });
  }, []);

  // The class's DB row. 'loading' shows the skeleton; 'missing' (the API
  // answered with no row for this key, or failed) is the not-found page.
  const [detail, setDetail] = useState<PublicClassDetail | null>(null);
  const [detailState, setDetailState] = useState<'loading' | 'loaded' | 'missing'>('loading');
  const [allClasses, setAllClasses] = useState<PublicClassDetail[]>([]);
  useEffect(() => {
    let alive = true;
    setDetailState('loading');
    api.publicClassDetails(params.key).then((r) => {
      if (!alive) return;
      if (r.ok && r.data.length) {
        setDetail(r.data[0]);
        setDetailState('loaded');
      } else {
        setDetail(null);
        setDetailState('missing');
      }
    });
    api.publicClassDetails().then((r) => {
      if (alive && r.ok) setAllClasses(r.data);
    });
    return () => {
      alive = false;
    };
  }, [params.key]);

  // Testimonials — the site's existing ones, automatically (same API as
  // the homepage). Null while loading; an empty list hides the section.
  const [testimonials, setTestimonials] = useState<PublicTestimonial[] | null>(null);
  useEffect(() => {
    let alive = true;
    api.publicTestimonials().then((r) => {
      if (alive) setTestimonials(r.ok ? r.data : []);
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
  // The baked class-banner images are QAP's own design — a customer
  // institution gets the gradient + its own class name instead.
  const showBannerImg = bannerImgOk && !!identity.known && !identity.isCustomer;
  useEffect(() => {
    setBannerImgOk(true);
  }, [params.key]);

  const [openAcc, setOpenAcc] = useState<number | null>(0);
  const [openSyl, setOpenSyl] = useState<number | null>(null);
  const [showAllSyl, setShowAllSyl] = useState(false);
  const [openFaq, setOpenFaq] = useState<number | null>(null);
  const [expandedTesti, setExpandedTesti] = useState<Record<number, boolean>>({});

  const instituteName = info?.instituteName || '—';
  const address = info?.address || '—';
  const phone = info?.phone || '—';
  const email = info?.email || '—';

  const key = params.key;

  // Routine sheet class name ('Five'..'Ten') — the page key is lowercase
  // ('five'..'ten'); capitalising it also works for a class added later
  // from the admin (e.g. 'four' → 'Four').
  const routineClass = key.charAt(0).toUpperCase() + key.slice(1);

  // New template (green-gold): same DB detail row, new design. Play–Ten
  // pages also work without a ClassDetail row — label/fee come from
  // publicInfo.coreClasses. The classic path below is unchanged.
  if (template === 'green-gold') {
    const coreClass = coreClassByKey(info, key);
    if (detailState === 'loading' || (detailState === 'missing' && !info)) {
      return (
        <div className="nt-page">
          <NewHeader active="classes" />
          <main className="nt-sec" aria-busy="true" aria-label={t('লোড হচ্ছে…')}>
            <span className="skel skel-banner" />
            <span className="skel skel-title" />
            <span className="skel skel-line" />
          </main>
          <NewFooter />
        </div>
      );
    }
    if (detail || coreClass) {
      return <NewClassPage classKey={key} detail={detail} coreClass={coreClass} />;
    }
    return (
      <div className="nt-page">
        <NewHeader active="classes" />
        <main className="nt-sec" style={{ textAlign: 'center' }}>
          <h3 className="nt-sec-title">{t('শ্রেণি পাওয়া যায়নি।')}</h3>
          <p>
            <Link href={withTemplate('/')}>{t('← প্রথম পাতা')}</Link>
          </p>
        </main>
        <NewFooter />
      </div>
    );
  }

  if (detailState === 'loading') {
    return (
      <div className="pub cls-page">
        <PublicTopbar instituteName={instituteName} />
        <PublicAdmissionBanner />
        <section className="pub-section cls-detail" aria-busy="true" aria-label={t('লোড হচ্ছে…')}>
          <span className="skel skel-banner" />
          <span className="skel skel-title" />
          <span className="skel skel-line" />
          <span className="skel skel-line" style={{ width: '70%' }} />
          <div className="skel-row">
            <span className="skel skel-card" />
            <span className="skel skel-card" />
            <span className="skel skel-card" />
          </div>
        </section>
        <PublicFooter instituteName={instituteName} phone={phone} email={email} address={address} />
      </div>
    );
  }

  if (detailState === 'missing' || !detail) {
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

  const name = detail.name || '';
  const subjects = detail.subjects || '';
  const description = detail.description || '';
  const fee = detail.fee;
  const accordionToShow = detail.accordion.map((a) => ({ title: a.title, description: a.description }));
  const exclusiveToShow = detail.exclusive.map((e) => ({ title: e.title, description: e.description }));
  const syllabusToShow = detail.syllabus.map((y) => ({ subject: y.subject, topics: y.topics }));
  const faqToShow = detail.faq.map((q) => ({ question: q.question, answer: q.answer }));

  const others = allClasses
    .filter((c) => c.key !== key)
    .map((c) => ({ key: c.key, name: c.name, fee: c.fee }));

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
        <div className={'cls-banner' + (showBannerImg ? ' cls-banner-imgonly' : '')}>
          {showBannerImg ? (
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
          {subjects ? `${name} — ${subjects}` : name}
        </h2>
        {description && <p className="cls-desc">{description}</p>}

        <p className="cls-fee">
          {t('মাসিক বেতন')} <b>{money(fee)}</b>
        </p>

        <div className="cls-cta">
          <Link className="cls-cta-enroll" href={`/admission?class=${key}`}>
            {t('ভর্তি হোন')}
          </Link>
          <a className="cls-cta-call" href={telHref(info?.phone)}>
            {t('কল করুন')} {phone}
          </a>
        </div>

        {/* কী কী থাকছে — expandable items, first one open by default.
            Hidden when the class has no accordion rows in the DB. */}
        {accordionToShow.length > 0 && (
          <>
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
          </>
        )}

        {/* কোর্স ইনস্ট্রাক্টর — the coaching division's teachers,
            automatically (same component as the coaching page). */}
        <PublicTeachers title={t('কোর্স ইনস্ট্রাক্টর')} />

        {/* কোর্স এক্সক্লুসিভ ফিচার */}
        {exclusiveToShow.length > 0 && (
          <>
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
          </>
        )}

        {/* কোর্স সিলেবাস — expandable subject rows. */}
        {syllabusToShow.length > 0 && (
          <>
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
          </>
        )}

        {/* শিক্ষার্থীরা যা বলছে — the site's testimonials, automatically.
            Skeleton while loading; hidden when the DB has none. */}
        {testimonials === null ? (
          <div aria-busy="true" aria-label={t('লোড হচ্ছে…')}>
            <span className="skel skel-title" />
            <div className="skel-row">
              <span className="skel skel-card" />
              <span className="skel skel-card" />
              <span className="skel skel-card" />
            </div>
          </div>
        ) : testimonials.length > 0 ? (
          <>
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
          </>
        ) : null}

        {/* সচরাচর জিজ্ঞাসা */}
        {faqToShow.length > 0 && (
          <>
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
          </>
        )}

        <div className="div-cta">
          <b>{t('ভর্তি হতে যোগাযোগ করুন')}</b>
          <a className="pub-hero-cta-call" href={telHref(info?.phone)}>
            {t('কল করুন')} — {phone}
          </a>
          <p className="muted">
            {t('ঠিকানা')}: {address} • {t('ইমেইল')}: {email}
          </p>
        </div>

        {others.length > 0 && (
          <>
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
          </>
        )}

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

'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { api, type PublicClassDetail, type PublicDivisionContent, type PublicInfo } from '@/lib/api';
import { useLang } from '@/lib/i18n';
import { money } from '@/lib/utils';
import { DIVISION_DETAILS, DIVISION_ORDER, type DivisionKey } from '@/lib/divisions';
import { PublicFooter, PublicTopbar } from '@/components/PublicChrome';
import PublicAdmissionBanner from '@/components/PublicAdmissionBanner';
import PublicTeachers from '@/components/PublicTeachers';
import { useDivisionSwitches } from '@/lib/divisionSwitches';

// Right chevron for the batch-card class pills.
const icChevron = (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <polyline points="9 18 15 12 9 6" />
  </svg>
);

// External-link bullet — same as the homepage "আমাদের বৈশিষ্ট্য" list.
const icExternalLink = (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6" />
    <polyline points="15 3 21 3 21 9" />
    <line x1="10" y1="14" x2="21" y2="3" />
  </svg>
);

// English names for the coaching classes (the homepage class cards show them).
const COACHING_EN: Record<string, string> = {
  'পঞ্চম শ্রেণি': 'Five',
  'ষষ্ঠ শ্রেণি': 'Six',
  'সপ্তম শ্রেণি': 'Seven',
  'অষ্টম শ্রেণি': 'Eight',
  'নবম শ্রেণি': 'Nine',
  'দশম শ্রেণি': 'Ten',
};

// Batch-card groups (coaching "কোর্স ও শ্রেণি"): classes 5-8 in the
// green-gradient card, 9-10 (SSC) in the gold-gradient card. This is the
// FALLBACK only — the cards normally render dynamically from the class
// API (grouped by each class's `group` field), so a class added later
// from /class-customize appears automatically, no code or deploy needed.
const BATCH_A: string[] = ['Five', 'Six', 'Seven', 'Eight'];
const BATCH_B: string[] = ['Nine', 'Ten'];

// Group name when a class has none saved yet (same as the seeded groups).
const GROUP_FALLBACK: Record<string, string> = {
  five: 'ক্লাস ৫-৮',
  six: 'ক্লাস ৫-৮',
  seven: 'ক্লাস ৫-৮',
  eight: 'ক্লাস ৫-৮',
  nine: 'এসএসসি',
  ten: 'এসএসসি',
};

// Fee range of a group, from numeric monthly fees: a single fee when all
// are equal, otherwise "৳৫০০ – ৳৮০০".
const feeRangeNum = (fees: number[]): string => {
  if (fees.length === 0) return '';
  const min = Math.min(...fees);
  const max = Math.max(...fees);
  return min === max ? money(min) : money(min) + ' – ' + money(max);
};

// Fee range of a group, from the division data (keeps the batch cards in
// sync with the course fees): a single fee when all are equal.
const feeRange = (fees: (string | undefined)[]): string => {
  const f = fees.filter(Boolean) as string[];
  if (f.length === 0) return '';
  return f[0] === f[f.length - 1] ? f[0] : f[0] + ' – ' + f[f.length - 1];
};

// Public division detail page — opened by tapping a division card on the
// homepage or a name in the "বিভাগ" nav dropdown. Renders bare (no admin
// Shell) via AppFrame, with the same public header/footer as the homepage.
export default function DivisionDetailPage({ params }: { params: { key: string } }) {
  const { t } = useLang();
  const router = useRouter();
  // Owner-panel division switches: an OFF division's public page
  // redirects home once the switches have loaded. Fail-open — if the
  // fetch never succeeds the page renders as before.
  const { switches: divisionSwitches, loaded: divisionSwitchesLoaded } = useDivisionSwitches();
  useEffect(() => {
    if (!divisionSwitchesLoaded) return;
    const k = params.key as DivisionKey;
    if (DIVISION_DETAILS[k] && divisionSwitches[k] === false) router.replace('/');
  }, [divisionSwitchesLoaded, divisionSwitches, params.key, router]);
  const [info, setInfo] = useState<PublicInfo | null>(null);

  useEffect(() => {
    api.publicInfo().then((r) => {
      if (r.ok) setInfo(r.data);
    });
  }, []);

  // Admission steps ("ভর্তি প্রক্রিয়া") — from the admin (/admission-steps)
  // via the public API; null = no rows for this division, so the hardcoded
  // steps from divisions.ts are shown instead.
  const [admSteps, setAdmSteps] = useState<string[] | null>(null);
  useEffect(() => {
    let alive = true;
    api.publicAdmissionSteps(params.key).then((r) => {
      if (alive) setAdmSteps(r.ok && r.data.length ? r.data.map((s) => s.text) : null);
    });
    return () => {
      alive = false;
    };
  }, [params.key]);

  // Division content (info, docs, courses, features) — from the admin
  // (/division-customize) via the public API; null = no rows for this
  // division, so the hardcoded values from divisions.ts are shown instead.
  const [divContent, setDivContent] = useState<PublicDivisionContent | null>(null);
  useEffect(() => {
    let alive = true;
    api.publicDivisionContent(params.key).then((r) => {
      if (alive && r.ok) setDivContent(r.data);
    });
    return () => {
      alive = false;
    };
  }, [params.key]);

  // Class list for the coaching batch cards — from the admin
  // (/class-customize) via the public API, grouped by each class's
  // `group` field. Null = the API returned nothing, so the hardcoded
  // batch cards below are shown instead. A class added later from the
  // admin appears here automatically.
  const [classList, setClassList] = useState<PublicClassDetail[] | null>(null);
  useEffect(() => {
    let alive = true;
    api.publicClassDetails().then((r) => {
      if (alive) setClassList(r.ok && r.data.length ? r.data : null);
    });
    return () => {
      alive = false;
    };
  }, []);

  const instituteName = info?.instituteName || t('অনুসন্ধানী শিক্ষালয় পাবনা');
  const address = info?.address || t('শিবপুর, আটঘরিয়া, পাবনা');
  const phone = info?.phone || '০১৭৭৬-৯৯৭৬৮৮';
  const email = info?.email || 'qap2k25@gmail.com';

  const key = params.key as DivisionKey;
  const d = DIVISION_DETAILS[key];

  if (!d) {
    return (
      <div className="pub">
        <PublicTopbar instituteName={instituteName} />
        <section className="pub-section" style={{ textAlign: 'center' }}>
          <h2>{t('বিভাগ পাওয়া যায়নি।')}</h2>
          <p>
            <Link href="/">{t('← প্রথম পাতায় ফিরুন')}</Link>
          </p>
        </section>
        <PublicFooter instituteName={instituteName} phone={phone} email={email} address={address} />
      </div>
    );
  }

  const others = DIVISION_ORDER.filter((k) => k !== d.key && divisionSwitches[k] !== false);

  // Steps to show: the admin's steps when the API returned any, otherwise
  // the hardcoded steps ("title — description", flowing text, no numbers).
  const stepsToShow =
    admSteps && admSteps.length
      ? admSteps
      : d.steps.map((s) => `${s.title} — ${s.text}`);

  // Division content: the admin's values when the API returned any,
  // otherwise the hardcoded values from divisions.ts. An empty admin
  // field falls back to the hardcoded one too.
  const dcInfo = divContent?.info ?? null;
  const divName = dcInfo?.name || d.name;
  const divImg = dcInfo?.img || d.img;
  const divAbout = dcInfo?.about || d.about;
  const divDates = dcInfo?.dates || d.dates;
  const divSchedule = dcInfo?.schedule || d.schedule;
  const docsToShow =
    divContent && divContent.docs.length ? divContent.docs.map((x) => x.text) : d.docs;
  const coursesToShow =
    divContent && divContent.courses.length
      ? divContent.courses.map((c) => ({ name: c.name, detail: c.detail, fee: c.fee || undefined }))
      : d.courses;
  const featuresToShow =
    divContent && divContent.features.length
      ? divContent.features.map((f) => ({ title: f.title || undefined, text: f.text }))
      : d.features;

  // Tapping a class pill opens that class's detail page (/class/[key]) —
  // the 10 Minute School course-page flow (banner, fee, "ভর্তি হোন",
  // "এই ক্লাসে যা থাকছে"). Each class page shows that class's full
  // routine table at the bottom (2026-12-08); this page has no routine
  // section anymore.
  const courseFor = (clsEn: string) => coursesToShow.find((c) => COACHING_EN[c.name] === clsEn);
  const batchPills = (keys: string[]) =>
    keys.map((k) => {
      const c = courseFor(k);
      if (!c) return null;
      return (
        <Link key={k} href={`/class/${k.toLowerCase()}`} className="batch-pill">
          <span>{c.name}</span>
          <span className="batch-chev" aria-hidden="true">
            {icChevron}
          </span>
        </Link>
      );
    });

  // Dynamic batch groups from the class API (grouped by each class's
  // `group` field, in admin order). Null when the API returned nothing —
  // the hardcoded cards below are the fallback. A class added later from
  // /class-customize lands in its group automatically.
  const dynamicGroups = (() => {
    if (!classList || classList.length === 0) return null;
    const map = new Map<string, PublicClassDetail[]>();
    classList
      .filter((c) => c.active !== false)
      .forEach((c) => {
        const g = c.group?.trim() || GROUP_FALLBACK[c.key] || 'ক্লাস';
        const arr = map.get(g) || [];
        arr.push(c);
        map.set(g, arr);
      });
    return [...map.entries()].map(([name, items]) => ({ name, items }));
  })();
  const allDynamicClasses = dynamicGroups ? dynamicGroups.flatMap((g) => g.items) : [];
  const batchSubLine =
    allDynamicClasses.length > 1
      ? `${allDynamicClasses[0].name} থেকে ${allDynamicClasses[allDynamicClasses.length - 1].name} পর্যন্ত`
      : t('পঞ্চম শ্রেণি থেকে দশম শ্রেণি পর্যন্ত');

  return (
    <div className="pub">
      <PublicTopbar instituteName={instituteName} />

      {/* Admission banner — same red strip as the homepage, directly below
          the navigation bar and above the division photo header. */}
      <PublicAdmissionBanner />

      {/* Banner — photo only, no overlaid text on any division
          (2026-12-08): coaching shows its designed banners (mobile v8 /
          desktop v2, already carrying the name, tagline and badge);
          madrasa / quran / computer show their photo alone, with no
          badge, title or description over it. */}
      <section className="div-banner">
        {d.key === 'coaching' ? (
          <picture>
            <source media="(max-width: 767px)" srcSet="/divisions/coaching-banner-mobile.png" />
            <img src="/divisions/coaching-banner-desktop.png" alt={divName} />
          </picture>
        ) : (
          <img src={divImg} alt={divName} />
        )}
      </section>

      <div className="div-back">
        <Link href="/">{t('← প্রথম পাতায় ফিরুন')}</Link>
        <span> • </span>
        <Link href="/#divisions">{t('সব বিভাগ')}</Link>
      </div>

      <section className="pub-section div-detail">
        <p className="div-about">{divAbout}</p>

        {/* ভর্তির তথ্য — আপাতত আদর্শ কোচিং বিভাগে লুকানো (2026-12-07);
            কোড ও ডেটা অপরিবর্তিত আছে, শর্ত তুলে দিলেই আবার দেখা যাবে। */}
        {d.key !== 'coaching' && (
          <>
            <h2>{t('ভর্তির তথ্য')}</h2>
            <div className="div-card">
              <h3>{t('প্রয়োজনীয় কাগজপত্র')}</h3>
              <ul className="div-list">
                {docsToShow.map((doc, i) => (
                  <li key={i}>{doc}</li>
                ))}
              </ul>
              <p className="muted">{t('ভর্তির তারিখ')}: {divDates}</p>
            </div>
          </>
        )}

      </section>

      {/* ভর্তি প্রক্রিয়া — আপাতত আদর্শ কোচিং বিভাগে লুকানো (2026-12-07);
          কোড ও ডেটা অপরিবর্তিত আছে, শর্ত তুলে দিলেই আবার দেখা যাবে।
          dark navy card like the ভর্তির তথ্য card above: white heading on
          the dark page, one navy rounded card; each step is a white circled
          checkmark + flowing regular white text. No numbers, no bold titles.
          Steps come from the admin (/admission-steps); with no rows for this
          division the hardcoded steps from divisions.ts are shown. */}
      {d.key !== 'coaching' && (
        <section className="adm-steps-band" aria-label={t('ভর্তি প্রক্রিয়া')}>
          <div className="adm-steps-inner">
            <h2 className="adm-steps-title">{t('ভর্তি প্রক্রিয়া')}</h2>
            <div className="adm-steps-card">
              {stepsToShow.map((text, i) => (
                <div className="adm-step" key={i}>
                  <span className="adm-check" aria-hidden="true">
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                      <polyline points="20 6 9 17 4 12" />
                    </svg>
                  </span>
                  <span className="adm-step-text">{text}</span>
                </div>
              ))}
            </div>
          </div>
        </section>
      )}

      <section className="pub-section div-detail">
        <h2>{t('কোর্স ও শ্রেণি')}</h2>
        {d.key === 'coaching' ? (
          dynamicGroups ? (
            <div className="batch-wrap">
              <p className="batch-sub">{batchSubLine}</p>
              <div className="batch-cards">
                {dynamicGroups.map((g, gi) => (
                  <div key={g.name} className={`batch-card ${gi % 2 === 0 ? 'batch-green' : 'batch-gold'}`}>
                    <h3 className="batch-title">{g.name}</h3>
                    {g.items.length > 1 && (
                      <p className="batch-sub2">
                        {g.items[0].name} – {g.items[g.items.length - 1].name}
                      </p>
                    )}
                    <p className="batch-fee">
                      {t('মাসিক বেতন')} {feeRangeNum(g.items.map((c) => c.fee))}
                    </p>
                    <div className="batch-pills">
                      {g.items.map((c) => (
                        <Link key={c.key} href={`/class/${c.key}`} className="batch-pill">
                          <span>{c.name}</span>
                          <span className="batch-chev" aria-hidden="true">
                            {icChevron}
                          </span>
                        </Link>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ) : (
            <div className="batch-wrap">
              <p className="batch-sub">{t('পঞ্চম শ্রেণি থেকে দশম শ্রেণি পর্যন্ত')}</p>
              <div className="batch-cards">
                <div className="batch-card batch-green">
                  <h3 className="batch-title">{t('ক্লাস ৫-৮')}</h3>
                  <p className="batch-fee">
                    {t('মাসিক বেতন')} {feeRange(BATCH_A.map((k) => courseFor(k)?.fee))}
                  </p>
                  <div className="batch-pills">{batchPills(BATCH_A)}</div>
                </div>
                <div className="batch-card batch-gold">
                  <h3 className="batch-title">{t('এসএসসি')}</h3>
                  <p className="batch-sub2">{t('নবম–দশম শ্রেণি')}</p>
                  <p className="batch-fee">
                    {t('মাসিক বেতন')} {feeRange(BATCH_B.map((k) => courseFor(k)?.fee))}
                  </p>
                  <div className="batch-pills">{batchPills(BATCH_B)}</div>
                </div>
              </div>
            </div>
          )
        ) : (
          <div className="div-course-grid">
            {coursesToShow.map((c, i) => (
              <div className="div-course-card" key={i}>
                <b>{c.name}</b>
                <p>{c.detail}</p>
                {c.fee && (
                  <span className="div-course-fee">
                    {t('মাসিক ফি')}: {c.fee}
                  </span>
                )}
              </div>
            ))}
          </div>
        )}
        {d.key !== 'coaching' && (
          <p className="muted">{t('মাসিক ফি')}: {t('বিস্তারিত জানতে অফিসে যোগাযোগ করুন।')}</p>
        )}

        {featuresToShow && (
          <>
            <h2>{t('আমাদের বৈশিষ্ট্য')}</h2>
            <div className="feat-list">
              {featuresToShow.map((f, i) => (
                <div className="feat-item" key={i}>
                  <span className="feat-link-ic" aria-hidden="true">{icExternalLink}</span>
                  <p>
                    {f.title ? <b>{t(f.title)}</b> : null}
                    {f.title ? ' — ' : null}
                    {t(f.text)}
                  </p>
                </div>
              ))}
            </div>
          </>
        )}

        <h2>{t('ক্লাসের সময়')}</h2>
        <div className="div-card">
          <p>{divSchedule}</p>
        </div>

        {d.key === 'coaching' && <PublicTeachers />}

        <div className="div-cta">
          <b>{t('ভর্তি হতে যোগাযোগ করুন')}</b>
          <a className="pub-hero-cta-call" href="tel:01776997688">
            {t('কল করুন')} — {phone}
          </a>
          <p className="muted">
            {t('ঠিকানা')}: {address} • {t('ইমেইল')}: {email}
          </p>
        </div>

        {others.length > 0 && <h2>{t('অন্যান্য বিভাগ')}</h2>}
        <div className="div-other-grid">
          {others.map((k) => {
            const o = DIVISION_DETAILS[k];
            return (
              <Link key={k} href={`/division/${k}`} className={`div-block ${o.cls} div-other`}>
                <img className="div-photo" src={o.img} alt={o.name} loading="lazy" />
                <div className="div-name">{o.name}</div>
                <div className="div-sub">{o.sub}</div>
              </Link>
            );
          })}
        </div>
      </section>

      <PublicFooter instituteName={instituteName} phone={phone} email={email} address={address} />
    </div>
  );
}

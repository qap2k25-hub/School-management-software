'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { api, type PublicClassDetail, type PublicDirector, type PublicDivisionContent, type PublicInfo } from '@/lib/api';
import { useLang } from '@/lib/i18n';
import { money, telHref } from '@/lib/utils';
import { DIVISION_CLS, DIVISION_ORDER, type DivisionKey } from '@/lib/divisions';
import { PublicFooter, PublicTopbar } from '@/components/PublicChrome';
import PublicAdmissionBanner from '@/components/PublicAdmissionBanner';
import PublicTeachers from '@/components/PublicTeachers';
import { useDivisionSwitches } from '@/lib/divisionSwitches';
import { DesignedBanner, divisionBannerDesign, principalPerson } from '@/components/DesignedBanner';
import {
  EventsSection,
  GuardiansSection,
  LocationSection,
  StudentsSection,
} from '@/components/SharedHomeSections';
import VideoGallerySection from '@/components/VideoGallerySection';
import '@/components/batch10.css';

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

// Fee range of a batch group, from numeric monthly fees: a single fee
// when all are equal, otherwise a range.
const feeRangeNum = (fees: number[]): string => {
  if (fees.length === 0) return '';
  const min = Math.min(...fees);
  const max = Math.max(...fees);
  return min === max ? money(min) : money(min) + ' – ' + money(max);
};

// Public division detail page — opened by tapping a division card on the
// homepage or a name in the "বিভাগ" nav dropdown. Renders bare (no admin
// Shell) via AppFrame, with the same public header/footer as the homepage.
// All content comes only from the database (the admin edits it from
// /division-customize and /admission-steps) — no code fallback
// (2026-12-13): while it loads a skeleton shows, and a section with no
// rows is hidden.
export default function DivisionDetailPage({ params }: { params: { key: string } }) {
  const { t } = useLang();
  const router = useRouter();
  const key = params.key as DivisionKey;
  const knownKey = DIVISION_ORDER.includes(key);
  // Owner-panel division switches: an OFF division's public page
  // redirects home once the switches have loaded. Fail-open — if the
  // fetch never succeeds the page renders as before.
  const { switches: divisionSwitches, loaded: divisionSwitchesLoaded } = useDivisionSwitches();
  useEffect(() => {
    if (!divisionSwitchesLoaded) return;
    if (knownKey && divisionSwitches[key] === false) router.replace('/');
  }, [divisionSwitchesLoaded, divisionSwitches, key, knownKey, router]);
  const [info, setInfo] = useState<PublicInfo | null>(null);

  useEffect(() => {
    api.publicInfo().then((r) => {
      if (r.ok) setInfo(r.data);
    });
  }, []);

  // Directors — principal photo/role fallback for the designed
  // division banner (name/title themselves come from Settings fields
  // in publicInfo; see DesignedBanner.principalPerson).
  const [directors, setDirectors] = useState<PublicDirector[]>([]);
  useEffect(() => {
    let alive = true;
    api.publicDirectors().then((r) => {
      if (alive && r.ok) setDirectors(r.data);
    });
    return () => {
      alive = false;
    };
  }, []);

  // Admission steps ("ভর্তি প্রক্রিয়া") — from the admin (/admission-steps)
  // via the public API. Null while loading; an empty list hides the
  // section.
  const [admSteps, setAdmSteps] = useState<string[] | null>(null);
  useEffect(() => {
    let alive = true;
    api.publicAdmissionSteps(params.key).then((r) => {
      if (alive) setAdmSteps(r.ok ? r.data.map((s) => s.text) : []);
    });
    return () => {
      alive = false;
    };
  }, [params.key]);

  // Division content (info, docs, courses, features, plus every
  // division's info row for the "অন্যান্য বিভাগ" cards) — from the admin
  // (/division-customize) via the public API. Null while loading.
  const [divContent, setDivContent] = useState<PublicDivisionContent | null>(null);
  const [divLoaded, setDivLoaded] = useState(false);
  useEffect(() => {
    let alive = true;
    api.publicDivisionContent(params.key).then((r) => {
      if (!alive) return;
      if (r.ok) setDivContent(r.data);
      setDivLoaded(true);
    });
    return () => {
      alive = false;
    };
  }, [params.key]);

  // Class list for the coaching batch cards — from the admin
  // (/class-customize) via the public API, grouped by each class's
  // `group` field. Null while loading; an empty list hides the cards. A
  // class added later from the admin appears here automatically.
  const [classList, setClassList] = useState<PublicClassDetail[] | null>(null);
  useEffect(() => {
    let alive = true;
    api.publicClassDetails().then((r) => {
      if (alive) setClassList(r.ok ? r.data : []);
    });
    return () => {
      alive = false;
    };
  }, []);

  const instituteName = info?.instituteName || '—';
  const address = info?.address || '—';
  const phone = info?.phone || '—';
  const email = info?.email || '—';

  if (!knownKey) {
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

  const dcInfo = divContent?.info ?? null;
  const divName = dcInfo?.name || '';
  const divAbout = dcInfo?.about || '';
  const divDates = dcInfo?.dates || '';
  const divSchedule = dcInfo?.schedule || '';
  // Banner photo: the division's bannerImg from the DB, else its card
  // img, else no banner section. A "...-desktop.png" bannerImg pairs
  // with a "...-mobile.png" file for small screens (the coaching
  // designed banner); any other value is shown as-is at every width.
  const bannerImg = dcInfo?.bannerImg || dcInfo?.img || '';
  const bannerMobile = /-desktop(\.[a-z0-9]+)$/i.test(bannerImg)
    ? bannerImg.replace(/-desktop(\.[a-z0-9]+)$/i, '-mobile$1')
    : '';
  // Designed banner card (approved v7 academic/kitab green, v3
  // nazera/hifz purple, 2026-12-21): only when the division key AND
  // its DB name match the design — every other division/institution
  // keeps the DB banner image above. Principal photo/name/title from
  // the DB (Settings + teacher/director record); the mockup's own
  // name/title is the fallback only here, when the DB fields are empty.
  const designedBanner = divisionBannerDesign(key, divName);
  const bannerPerson = designedBanner ? principalPerson(info, directors, true) : null;
  const docsToShow = divContent ? divContent.docs.map((x) => x.text) : [];
  const coursesToShow = divContent
    ? divContent.courses.map((c) => ({ name: c.name, detail: c.detail, fee: c.fee || undefined }))
    : [];
  const featuresToShow = divContent
    ? divContent.features.map((f) => ({ title: f.title || undefined, text: f.text }))
    : [];

  // Other divisions' cards — name/sub/img from their DB info rows,
  // filtered by the owner switches. A division with no info row (or no
  // name) gets no card.
  const infosByKey = new Map((divContent?.infos || []).map((r) => [r.division, r]));
  const others = DIVISION_ORDER.filter(
    (k) => k !== key && divisionSwitches[k] !== false && infosByKey.get(k)?.name,
  );

  // Dynamic batch groups from the class API (grouped by each class's
  // `group` field, in admin order). A class with no group saved lands in
  // a plain "ক্লাস" group; a class added later from /class-customize
  // appears here automatically.
  const dynamicGroups = (() => {
    if (!classList || classList.length === 0) return null;
    const map = new Map<string, PublicClassDetail[]>();
    classList
      .filter((c) => c.active !== false)
      .forEach((c) => {
        const g = c.group?.trim() || t('ক্লাস');
        const arr = map.get(g) || [];
        arr.push(c);
        map.set(g, arr);
      });
    return [...map.entries()].map(([name, items]) => ({ name, items }));
  })();

  // Madrasa (academic/kitab) division "কোর্স ও শ্রেণি" level cards
  // (approved mockup division-class-boxes-v6, 2026-12-21): gradient
  // cards per level with pill class buttons, data from the admin class
  // list (/class-customize). The level name is the class's `group`
  // field when the admin has set one; classes with no group (or the old
  // coaching batch names from demo seeding) fall into the default
  // levels by class key, at most four classes per card (v6 premium
  // mockup) — ক্লাস প্লে–২, ক্লাস ৩–৬, ক্লাস ৭–১০, উচ্চ স্তর
  // (anything above, e.g. আলিম/দাওরায়ে হাদিস added later). So the
  // admin can rename levels, move a class to another level, add/remove
  // classes (e.g. start from Class One) and set fees — all from the
  // admin, no code change.
  const LEGACY_BATCH_GROUPS = ['ক্লাস ৫-৮', 'এসএসসি'];
  const defaultLevel = (classKey: string): string => {
    if (['play', 'nursery', 'one', 'two'].includes(classKey)) return t('ক্লাস প্লে–২');
    if (['three', 'four', 'five', 'six'].includes(classKey)) return t('ক্লাস ৩–৬');
    if (['seven', 'eight', 'nine', 'ten'].includes(classKey)) return t('ক্লাস ৭–১০');
    return t('উচ্চ স্তর');
  };
  const madrasaGroups = (() => {
    if (key !== 'madrasa' || !classList || classList.length === 0) return null;
    const map = new Map<string, PublicClassDetail[]>();
    classList
      .filter((c) => c.active !== false)
      .forEach((c) => {
        const g = c.group?.trim();
        const level = g && !LEGACY_BATCH_GROUPS.includes(g) ? g : defaultLevel(c.key);
        const arr = map.get(level) || [];
        arr.push(c);
        map.set(level, arr);
      });
    // At most four classes per card (v6): a larger admin group is
    // split into consecutive cards of four, keeping its name.
    const groups = [...map.entries()].flatMap(([name, items]) => {
      const chunks: { name: string; items: PublicClassDetail[] }[] = [];
      for (let i = 0; i < items.length; i += 4)
        chunks.push({ name, items: items.slice(i, i + 4) });
      return chunks;
    });
    return groups.length > 0 ? groups : null;
  })();
  // Pill label: mockup shows প্লে/নার্সারি without the শ্রেণি suffix.
  const pillName = (c: PublicClassDetail): string =>
    c.key === 'play' || c.key === 'nursery' ? c.name.replace(/\s*শ্রেণি$/, '') : c.name;

  // Slim class-group cards (division-page-section-order-v6): the
  // admin-built classGroupCards from divContent when present (name,
  // subtitle/range, colour/gradient, classKeys in card order, fee
  // text), else the existing groups above (madrasa levels / coaching
  // batches), else the division's course rows as plain cards.
  interface SlimItem { key: string; name: string }
  interface SlimGroup {
    name: string;
    range: string;
    feeText: string;
    background?: string;
    items: SlimItem[];
  }
  const classByKey = new Map((classList || []).map((c) => [c.key, c]));
  const groupCards = (divContent?.classGroupCards || [])
    .filter((c) => c.active !== false)
    .sort((a, b) => (a.sortOrder || 0) - (b.sortOrder || 0));
  const slimGroups: SlimGroup[] | null = (() => {
    if (groupCards.length) {
      return groupCards.map((card) => {
        const items = (card.classKeys || []).map((k) => ({
          key: k,
          name: classByKey.get(k)?.name || k,
        }));
        const fees = (card.classKeys || [])
          .map((k) => classByKey.get(k)?.fee || 0)
          .filter((f) => f > 0);
        return {
          name: card.name || card.title || '',
          range:
            card.subtitle ||
            card.sub ||
            (items.length > 1 ? `${items[0].name} – ${items[items.length - 1].name}` : ''),
          feeText: card.fee
            ? `${t('মাসিক বেতন')} ${card.fee}`
            : fees.length
              ? `${t('মাসিক বেতন')} ${feeRangeNum(fees)}`
              : '',
          background: card.gradient || card.color || undefined,
          items,
        };
      });
    }
    const existing = key === 'coaching' ? dynamicGroups : madrasaGroups;
    if (existing) {
      return existing.map((g) => {
        const fees = g.items.map((c) => c.fee).filter((f) => f > 0);
        return {
          name: g.name,
          range:
            g.items.length > 1
              ? `${g.items[0].name} – ${g.items[g.items.length - 1].name}`
              : '',
          feeText: fees.length ? `${t('মাসিক বেতন')} ${feeRangeNum(fees)}` : '',
          items: g.items.map((c) => ({ key: c.key, name: pillName(c) })),
        };
      });
    }
    if (coursesToShow.length) {
      return coursesToShow.map((c) => ({
        name: c.name,
        range: c.detail || '',
        feeText: c.fee ? `${t('মাসিক ফি')}: ${c.fee}` : '',
        items: [],
      }));
    }
    return null;
  })();
  const slimClasses = slimGroups ? slimGroups.flatMap((g) => g.items) : [];
  const slimSubLine =
    slimClasses.length > 1
      ? `${slimClasses[0].name} থেকে ${slimClasses[slimClasses.length - 1].name} পর্যন্ত`
      : '';
  const classesLoading =
    !groupCards.length && (key === 'coaching' || key === 'madrasa') && classList === null;

  const loading = !divLoaded;

  return (
    <div className="pub">
      <PublicTopbar instituteName={instituteName} />

      {/* Admission banner — same red strip as the homepage, directly below
          the navigation bar and above the division photo header. */}
      <PublicAdmissionBanner />

      {/* Banner — photo only, no overlaid text on any division
          (2026-12-08). The photo is the division's bannerImg (else its
          card img) from the DB; with neither set, no banner shows. A
          designed desktop/mobile pair keeps the cropped photo band; a
          single uploaded/demo banner card shows in full (height auto)
          so its text is never clipped at any width. */}
      {loading ? (
        <section className="pub-section" aria-busy="true" aria-label={t('লোড হচ্ছে…')}>
          <span className="skel skel-banner" />
        </section>
      ) : designedBanner ? (
        <section className="div-designed-banner">
          <DesignedBanner design={designedBanner} person={bannerPerson} />
        </section>
      ) : bannerImg ? (
        <section className={bannerMobile ? 'div-banner' : 'div-banner div-banner-full'}>
          {bannerMobile ? (
            <picture>
              <source media="(max-width: 767px)" srcSet={bannerMobile} />
              <img src={bannerImg} alt={divName} />
            </picture>
          ) : (
            <img src={bannerImg} alt={divName} />
          )}
        </section>
      ) : null}

      <div className="div-back">
        <Link href="/">{t('← প্রথম পাতায় ফিরুন')}</Link>
        <span> • </span>
        <Link href="/#divisions">{t('সব বিভাগ')}</Link>
      </div>

      {/* Section order (approved division-page-section-order-v6,
          2026-12-22): intro -> slim class-group cards -> features
          ticklist -> admission info -> shared homepage sections
          (events, video, guardians, students, location). */}
      <section className="pub-section div-detail dv-sec">
        {loading ? (
          <div aria-busy="true" aria-label={t('লোড হচ্ছে…')}>
            <span className="skel skel-line" />
            <span className="skel skel-line" style={{ width: '80%' }} />
            <span className="skel skel-title" />
            <div className="skel-row">
              <span className="skel skel-card" />
              <span className="skel skel-card" />
            </div>
          </div>
        ) : (
          <>
            {divAbout && <p className="div-about dv-about">{divAbout}</p>}

            {/* কোর্স ও শ্রেণি — slim gradient group cards */}
            {classesLoading ? (
              <div aria-busy="true" aria-label={t('লোড হচ্ছে…')}>
                <span className="skel skel-title" />
                <div className="skel-row">
                  <span className="skel skel-card" />
                  <span className="skel skel-card" />
                </div>
              </div>
            ) : slimGroups ? (
              <div className="dv-classes">
                <h2 className="dv-h2">{t('কোর্স ও শ্রেণি')}</h2>
                <div className="dv-outer">
                  {slimSubLine && <p className="dv-sub">{slimSubLine}</p>}
                  <div className="dv-cards">
                    {slimGroups.map((g, gi) => (
                      <div
                        key={`${g.name}-${gi}`}
                        className={`dv-card dv-c${(gi % 4) + 1}`}
                        style={g.background ? { background: g.background } : undefined}
                      >
                        <h3 className="dv-card-title">{g.name}</h3>
                        {g.range && <p className="dv-range">{g.range}</p>}
                        {g.feeText && <p className="dv-fee">{g.feeText}</p>}
                        {g.items.length > 0 && (
                          <div className="dv-pills">
                            {g.items.map((c, ci) => (
                              <Link
                                key={c.key}
                                href={`/class/${c.key}`}
                                className={`dv-pill${g.items.length % 2 === 1 && ci === g.items.length - 1 ? ' dv-pill-wide' : ''}`}
                              >
                                <span>{c.name}</span>
                                <span className="dv-chev" aria-hidden="true">
                                  {icChevron}
                                </span>
                              </Link>
                            ))}
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            ) : null}

            {/* আমাদের বৈশিষ্ট্য — ticklist (division-features-ticklist-v4) */}
            {featuresToShow.length > 0 && (
              <div className="dv-features">
                <h2 className="dv-h2">{t('আমাদের বৈশিষ্ট্য')}</h2>
                <ul className="dv-tick-list">
                  {featuresToShow.map((f, i) => (
                    <li key={i}>
                      <span className="dv-tick-ic" aria-hidden="true">{icExternalLink}</span>
                      <span>
                        {f.title ? <b>{t(f.title)}</b> : null}
                        {f.title ? ' — ' : null}
                        {t(f.text)}
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {/* ভর্তির তথ্য — after features. আপাতত আদর্শ কোচিং বিভাগে
                লুকানো (2026-12-07); কোড ও ডেটা অপরিবর্তিত আছে, শর্ত
                তুলে দিলেই আবার দেখা যাবে। Docs, dates and the admission
                steps share the one navy card. */}
            {key !== 'coaching' &&
              (docsToShow.length > 0 || divDates || (admSteps && admSteps.length > 0)) && (
                <div className="dv-admission">
                  <h2 className="dv-h2">{t('ভর্তির তথ্য')}</h2>
                  <div className="dv-adm-card">
                    {docsToShow.length > 0 && (
                      <>
                        <h3>{t('প্রয়োজনীয় কাগজপত্র')}</h3>
                        <ul className="dv-adm-list">
                          {docsToShow.map((doc, i) => (
                            <li key={i}>{doc}</li>
                          ))}
                        </ul>
                      </>
                    )}
                    {divDates && (
                      <p className="dv-adm-dates">
                        {t('ভর্তির তারিখ')}: {divDates}
                      </p>
                    )}
                    {admSteps && admSteps.length > 0 && (
                      <>
                        <h3 className="dv-adm-steps-h">{t('ভর্তি প্রক্রিয়া')}</h3>
                        <div className="dv-adm-steps">
                          {admSteps.map((text, i) => (
                            <div className="dv-adm-step" key={i}>
                              <span className="dv-adm-check" aria-hidden="true">
                                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                                  <polyline points="20 6 9 17 4 12" />
                                </svg>
                              </span>
                              <span>{text}</span>
                            </div>
                          ))}
                        </div>
                      </>
                    )}
                  </div>
                </div>
              )}

            {divSchedule && (
              <div className="dv-schedule">
                <h2 className="dv-h2">{t('ক্লাসের সময়')}</h2>
                <div className="div-card">
                  <p>{divSchedule}</p>
                </div>
              </div>
            )}

            {key === 'coaching' && <PublicTeachers />}
          </>
        )}
      </section>

      {/* Shared homepage sections, in homepage order: events, video,
          guardians, students, location. Each hides itself when its
          DB data is empty. */}
      <div className="dv-shared">
        <EventsSection />
        <VideoGallerySection variant="green" />
        <GuardiansSection />
        <StudentsSection />
        <LocationSection />
      </div>

      <section className="pub-section div-detail dv-sec">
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
            <h2>{t('অন্যান্য বিভাগ')}</h2>
            <div className="div-other-grid">
              {others.map((k) => {
                const o = infosByKey.get(k)!;
                return (
                  <Link key={k} href={`/division/${k}`} className={`div-block ${DIVISION_CLS[k]} div-other`}>
                    {o.img ? <img className="div-photo" src={o.img} alt={o.name} loading="lazy" /> : null}
                    <div className="div-name">{o.name}</div>
                    <div className="div-sub">{o.sub}</div>
                  </Link>
                );
              })}
            </div>
          </>
        )}
      </section>

      <PublicFooter instituteName={instituteName} phone={phone} email={email} address={address} />
    </div>
  );
}

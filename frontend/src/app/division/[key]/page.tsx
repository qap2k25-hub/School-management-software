'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { api, type PublicInfo } from '@/lib/api';
import { useLang } from '@/lib/i18n';
import { DIVISION_DETAILS, DIVISION_ORDER, type DivisionKey } from '@/lib/divisions';
import { PublicFooter, PublicTopbar } from '@/components/PublicChrome';
import PublicRoutine from '@/components/PublicRoutine';
import PublicTeachers from '@/components/PublicTeachers';

// Book icon — same as the homepage class cards.
const icBook = (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M12 6.5C10.5 4.8 8 4 4.5 4v13c3.5 0 6 .8 7.5 2.5C13.5 17.8 16 17 19.5 17V4c-3.5 0-6 .8-7.5 2.5z" />
    <path d="M12 6.5v13" />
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

// Public division detail page — opened by tapping a division card on the
// homepage or a name in the "বিভাগ" nav dropdown. Renders bare (no admin
// Shell) via AppFrame, with the same public header/footer as the homepage.
export default function DivisionDetailPage({ params }: { params: { key: string } }) {
  const { t } = useLang();
  const [info, setInfo] = useState<PublicInfo | null>(null);

  useEffect(() => {
    api.publicInfo().then((r) => {
      if (r.ok) setInfo(r.data);
    });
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

  const others = DIVISION_ORDER.filter((k) => k !== d.key);

  return (
    <div className="pub">
      <PublicTopbar instituteName={instituteName} />

      {/* Banner — division photo with the name overlaid. */}
      <section className="div-banner">
        <img src={d.img} alt={d.name} />
        <div className="div-banner-shade" />
        <div className="div-banner-text">
          <span className="div-banner-badge">{t('ভর্তি চলছে')}</span>
          <h1>
            {d.name} {d.sub}
          </h1>
          <p>{d.tagline}</p>
        </div>
      </section>

      <div className="div-back">
        <Link href="/">{t('← প্রথম পাতায় ফিরুন')}</Link>
        <span> • </span>
        <Link href="/#divisions">{t('সব বিভাগ')}</Link>
      </div>

      <section className="pub-section div-detail">
        <p className="div-about">{d.about}</p>

        <h2>{t('ভর্তির তথ্য')}</h2>
        <div className="div-card">
          <h3>{t('প্রয়োজনীয় কাগজপত্র')}</h3>
          <ul className="div-list">
            {d.docs.map((doc, i) => (
              <li key={i}>{doc}</li>
            ))}
          </ul>
          <p className="muted">{t('ভর্তির তারিখ')}: {d.dates}</p>
        </div>

        <h2>{t('ভর্তি প্রক্রিয়া')}</h2>
        <ol className="div-steps">
          {d.steps.map((s, i) => (
            <li key={i}>
              <b>
                {i + 1}. {s.title}
              </b>
              <span>{s.text}</span>
            </li>
          ))}
        </ol>

        <h2>{t('কোর্স ও শ্রেণি')}</h2>
        {d.key === 'coaching' ? (
          <div className="class-grid">
            {d.courses.map((c, i) => (
              <div className={`class-card cc-${i}`} key={i}>
                <span className="class-ic" aria-hidden="true">{icBook}</span>
                <span className="class-name">{c.name}</span>
                <span className="class-en">{COACHING_EN[c.name] || ''}</span>
                {c.fee && (
                  <span className="class-fee">
                    {c.fee} <small>/ {t('প্রতি মাসে')}</small>
                  </span>
                )}
              </div>
            ))}
          </div>
        ) : (
          <div className="div-course-grid">
            {d.courses.map((c, i) => (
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

        {d.features && (
          <>
            <h2>{t('আমাদের বৈশিষ্ট্য')}</h2>
            <div className="feat-list">
              {d.features.map((f, i) => (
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
          <p>{d.schedule}</p>
        </div>

        {d.key === 'coaching' && <PublicRoutine />}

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

        <h2>{t('অন্যান্য বিভাগ')}</h2>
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

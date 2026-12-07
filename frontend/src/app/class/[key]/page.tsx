'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { api, type PublicClassDetail, type PublicInfo } from '@/lib/api';
import { useLang } from '@/lib/i18n';
import { CLASS_DETAILS, CLASS_KEYS, type ClassKey } from '@/lib/classes';
import { money } from '@/lib/utils';
import { PublicFooter, PublicTopbar } from '@/components/PublicChrome';
import PublicAdmissionBanner from '@/components/PublicAdmissionBanner';

// Public class detail page — opened by tapping a class pill on the
// coaching division page (or a class link anywhere else). Modelled on
// the 10 Minute School course page flow the user approved (banner →
// title → description → fee → big CTA → "what's included" checklist →
// routine strip). Content comes from the admin (/class-customize) via
// the public API; with no rows for a class the hardcoded defaults from
// lib/classes.ts are shown instead. There is no online payment —
// "ভর্তি হোন" calls the office, which is how enrolment happens.
export default function ClassDetailPage({ params }: { params: { key: string } }) {
  const { t } = useLang();
  const [info, setInfo] = useState<PublicInfo | null>(null);

  useEffect(() => {
    api.publicInfo().then((r) => {
      if (r.ok) setInfo(r.data);
    });
  }, []);

  const [detail, setDetail] = useState<PublicClassDetail | null>(null);
  useEffect(() => {
    let alive = true;
    api.publicClassDetails(params.key).then((r) => {
      if (alive && r.ok && r.data.length) setDetail(r.data[0]);
    });
    return () => {
      alive = false;
    };
  }, [params.key]);

  const instituteName = info?.instituteName || t('অনুসন্ধানী শিক্ষালয় পাবনা');
  const address = info?.address || t('শিবপুর, আটঘরিয়া, পাবনা');
  const phone = info?.phone || '০১৭৭৬-৯৯৭৬৮৮';
  const email = info?.email || 'qap2k25@gmail.com';

  const key = params.key as ClassKey;
  const fallback = CLASS_DETAILS[key];

  if (!fallback) {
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
  const name = detail?.name || fallback.name;
  const subjects = detail?.subjects || fallback.subjects;
  const description = detail?.description || fallback.description;
  const fee = detail ? detail.fee : fallback.fee;
  const featuresToShow =
    detail && detail.features.length
      ? detail.features.map((f) => f.text)
      : fallback.features;
  const others = CLASS_KEYS.filter((k) => k !== key);

  return (
    <div className="pub">
      <PublicTopbar instituteName={instituteName} />

      <PublicAdmissionBanner />

      <div className="div-back">
        <Link href="/division/coaching">{t('← সব ক্লাস')}</Link>
        <span> • </span>
        <Link href="/">{t('প্রথম পাতা')}</Link>
      </div>

      <section className="pub-section cls-detail">
        {/* Banner — navy→green gradient like the batch cards, gold badge,
            big class name, subjects subtitle (approved demo). */}
        <div className="cls-banner">
          <span className="cls-badge">{name}</span>
          <h1>{name}</h1>
          <p>{subjects}</p>
        </div>

        <h2 className="cls-title">
          {name} — {subjects}
        </h2>
        <p className="cls-desc">{description}</p>

        <p className="cls-fee">
          {t('মাসিক বেতন')} <b>{money(fee)}</b>
        </p>

        <div className="cls-cta">
          <a className="cls-cta-enroll" href="tel:01776997688">
            {t('ভর্তি হোন')}
          </a>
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

        <h2>{t('ক্লাসের রুটিন')}</h2>
        <div className="cls-routine">
          <p>
            <span className="cls-dot" aria-hidden="true" />
            {t('সকাল ৭:১০ – ৯:১০')}
          </p>
          <p>
            <span className="cls-dot" aria-hidden="true" />
            {t('রবিবার ছুটি')}
          </p>
          <p>
            <span className="cls-dot" aria-hidden="true" />
            {t('সোমবার পরীক্ষা')}
          </p>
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
          {others.map((k) => {
            const o = CLASS_DETAILS[k];
            return (
              <Link key={k} href={`/class/${k}`} className="cls-other">
                <b>{o.name}</b>
                <span>
                  {t('মাসিক বেতন')} {money(o.fee)}
                </span>
              </Link>
            );
          })}
        </div>
      </section>

      <PublicFooter instituteName={instituteName} phone={phone} email={email} address={address} />
    </div>
  );
}

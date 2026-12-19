'use client';

import Link from 'next/link';
import InstitutionLogo from '@/components/InstitutionLogo';
import { useLang } from '@/lib/i18n';
import { toBn, waHref } from '@/lib/utils';
import { usePublicInfo } from '@/lib/usePublicInfo';
import { useDivisionSwitches } from '@/lib/divisionSwitches';
import { usePublicCoachingClasses } from '@/lib/useClasses';

// Shared public chrome for public detail pages (division pages).
// The homepage (/) keeps its own full header (search, nav dropdowns, auth)
// but uses this same PublicFooter so the footer stays identical everywhere.

export function PublicTopbar({ instituteName, instituteNameEn }: { instituteName: string; instituteNameEn?: string }) {
  const { t } = useLang();
  const info = usePublicInfo();
  const nameEn = instituteNameEn ?? info?.instituteNameEn ?? '';
  return (
    <header className="pub-topbar">
      <Link className="pub-brand" href="/">
        <InstitutionLogo />
        <span>
          <b>{instituteName}</b>
          <small>{nameEn}</small>
        </span>
      </Link>
      <div className="pub-top-actions">
        <Link className="pub-login-btn secondary" href="/">
          {t('প্রথম পাতা')}
        </Link>
        <Link className="pub-login-btn secondary" href="/student/login">
          {t('শিক্ষার্থী লগইন')}
        </Link>
        <Link className="pub-login-btn" href="/login">
          {t('লগইন')}
        </Link>
      </div>
    </header>
  );
}

export function PublicFooter({
  instituteName,
  instituteNameEn,
  phone,
  email,
  address,
}: {
  instituteName: string;
  instituteNameEn?: string;
  phone: string;
  email: string;
  address: string;
}) {
  const { t } = useLang();
  // English name + social links from DB settings; empty social links
  // hide their icon (no dead '#' links).
  const info = usePublicInfo();
  const nameEn = instituteNameEn ?? info?.instituteNameEn ?? '';
  const social = info?.social;
  const wa = waHref(phone);
  // Owner-panel division switches: the class/routine footer links point
  // at the coaching division page, so they hide when coaching is OFF.
  // Fail-open (shown) until/unless the switch fetch succeeds.
  const { switches: divisionSwitches } = useDivisionSwitches();
  // Coaching class links from the DB class list (publicInfo).
  const { classes: coachingClasses } = usePublicCoachingClasses();
  const year = toBn(new Date().getFullYear());
  return (
    <footer className="pub-footer">
      <div className="pub-footer-inner">
        <div className="pub-footer-brand">
          <InstitutionLogo />
          <b>{instituteName}</b>
          <small>{nameEn}</small>
          <div className="pub-social">
            {social?.facebook && (
            <a href={social.facebook} target="_blank" rel="noreferrer" aria-label="Facebook" title="Facebook" style={{ background: '#1877F2' }}>
              <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="#fff" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M18 2h-3a5 5 0 0 0-5 5v3H7v4h3v8h4v-8h3l1-4h-4V7a1 1 0 0 1 1-1h3z" /></svg>
            </a>
            )}
            {social?.twitter && (
            <a href={social.twitter} target="_blank" rel="noreferrer" aria-label="Twitter" title="Twitter" style={{ background: '#1DA1F2' }}>
              <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="#fff" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M23 3a10.9 10.9 0 0 1-3.14 1.53 4.48 4.48 0 0 0-7.86 3v1A10.66 10.66 0 0 1 3 4s-4 9 5 13a11.64 11.64 0 0 1-7 2c9 5 20 0 20-11.5a4.5 4.5 0 0 0-.08-.83A7.72 7.72 0 0 0 23 3z" /></svg>
            </a>
            )}
            {social?.instagram && (
            <a href={social.instagram} target="_blank" rel="noreferrer" aria-label="Instagram" title="Instagram" style={{ background: '#E1306C' }}>
              <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="#fff" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect x="2" y="2" width="20" height="20" rx="5" ry="5" /><path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z" /><line x1="17.5" y1="6.5" x2="17.51" y2="6.5" /></svg>
            </a>
            )}
            {social?.youtube && (
            <a href={social.youtube} target="_blank" rel="noreferrer" aria-label="YouTube" title="YouTube" style={{ background: '#FF0000' }}>
              <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="#fff" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M22.54 6.42a2.78 2.78 0 0 0-1.94-2C18.88 4 12 4 12 4s-6.88 0-8.6.46a2.78 2.78 0 0 0-1.94 2A29 29 0 0 0 1 11.75a29 29 0 0 0 .46 5.33A2.78 2.78 0 0 0 3.4 19c1.72.46 8.6.46 8.6.46s6.88 0 8.6-.46a2.78 2.78 0 0 0 1.94-2 29 29 0 0 0 .46-5.25 29 29 0 0 0-.46-5.33z" /><polygon points="9.75 15.02 15.5 11.75 9.75 8.48 9.75 15.02" fill="#fff" stroke="none" /></svg>
            </a>
            )}
            {social?.tiktok && (
            <a href={social.tiktok} target="_blank" rel="noreferrer" aria-label="TikTok" title="TikTok" style={{ background: '#000000', border: '1px solid rgba(255,255,255,.35)' }}>
              <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="#fff" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M9 18V5l12-2v13" /><circle cx="6" cy="18" r="3" /><circle cx="18" cy="16" r="3" /></svg>
            </a>
            )}
            {wa && (
            <a href={wa} target="_blank" rel="noreferrer" aria-label="WhatsApp" title="WhatsApp" style={{ background: '#25D366' }}>
              <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="#fff" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z" /></svg>
            </a>
            )}
          </div>
        </div>
        <div className="pub-footer-cols">
          {divisionSwitches.coaching && (
          <div>
            <b>{t('শ্রেণিসমূহ')}</b>
            {coachingClasses.map((c) => (
              <a key={c.name} href="/division/coaching">{c.labelBn} {t('শ্রেণি')}</a>
            ))}
          </div>
          )}
          <div>
            <b>{t('দ্রুত লিংক')}</b>
            <a href="/#notices">{t('নোটিশ')}</a>
            {divisionSwitches.coaching && <a href="/division/coaching">{t('রুটিন')}</a>}
            <a href="/#contact">{t('যোগাযোগ')}</a>
            <Link href="/login">{t('লগইন')}</Link>
          </div>
        </div>
      </div>
      <div className="pub-footer-contact">
        {t('ফোন')}: {phone} • {t('ইমেইল')}: {email} • {address}
      </div>
      <div className="pub-copy">© {year} {instituteName} — {t('সব অধিকার সংরক্ষিত')}</div>
    </footer>
  );
}

'use client';

import { useEffect, useState } from 'react';
import { api, type BannerSettings, type PublicBanner } from '@/lib/api';
import { useLang } from '@/lib/i18n';

// Reusable admission banner (thin red strip) — the same banner the homepage
// shows directly below its header. Rendered on the homepage and on every
// division page, directly below the top navigation bar. The X hides it for
// this visit. When the admin has uploaded an active banner image from the
// banners panel (/banners), that image is shown here instead.

const PHONE_BN = '০১৭৭৬-৯৯৭৬৮৮';
const PHONE_TEL = 'tel:01776997688';

// Bengali digits → ASCII (used by telLink for tel: links).
const BN_DIGITS: Record<string, string> = { '০': '0', '১': '1', '২': '2', '৩': '3', '৪': '4', '৫': '5', '৬': '6', '৭': '7', '৮': '8', '৯': '9' };

// Banner phone → tel: link (০১৭৭৬-৯৯৭৬৮৮ → tel:+8801776997688). A leading
// '+' is kept as-is; a leading 01 becomes +880.
const telLink = (phone: string) => {
  const hasPlus = phone.trim().startsWith('+');
  const d = phone.replace(/[০-৯]/g, (c) => BN_DIGITS[c] || c).replace(/\D/g, '');
  if (!d) return '';
  if (hasPlus) return 'tel:+' + d;
  if (d.startsWith('880')) return 'tel:+' + d;
  if (d.startsWith('0')) return 'tel:+880' + d.slice(1);
  return 'tel:+880' + d;
};

const icPhone = (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3.1 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.1 4.2 2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7c.13.96.36 1.9.7 2.8a2 2 0 0 1-.45 2.1L8.1 9.9a16 16 0 0 0 6 6l1.3-1.3a2 2 0 0 1 2.1-.45c.9.34 1.84.57 2.8.7A2 2 0 0 1 22 16.9z" />
  </svg>
);

export default function PublicAdmissionBanner() {
  const { t } = useLang();
  // The X hides it for this visit; it comes back on the next page load.
  const [bannerOpen, setBannerOpen] = useState(true);
  // Uploaded banner from the admin panel (null = none active → the built-in
  // HTML admission banner below is shown instead).
  const [activeBanner, setActiveBanner] = useState<PublicBanner | null>(null);
  // HTML admission banner text settings from the admin panel (null = not
  // loaded yet, or the fetch failed → the hardcoded defaults below are used
  // so the banner still shows exactly as before).
  const [bannerSettings, setBannerSettings] = useState<BannerSettings | null>(null);

  useEffect(() => {
    let cancelled = false;
    api.publicActiveBanner().then((r) => {
      if (cancelled) return;
      if (r.ok && r.data) setActiveBanner(r.data);
    });
    api.publicBannerSettings().then((r) => {
      if (cancelled) return;
      if (r.ok && r.data) setBannerSettings(r.data);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  // HTML admission banner text — from the admin's banner settings when
  // loaded, otherwise the hardcoded defaults (the banner looks exactly as
  // before). The text goes through t() so the English translations of the
  // default strings still work; admin-entered text shows as-is.
  const bs = bannerSettings;
  const bLine1 = bs?.line1 ?? 'আদর্শ কোচিং বিভাগে';
  const bBadge = bs?.badge ?? 'ভর্তি চলছে!';
  const bLine3 = bs?.line3 ?? 'পঞ্চম শ্রেণী থেকে দশম শ্রেণী পর্যন্ত';
  const bGreenLabel = bs?.greenLabel ?? 'ভর্তি হতে';
  const bGreenText = bs?.greenText ?? 'ভর্তি হতে যোগাযোগ করুন';
  const bRedLabel = bs?.redLabel ?? 'কল করুন';
  const bPhone = bs?.phone ? bs.phone : PHONE_BN;
  const bPhoneTel = (bs?.phone ? telLink(bs.phone) : '') || PHONE_TEL;
  const bShowPhoto = bs?.showPhoto ?? true;
  const bIsActive = bs?.isActive ?? true;

  return (
    <>
      {/* Admission banner — thin red strip directly below the header, above
          the hero (10 Minute School style, confirmed design v16): real QAP
          logo (perfectly circular, never squished), three-line text block
          vertically centred in the strip, the QAP children photo in the
          middle, two buttons with a small label above each. Real HTML text
          and real buttons — nothing baked into an image, so nothing looks
          squished/flat the way the AI mockups did. The X hides it for this
          visit. When the admin has uploaded an active banner image from the
          banners panel (/banners), that image is shown here instead. */}
      {bannerOpen && (
        activeBanner ? (
          <div className="ad-banner ad-banner-img" role="region" aria-label={activeBanner.title || t('ব্যানার')}>
            <button type="button" className="ad-close" aria-label={t('বন্ধ করুন')} onClick={() => setBannerOpen(false)}>✕</button>
            {activeBanner.linkUrl ? (
              <a href={activeBanner.linkUrl} target="_blank" rel="noreferrer">
                <img className="ad-uploaded-img" src={activeBanner.imageUrl} alt={activeBanner.title || t('ব্যানার')} />
              </a>
            ) : (
              <img className="ad-uploaded-img" src={activeBanner.imageUrl} alt={activeBanner.title || t('ব্যানার')} />
            )}
          </div>
        ) : bIsActive ? (
          <div className="ad-banner" role="region" aria-label={t('নতুন ব্যাচে ভর্তি চলছে!')}>
            <button type="button" className="ad-close" aria-label={t('বন্ধ করুন')} onClick={() => setBannerOpen(false)}>✕</button>
            <div className="ad-left">
              <img className="ad-logo" src="/qap-logo.webp" alt="QAP logo" />
              <div className="ad-text">
                <span className="ad-line1">{t(bLine1)}</span>
                <span className="ad-badge">{t(bBadge)}</span>
                <span className="ad-line3">{t(bLine3)}</span>
              </div>
            </div>
            {bShowPhoto && (
              <div className="ad-photo-wrap">
                <img
                  className="ad-photo"
                  src="/qap-banner-children.webp"
                  alt={t('QAP-এর শিক্ষার্থীরা')}
                  onError={(e) => { (e.currentTarget.parentElement as HTMLElement | null)?.remove(); }}
                />
              </div>
            )}
            <div className="ad-actions">
              <div className="ad-act">
                <span className="ad-act-label">{t(bGreenLabel)}</span>
                <a className="ad-btn ad-btn-green" href={bPhoneTel}>
                  <span className="ad-btn-ic" aria-hidden="true">{icPhone}</span>
                  <span className="ad-btn-full">{t(bGreenText)}</span>
                  <span className="ad-btn-short">{t('যোগাযোগ করুন')}</span>
                </a>
              </div>
              <div className="ad-act">
                <span className="ad-act-label">{t(bRedLabel)}</span>
                <a className="ad-btn ad-btn-red" href={bPhoneTel}>
                  <span className="ad-btn-ic" aria-hidden="true">{icPhone}</span>
                  <span className="ad-btn-full">{t(bRedLabel)} {bPhone}</span>
                  <span className="ad-btn-short">{bPhone}</span>
                </a>
              </div>
            </div>
          </div>
        ) : null
      )}
    </>
  );
}

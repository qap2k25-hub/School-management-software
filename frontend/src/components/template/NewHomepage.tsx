'use client';

// New homepage template (green-gold) — design from
// preview-qap-full-v76.html: red admission banner strip, assembly-photo
// hero with the DB slogan in a glass box, goal text, principal's
// message card, notice board, featured event + list, map, guardians' and
// students' words, contact + map + social row, footer. Every value
// comes from the DB (publicInfo / notices / testimonials / directors /
// events) — an empty section is hidden, nothing is hardcoded.
import { useEffect, useState } from 'react';
import { TEMPLATE_HERO } from './templateHero';
import Link from 'next/link';
import {
  api,
  type BannerSettings,
  type PublicDirector,
  type PublicDivisionInfo,
  type PublicEvent,
  type PublicNotice,
  type PublicTestimonial,
} from '@/lib/api';
import { usePublicInfo } from '@/lib/usePublicInfo';
import { fmtDateBn, telHref, toBn } from '@/lib/utils';
import { useInstitutionIdentity } from '@/lib/institutionIdentity';
import {
  coreClassLabel,
  coreClassesOf,
  withTemplate,
} from '@/lib/homepageTemplate';
import NewHeader, { NewFooter, NewSocialRow, useOnDivisions } from './NewHeader';
import Reveal from './Reveal';
import VideoGallerySection from '@/components/VideoGallerySection';
import type { HomepageInitialData } from '@/lib/homepageInitial';
// Batch-10 overrides (principal message line-gap) — globals.css
// itself is not edited for this batch.
import '../batch10.css';

const icStar = (
  <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
    <path d="M12 2.5l2.95 5.98 6.6.96-4.78 4.66 1.13 6.59L12 17.57l-5.9 3.12 1.13-6.59L2.45 9.44l6.6-.96L12 2.5z" />
  </svg>
);
const icPin = (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0z" />
    <circle cx="12" cy="10" r="3" />
  </svg>
);
const icPhone = (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3.1 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.1 4.2 2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7c.13.96.36 1.9.7 2.8a2 2 0 0 1-.45 2.1L8.1 9.9a16 16 0 0 0 6 6l1.3-1.3a2 2 0 0 1 2.1-.45c.9.34 1.84.57 2.8.7A2 2 0 0 1 22 16.9z" />
  </svg>
);
const icMail = (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <rect x="2.5" y="4.5" width="19" height="15" rx="2" />
    <path d="m3.5 6.5 8.5 6 8.5-6" />
  </svg>
);
const icMega = (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="m3 11 18-5v12L3 13v-2z" />
    <path d="M11.6 16.8a3 3 0 1 1-5.8-1.6" />
  </svg>
);
const icArrow = (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M5 12h14" />
    <path d="m13 6 6 6-6 6" />
  </svg>
);
const icBell = (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9" />
    <path d="M10.3 21a1.94 1.94 0 0 0 3.4 0" />
  </svg>
);

// Mobile hero stat icons — exact shapes from the approved mockup
// (mobile-hero-design2-v2-1.html, chosen 2026-12-20).
const icBookGold = (
  <svg viewBox="0 0 24 24" fill="none" stroke="#ffd94d" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M12 5c-2-1.5-4.5-2-8-2v16c3.5 0 6 .5 8 2 2-1.5 4.5-2 8-2V3c-3.5 0-6 .5-8 2z" />
    <path d="M12 5v16" />
  </svg>
);
const icCalGold = (
  <svg viewBox="0 0 24 24" fill="none" stroke="#ffd94d" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <rect x="3" y="5" width="18" height="16" rx="3" />
    <path d="M3 10h18M8 3v4M16 3v4" />
  </svg>
);
const icPinGold = (
  <svg viewBox="0 0 24 24" fill="none" stroke="#ffd94d" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M12 21s-7-5.5-7-11a7 7 0 1 1 14 0c0 5.5-7 11-7 11z" />
    <circle cx="12" cy="10" r="2.6" />
  </svg>
);

// Division card icons — exact shapes from the approved split-card
// mockup (division-card-desktop-3.html / division-card-mobile-3.html,
// chosen 2026-12-20 for both computer and mobile).
const icDivBook = (
  <svg viewBox="0 0 64 64" fill="none" aria-hidden="true">
    <path d="M32 14c-5-4-12-6-20-6v40c8 0 15 2 20 6 5-4 12-6 20-6V8c-8 0-15 2-20 6z" fill="currentColor" opacity=".22" />
    <path d="M32 14c-5-4-12-6-20-6v40c8 0 15 2 20 6 5-4 12-6 20-6V8c-8 0-15 2-20 6zm0 0v40" stroke="currentColor" strokeWidth="3.4" strokeLinejoin="round" />
    <path d="M18 17c4 0 7 .8 10 2.4M18 26c4 0 7 .8 10 2.4M46 17c-4 0-7 .8-10 2.4M46 26c-4 0-7 .8-10 2.4" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
  </svg>
);
const icDivQuran = (
  <svg viewBox="0 0 64 64" fill="none" aria-hidden="true">
    <path d="M32 10l4.5 8.5L46 20l-6.8 6.8L40.8 36 32 31.4 23.2 36l1.6-9.2L18 20l9.5-1.5z" fill="currentColor" opacity=".25" />
    <path d="M14 44c6-2.6 12-2.6 18 1 6-3.6 12-3.6 18-1v6c-6-2.6-12-2.6-18 1-6-3.6-12-3.6-18-1z" stroke="currentColor" strokeWidth="3.4" strokeLinejoin="round" />
    <path d="M20 56l12-7 12 7M32 49v7" stroke="currentColor" strokeWidth="3.4" strokeLinecap="round" strokeLinejoin="round" />
    <circle cx="32" cy="23" r="4.4" fill="currentColor" />
  </svg>
);
const icDivCap = (
  <svg viewBox="0 0 64 64" fill="none" aria-hidden="true">
    <path d="M32 14L4 28l28 14 24-12v16" stroke="currentColor" strokeWidth="3.6" strokeLinecap="round" strokeLinejoin="round" />
    <path d="M16 36v14c0 4 7 8 16 8s16-4 16-8V36" stroke="currentColor" strokeWidth="3.6" strokeLinecap="round" strokeLinejoin="round" />
    <path d="M56 44v10" stroke="currentColor" strokeWidth="3.6" strokeLinecap="round" />
  </svg>
);
const icDivMonitor = (
  <svg viewBox="0 0 64 64" fill="none" aria-hidden="true">
    <rect x="8" y="12" width="48" height="34" rx="4" stroke="currentColor" strokeWidth="3.6" />
    <path d="M24 56h16M32 46v10" stroke="currentColor" strokeWidth="3.6" strokeLinecap="round" />
    <path d="M26 23l-6 6 6 6M38 23l6 6-6 6" stroke="currentColor" strokeWidth="3.4" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);
const DIVISION_ICONS: Record<string, React.ReactNode> = {
  madrasa: icDivBook,
  quran: icDivQuran,
  coaching: icDivCap,
  computer: icDivMonitor,
};

// Colourful image logos + Arabic calligraphy watermarks — approved
// unique-4 design (division-mobile-unique-4-v3 /
// division-desktop-unique-4-v3, chosen 2026-12-20 for mobile AND
// computer). Other division types keep their icon in the badge.
const DIVISION_LOGO_IMAGES: Record<string, string> = {
  madrasa: '/division-logo-book.svg',
  quran: '/division-logo-quran.svg',
};
const DIVISION_CALLIG: Record<string, { big: string; small: string }> = {
  madrasa: { big: 'العلم', small: 'الكتاب' },
  quran: { big: 'القرآن', small: 'النور' },
};

// Goal text with the mockup's gold marker highlight — only when the
// institution's own DB goal text contains the phrase; otherwise the
// text renders plain, exactly as written in admin.
function GoalText({ text }: { text: string }) {
  // Both spellings seen in institution data (সহিহ / সহীহ).
  const phrase = ['কুরআন ও সহিহ সুন্নাহর', 'কুরআন ও সহীহ সুন্নাহর'].find((p) =>
    text.includes(p),
  );
  if (!phrase) return <>{text}</>;
  const at = text.indexOf(phrase);
  return (
    <>
      {text.slice(0, at)}
      <b>{phrase}</b>
      {text.slice(at + phrase.length)}
    </>
  );
}

// Desktop hero slogan with the mockup's gold highlight — only when
// the institution's own DB slogan contains the phrase (both
// spellings); otherwise the slogan renders plain, as in admin.
function HeroSlogan({ text }: { text: string }) {
  const phrase = ['সহিহ সুন্নাহ্', 'সহীহ সুন্নাহ্', 'সহিহ সুন্নাহ', 'সহীহ সুন্নাহ'].find((p) =>
    text.includes(p),
  );
  if (!phrase) return <>{text}</>;
  const at = text.indexOf(phrase);
  return (
    <>
      {text.slice(0, at)}
      <span className="nt-dhero-hl">{phrase}</span>
      {text.slice(at + phrase.length)}
    </>
  );
}

function SectionHead({ eyebrow, title }: { eyebrow: string; title: string }) {
  return (
    <>
      <div className="nt-eyebrow">{eyebrow}</div>
      <h3 className="nt-sec-title">{title}</h3>
    </>
  );
}

// "Live Visitor" badge at the very bottom of the homepage, below the
// footer (2026-12-15): today's unique visitor count (Dhaka day). The
// browser keeps a random visitor id in localStorage, so the same
// person entering again today is counted once; a new day starts
// again. The count refreshes every minute. The badge itself always
// renders (2026-12-15 fix: hiding it until the backend answered made
// it invisible on the user's phone — slow/failed fetch or the
// scroll-reveal opacity left nothing to see); only the number waits,
// shown as "…" until the backend answers, with a quick retry.
function LiveVisitor() {
  const [count, setCount] = useState<number | null>(null);

  useEffect(() => {
    let cancelled = false;
    let visitorId = '';
    try {
      visitorId = window.localStorage.getItem('qap-visitor-id') || '';
      if (!/^[A-Za-z0-9-]{8,64}$/.test(visitorId)) {
        visitorId =
          typeof crypto !== 'undefined' && 'randomUUID' in crypto
            ? crypto.randomUUID()
            : `v-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 12)}`;
        window.localStorage.setItem('qap-visitor-id', visitorId);
      }
    } catch {
      visitorId = `v-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 12)}`;
    }
    let retry: number | undefined;
    const load = () => {
      api.publicVisitor(visitorId).then((r) => {
        if (cancelled) return;
        if (r.ok && typeof r.data.count === 'number') {
          setCount(r.data.count);
        } else {
          // Backend slow/asleep: try again soon instead of leaving
          // the number blank until the next minute tick.
          retry = window.setTimeout(load, 5000);
        }
      });
    };
    load();
    const timer = window.setInterval(load, 60000);
    return () => {
      cancelled = true;
      window.clearInterval(timer);
      if (retry) window.clearTimeout(retry);
    };
  }, []);

  return (
    <div className="nt-visitor">
      <span className="nt-visitor-badge">
        <span className="nt-visitor-dot" aria-hidden="true" />
        Live Visitor: {count === null ? '…' : `${toBn(count)} জন`}
      </span>
    </div>
  );
}

export default function NewHomepage({
  initial,
}: {
  initial?: HomepageInitialData;
}) {
  const info = usePublicInfo();
  const identity = useInstitutionIdentity();
  const { keys: onDivisions, multi } = useOnDivisions();
  const [notices, setNotices] = useState<PublicNotice[]>(initial?.notices ?? []);
  const [showAllNotices, setShowAllNotices] = useState(false);
  const [openNotice, setOpenNotice] = useState<PublicNotice | null>(null);
  const [testimonials, setTestimonials] = useState<PublicTestimonial[]>(initial?.testimonials ?? []);
  const [directors, setDirectors] = useState<PublicDirector[]>(initial?.directors ?? []);
  const [events, setEvents] = useState<PublicEvent[]>(
    (initial?.events ?? []).filter((e) => e.image),
  );
  const [divisionInfos, setDivisionInfos] = useState<PublicDivisionInfo[]>(
    initial?.divisionInfos ?? [],
  );
  const [lightbox, setLightbox] = useState<PublicEvent | null>(null);
  const [lightboxIdx, setLightboxIdx] = useState(0);
  const lightboxPhotos = lightbox
    ? (lightbox.images && lightbox.images.length ? lightbox.images : [lightbox.image])
    : [];
  const openLightbox = (e: PublicEvent) => {
    setLightboxIdx(0);
    setLightbox(e);
  };
  const stepLightbox = (dir: 1 | -1) => {
    if (lightboxPhotos.length < 2) return;
    setLightboxIdx((i) => (i + dir + lightboxPhotos.length) % lightboxPhotos.length);
  };
  const [showAllEvents, setShowAllEvents] = useState(false);
  // Red admission strip text (admin /banner-settings): stripBadge /
  // stripText override the auto badge / class-range + session line;
  // '' keeps the auto behaviour. SSR initial first, then refreshed
  // from the public banner-settings endpoint.
  const [bannerSettings, setBannerSettings] = useState<BannerSettings | null>(
    initial?.bannerSettings ?? null,
  );

  useEffect(() => {
    let cancelled = false;
    api.publicNotices().then((r) => {
      if (!cancelled && r.ok) setNotices(r.data);
    });
    api.publicTestimonials().then((r) => {
      if (!cancelled && r.ok) setTestimonials(r.data);
    });
    api.publicDirectors().then((r) => {
      if (!cancelled && r.ok) setDirectors(r.data);
    });
    api.publicEvents().then((r) => {
      if (!cancelled && r.ok) setEvents(r.data.filter((e) => e.image));
    });
    api.publicBannerSettings().then((r) => {
      if (!cancelled && r.ok) setBannerSettings(r.data);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (!multi) return;
    let cancelled = false;
    api.publicDivisionContent('').then((r) => {
      if (!cancelled && r.ok) setDivisionInfos(r.data.infos || []);
    });
    return () => {
      cancelled = true;
    };
  }, [multi]);

  useEffect(() => {
    if (!lightbox && !showAllEvents && !openNotice) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setLightbox(null);
        setShowAllEvents(false);
        setOpenNotice(null);
      }
      if (e.key === 'ArrowRight') stepLightbox(1);
      if (e.key === 'ArrowLeft') stepLightbox(-1);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [lightbox, showAllEvents, openNotice]);

  const classes = coreClassesOf(info);
  const principal = directors[0] || null;
  const principalMessage = (info?.principalMessage || '').trim();
  // Designed principal card picture (DB setting): when set, the card
  // shows exactly as designed (v76 preview) instead of the CSS card.
  const principalCardImage = (info?.principalCardImage || '').trim();
  // Mobile principal section (approved design principal-mobile1-bg-2,
  // 2026-12-20): photo + message combined. A demo/placeholder
  // director name is never shown publicly — only the title line.
  const principalPhoto = principalCardImage || principal?.photo || '';
  // Name/title/address from admin Settings (প্রিন্সিপালের নাম/পদবি/
  // ঠিকানা) win; blank falls back to the first director. A demo
  // name (setting or director) is never shown publicly.
  const settingPrincipalName = (info?.principalName || '').trim();
  const principalName =
    settingPrincipalName && !/ডেমো|demo/i.test(settingPrincipalName)
      ? settingPrincipalName
      : principal && !/ডেমো|demo/i.test(principal.name)
        ? principal.name.trim()
        : '';
  const principalTitle =
    (info?.principalTitle || '').trim() ||
    (principalName && principal?.role ? principal.role.trim() : 'প্রিন্সিপাল');
  const principalAddress = (info?.principalAddress || '').trim();
  const principalSigLine = [principalTitle, info?.instituteName, principalAddress]
    .filter(Boolean)
    .join(', ');
  const principalParas = principalMessage
    .split(/\n+/)
    .map((para) => para.replace(/[\u200b\ufeff]/g, '').trim())
    .filter(Boolean);
  const principalSalam =
    principalParas.length > 1 && principalParas[0].includes('আসসালামু') && principalParas[0].length < 60
      ? principalParas[0]
      : '';
  const principalBodyParas = principalSalam ? principalParas.slice(1) : principalParas;
  // Homepage hero background picture (DB setting হোমপেজের উপরের
  // ছবি, admin Settings): when the institution set one, it replaces
  // the plain green gradient behind the slogan. QAP's own domain
  // keeps its assembly photo exactly as before.
  const heroImage = (info?.heroImage || '').trim();
  const showHeroImage = !!heroImage && !(identity.known && !identity.isCustomer);
  const sloganLines = (info?.slogan || '')
    .split(/\n|–|—| - /)
    .map((s) => s.trim())
    .filter(Boolean);
  // Desktop hero (v10 Final, approved 2026-12-22): picture right,
  // melting into the green; slogan/buttons/stats left. Only when
  // a picture exists — the institution's
  // heroImage on a customer domain, the assembly photo on QAP's
  // own domain; no picture keeps the previous hero. Stat cards are
  // derived from DB data (class range / session / city from the
  // address), never institution-specific hardcoding.
  const desktopHeroImage =
    identity.known && !identity.isCustomer ? TEMPLATE_HERO : showHeroImage ? heroImage : '';
  const heroAddress = (info?.address || '').replace(/^ঠিকানা\s*:\s*/, '').trim();
  const heroCity = heroAddress
    .split(',')
    .map((s) => s.trim().replace(/[।.]+$/, ''))
    .filter(Boolean)
    .pop();
  const shortClass = (label: string) => label.replace(/\s*শ্রেণি$/, '');
  const heroStats = [
    classes.length > 0
      ? {
          value: `${shortClass(coreClassLabel(classes[0]))} – ${shortClass(coreClassLabel(classes[classes.length - 1]))}`,
          label: 'শ্রেণি পর্যন্ত',
          icon: icBookGold,
        }
      : null,
    info?.session ? { value: toBn(info.session), label: 'শিক্ষাবর্ষে ভর্তি', icon: icCalGold } : null,
    heroCity ? { value: heroCity, label: 'ক্যাম্পাস', icon: icPinGold } : null,
  ].filter(Boolean) as { value: string; label: string; icon: React.ReactNode }[];


  const guardianWords = testimonials.filter((t) => /অভিভাবক/.test(t.classLabel || ''));
  const studentWords = testimonials.filter((t) => !/অভিভাবক/.test(t.classLabel || ''));
  const guardiansToShow = guardianWords.length
    ? guardianWords
    : studentWords.length > 3
      ? studentWords.slice(0, Math.ceil(studentWords.length / 2))
      : [];
  const studentsToShow = guardianWords.length
    ? studentWords
    : studentWords.length > 3
      ? studentWords.slice(Math.ceil(studentWords.length / 2))
      : studentWords;

  const visibleNotices = showAllNotices ? notices : notices.slice(0, 2);
  const lat = (info?.mapLat || '').trim();
  const lng = (info?.mapLng || '').trim();
  const hasMap = !!lat && !!lng && !Number.isNaN(Number(lat)) && !Number.isNaN(Number(lng));
  // Event design 3 (featured + list, approved 2026-12-20) and the
  // map section below it. Map query prefers the DB map pin, else
  // the institution address — never another institution's data.
  const featuredEvent = events[0] || null;
  // Right/below list is always 3 cards when enough events exist
  // (approved event-design3-more mockups, 2026-12-20): first two
  // normal, third is a collage "আরো ইভেন্ট দেখুন" card when 2+
  // events remain after them. One remaining event shows as a
  // normal third card; fewer events simply show what exists.
  const listedEvents = events.slice(1, 3);
  const remainingEvents = events.slice(3);
  const moreEvents = remainingEvents.length >= 2 ? remainingEvents : [];
  const thirdEvent = remainingEvents.length === 1 ? remainingEvents[0] : null;
  const mapAddress = (info?.address || '').replace(/^ঠিকানা\s*:\s*/, '').trim();
  // Admin-pasted Google Maps location (Settings -> যোগাযোগ): a share
  // link or plain "lat,lng". Coordinates are pulled out of full Maps
  // URLs (@lat,lng / ?q=lat,lng / !3d..!4d..); a short share link
  // (maps.app.goo.gl) carries no coordinates, so the embed falls back
  // to the pin/address while the "দেখুন" button opens the pasted link.
  const mapLink = (info?.mapLink || '').trim();
  const mapLinkCoords = (() => {
    if (!mapLink) return '';
    const m =
      mapLink.match(/!3d(-?\d+(?:\.\d+)?)!4d(-?\d+(?:\.\d+)?)/) ||
      mapLink.match(/@(-?\d+(?:\.\d+)?),(-?\d+(?:\.\d+)?)/) ||
      mapLink.match(/[?&]q=(-?\d+(?:\.\d+)?),(-?\d+(?:\.\d+)?)/) ||
      mapLink.match(/^(-?\d+(?:\.\d+)?)\s*,\s*(-?\d+(?:\.\d+)?)$/);
    return m ? `${m[1]},${m[2]}` : '';
  })();
  const mapQuery = mapLinkCoords || (hasMap ? `${lat},${lng}` : mapAddress);
  const mapOpenUrl = /^https?:\/\//i.test(mapLink)
    ? mapLink
    : `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(mapQuery)}`;

  return (
    <div className="nt-page">
      <Reveal />
      <NewHeader active="home" initialDivisionInfos={initial?.divisionInfos ?? undefined} />

      {/* Red admission banner strip — badge/line from admin
          /banner-settings when set (stripBadge/stripText), else
          auto: 'ভর্তি চলছে!' + class range + session. */}
      <Link href={withTemplate('/admission')} className="nt-banner">
        <span className="nt-banner-badge">
          {(bannerSettings?.stripBadge || '').trim() || 'ভর্তি চলছে!'}
        </span>
        {(bannerSettings?.stripText || '').trim() ? (
          <span>{(bannerSettings?.stripText || '').trim()}</span>
        ) : (
          <>
            {classes.length > 0 && (
              <span>
                {coreClassLabel(classes[0])} থেকে {coreClassLabel(classes[classes.length - 1])} পর্যন্ত
              </span>
            )}
            {info?.session ? <span>· শিক্ষাবর্ষ {toBn(info.session)}</span> : null}
          </>
        )}
      </Link>

      {/* Hero — with a picture: phone/tablet (<1024px) the approved
          mobile design (mobile-hero-design2-v2-1, 2026-12-20),
          desktop (>=1024px) the approved computer design 4 panel.
          No picture keeps the previous slogan hero. */}
      <section
        className={`${showHeroImage ? 'nt-hero nt-hero-img' : 'nt-hero'}${desktopHeroImage ? ' nt-hero-d4' : ''}`}
        style={{
          backgroundImage:
            identity.known && !identity.isCustomer
              ? `linear-gradient(rgba(255,253,245,.28), rgba(255,253,245,.40)), url(${TEMPLATE_HERO})`
              : showHeroImage
                ? `linear-gradient(rgba(10,40,22,.05), rgba(10,40,22,.28)), url(${heroImage})`
                : 'linear-gradient(135deg, #14532d, #166534 55%, #b45309)',
        }}
      >
        {sloganLines.length > 0 && (
          <h1 className="nt-hero-slogan">
            {sloganLines.map((line, i) => (
              <span key={i} className={i === sloganLines.length - 1 && sloganLines.length > 1 ? 'nt-gold' : ''}>
                {line}
              </span>
            ))}
          </h1>
        )}
        {desktopHeroImage && (
          <div className="nt-mhero">
            <svg className="nt-mhero-geo" aria-hidden="true">
              <defs>
                <pattern id="ntMheroGeo" width="46" height="46" patternUnits="userSpaceOnUse">
                  <g fill="none" stroke="#ffe9a8" strokeWidth="0.7">
                    <path d="M23 3 L28 18 L43 23 L28 28 L23 43 L18 28 L3 23 L18 18 Z" />
                    <circle cx="23" cy="23" r="4.5" />
                    <path d="M0 0 L9 9 M46 0 L37 9 M0 46 L9 37 M46 46 L37 37" />
                  </g>
                </pattern>
              </defs>
              <rect width="100%" height="100%" fill="url(#ntMheroGeo)" />
            </svg>
            <div className="nt-mhero-orb nt-mhero-orb-1" aria-hidden="true" />
            <div className="nt-mhero-orb nt-mhero-orb-2" aria-hidden="true" />
            <div className="nt-mhero-ring nt-mhero-ring-1" aria-hidden="true" />
            <div className="nt-mhero-ring nt-mhero-ring-1b" aria-hidden="true" />
            <div className="nt-mhero-ring nt-mhero-ring-2" aria-hidden="true" />
            <div className="nt-mhero-rel">
              <div className="nt-mhero-goldwrap">
                <div className="nt-mhero-frame">
                  <img src={desktopHeroImage} alt={info?.instituteName || ''} />
                  <div className="nt-mhero-cap">
                    <i aria-hidden="true" />
                    ক্যাম্পাস
                  </div>
                  {heroCity ? (
                    <div className="nt-mhero-addr">
                      <span aria-hidden="true">📍</span> {heroCity}
                    </div>
                  ) : null}
                </div>
              </div>
              <div className="nt-mhero-badgewrap">
                <span className="nt-mhero-badge">
                  <i aria-hidden="true" />
                  ভর্তি চলছে{info?.session ? ` · শিক্ষাবর্ষ ${toBn(info.session)}` : ''}
                </span>
              </div>
              {info?.slogan ? (
                <h1 className="nt-mhero-title">
                  <HeroSlogan text={info.slogan} />
                </h1>
              ) : null}
              <div className="nt-mhero-divider" aria-hidden="true">
                <span>✦</span>
              </div>
              {(info?.instituteName || heroAddress) && (
                <p className="nt-mhero-sub">
                  {[info?.instituteName, heroAddress].filter(Boolean).join(' · ')}
                </p>
              )}
              <div className="nt-mhero-btns">
                <Link href={withTemplate('/admission')} className="nt-mhero-btn nt-mhero-btn-gold">
                  ভর্তির আবেদন করুন
                  {icArrow}
                </Link>
                <Link href={withTemplate('/#notices')} className="nt-mhero-btn nt-mhero-btn-glass">
                  {icBell}
                  নোটিশ দেখুন
                </Link>
              </div>
              {heroStats.length > 0 && (
                <div className="nt-mhero-stats">
                  {heroStats.map((s) => (
                    <div key={s.label} className="nt-mhero-stat">
                      <div className="nt-mhero-stat-ic">{s.icon}</div>
                      <b>{s.value}</b>
                      <span>{s.label}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}
        {desktopHeroImage && (
          /* Desktop hero v16 wide / v14 normal (confirmed
             2026-12-22 19:28, homepage-desktop-premium-v16.html;
             CSS in batch10.css, built for the real DB image):
             the institution picture (DB heroImage; assembly photo
             on QAP's own domain) is anchored to the right edge
             and larger (no empty sky on the right), building +
             top banner fully clear/sharp, green glow reaching
             smoothly toward the building without covering it;
             light graphics/calligraphy ONLY in the green area,
             texture reduced (19:11). Computer only (>=1024px);
             mobile hero above unchanged. Text/data from DB. */
          <div className="nt-dhero v10-hero">
            <div className="v10-building" aria-hidden="true">
              <img src={desktopHeroImage} alt="" />
            </div>
            <div className="v10-wash" aria-hidden="true" />
            <div className="v10-gfx" aria-hidden="true">
              <div className="v10-glow" />
              <svg className="v10-pattern" viewBox="0 0 860 684" preserveAspectRatio="xMinYMin slice">
                <defs>
                  <pattern id="v10Star8" width="92" height="92" patternUnits="userSpaceOnUse">
                    <g fill="none" stroke="#d9a420" strokeWidth="1.1">
                      <path d="M46 8 L57 35 L84 46 L57 57 L46 84 L35 57 L8 46 L35 35 Z" />
                      <rect x="24" y="24" width="44" height="44" />
                      <rect x="24" y="24" width="44" height="44" transform="rotate(45 46 46)" />
                      <circle cx="46" cy="46" r="5" />
                      <circle cx="0" cy="0" r="7" /><circle cx="92" cy="0" r="7" />
                      <circle cx="0" cy="92" r="7" /><circle cx="92" cy="92" r="7" />
                    </g>
                  </pattern>
                </defs>
                <rect width="860" height="684" fill="url(#v10Star8)" />
              </svg>
              <svg className="v10-pattern2" viewBox="0 0 736 684" preserveAspectRatio="xMinYMin slice">
                <defs>
                  <pattern id="v10Star8b" width="92" height="92" patternUnits="userSpaceOnUse">
                    <g fill="none" stroke="#d9a420" strokeWidth="1.1">
                      <path d="M46 8 L57 35 L84 46 L57 57 L46 84 L35 57 L8 46 L35 35 Z" />
                      <rect x="24" y="24" width="44" height="44" />
                      <rect x="24" y="24" width="44" height="44" transform="rotate(45 46 46)" />
                      <circle cx="46" cy="46" r="5" />
                      <circle cx="0" cy="0" r="7" /><circle cx="92" cy="0" r="7" />
                      <circle cx="0" cy="92" r="7" /><circle cx="92" cy="92" r="7" />
                    </g>
                  </pattern>
                </defs>
                <rect width="736" height="684" fill="url(#v10Star8b)" />
              </svg>
              <div className="v10-dots" />
              <div className="v10-dots2" />
              <svg className="v10-arch" width="150" height="300" viewBox="0 0 150 300">
                <g fill="none" stroke="rgba(255,211,77,.55)" strokeWidth="1.4">
                  <path d="M8 300 V120 Q8 40 75 8 Q142 40 142 120 V300" />
                  <path d="M22 300 V126 Q22 56 75 26 Q128 56 128 126 V300" stroke="rgba(255,211,77,.3)" />
                  <circle cx="75" cy="52" r="5" fill="rgba(255,211,77,.55)" stroke="none" />
                </g>
              </svg>
              <svg className="v10-arch2" width="300" height="340" viewBox="0 0 300 340">
                <g fill="none" stroke="rgba(160,225,185,.5)" strokeWidth="1.3">
                  <path d="M10 340 V160 Q10 50 150 10 Q290 50 290 160 V340" />
                  <path d="M34 340 V168 Q34 72 150 36 Q266 72 266 168 V340" stroke="rgba(160,225,185,.28)" />
                </g>
              </svg>
              <svg className="v10-corner" width="92" height="92" viewBox="0 0 92 92">
                <g fill="none" stroke="rgba(255,211,77,.8)" strokeWidth="1.5">
                  <path d="M4 88 V30 Q4 4 30 4 H88" />
                  <path d="M14 88 V36 Q14 14 36 14 H88" stroke="rgba(255,211,77,.4)" />
                  <path d="M30 30 l7 7 -7 7 -7 -7 Z" fill="rgba(255,211,77,.8)" stroke="none" />
                </g>
              </svg>
              <span className="v10-cal v10-cal1">ٱقْرَأْ</span>
              <span className="v10-cal v10-cal2">العلم نور</span>
              <span className="v10-cal v10-cal3">القرآن</span>
              <svg className="v10-flourish" width="300" height="18" viewBox="0 0 300 18">
                <g stroke="rgba(255,211,77,.75)" strokeWidth="1.3">
                  <line x1="0" y1="9" x2="128" y2="9" /><line x1="172" y1="9" x2="300" y2="9" />
                </g>
                <path d="M150 2 l7 7 -7 7 -7 -7 Z" fill="rgba(255,211,77,.85)" />
                <circle cx="134" cy="9" r="2.4" fill="rgba(255,211,77,.85)" />
                <circle cx="166" cy="9" r="2.4" fill="rgba(255,211,77,.85)" />
              </svg>
            </div>
            <div className="v10-wrap">
              <div className="v10-copy">
                <span className="v10-pill">
                  ● ভর্তি চলছে{info?.session ? ` · শিক্ষাবর্ষ ${toBn(info.session)}` : ''}
                </span>
                {info?.slogan ? (
                  <h1 className="v10-title">
                    <HeroSlogan text={info.slogan} />
                  </h1>
                ) : null}
                {(info?.instituteName || heroAddress) && (
                  <p className="v10-sub">
                    {[info?.instituteName, heroAddress].filter(Boolean).join(' · ')}
                  </p>
                )}
                <div className="v10-btns">
                  <Link href={withTemplate('/admission')} className="v10-btn v10-btn-gold">
                    ভর্তির আবেদন করুন →
                  </Link>
                  <Link href={withTemplate('/#notices')} className="v10-btn v10-btn-ghost">
                    🔔 নোটিশ দেখুন
                  </Link>
                </div>
                {heroStats.length > 0 && (
                  <div className="v10-stats">
                    {heroStats.map((s) => (
                      <div key={s.label} className="v10-stat">
                        <b>{s.value}</b>
                        <span>{s.label}</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
            {heroCity ? <span className="v10-tag">📍 {heroCity} ক্যাম্পাস</span> : null}
          </div>
        )}
      </section>

      {/* Divisions — unique-4 colourful-logo design (approved
          division-mobile-unique-4-v3.html /
          division-desktop-unique-4-v3.html, chosen 2026-12-20 for
          mobile AND computer; replaces split-card design 3).
          White cards side by side (2-in-row on mobile too), round
          badge overlapping top centre with the colourful book /
          Quran image, faint Arabic calligraphy watermark in each
          card background. Placed directly above the goal section.
          Only owner-enabled divisions with DB name/subtitle show
          (2+ ON — single-division sites never show বিভাগ). */}
      {multi && divisionInfos.some((d) => onDivisions.includes(d.division) && d.name) && (
        <section className="nt-sec nt-divsec">
          <SectionHead eyebrow="আমাদের বিভাগসমূহ" title="বিভাগসমূহ" />
          <div className="nt-divgrid">
            {onDivisions.map((k) => {
              const d = divisionInfos.find((x) => x.division === k);
              if (!d?.name) return null;
              const logo = DIVISION_LOGO_IMAGES[k];
              const callig = DIVISION_CALLIG[k];
              return (
                <Link key={k} href={`/division/${k}`} className="nt-divcard">
                  {callig ? (
                    <>
                      <span className="nt-divcallig nt-divcallig-big" aria-hidden="true">{callig.big}</span>
                      <span className="nt-divcallig nt-divcallig-small nt-divcallig-tl" aria-hidden="true">{callig.small}</span>
                      <span className="nt-divcallig nt-divcallig-small nt-divcallig-br" aria-hidden="true">{callig.big}</span>
                    </>
                  ) : null}
                  <span className={`nt-divbadge${logo ? '' : ' nt-divbadge-icon'}`}>
                    {logo ? (
                      <img src={logo} alt="" loading="lazy" />
                    ) : (
                      DIVISION_ICONS[k] || icDivBook
                    )}
                  </span>
                  <span className="nt-divcard-name">{d.name}</span>
                  {d.sub ? <span className="nt-divcard-desc">{d.sub}</span> : null}
                  <span className="nt-divcard-btn">বিস্তারিত দেখুন →</span>
                </Link>
              );
            })}
          </div>
        </section>
      )}

      {/* Goal section — approved premium design 1 (2026-12-19,
          goal-section-premium-1.html): light gradient with dot
          pattern + gold/green glow + rings, badge, heading with
          gold underline, frosted glass card holding the DB goal
          text. The three icon cards and admission/notice buttons
          were removed at Rakibul's marked-screenshot order
          (2026-12-20); hero buttons elsewhere stay. Goal text
          stays DB/admin-editable; empty goal hides the card. */}
      <section className="nt-goal-sec">
        <div className="nt-goal-dots" aria-hidden="true" />
        <div className="nt-goal-blob nt-goal-blob-gold" aria-hidden="true" />
        <div className="nt-goal-blob nt-goal-blob-green" aria-hidden="true" />
        <div className="nt-goal-ring nt-goal-ring-1" aria-hidden="true" />
        <div className="nt-goal-ring nt-goal-ring-2" aria-hidden="true" />
        <div className="nt-goal-wrap">
          <span className="nt-goal-badge">
            <i aria-hidden="true" />
            আমাদের অঙ্গীকার
          </span>
          <h2 className="nt-goal-title">
            আমাদের <span className="nt-goal-hl">লক্ষ্য</span>
          </h2>
          <p className="nt-goal-sub">কুরআন ও সুন্নাহর আলোকে গড়ে উঠুক প্রতিটি শিক্ষার্থী</p>
          {info?.goalText ? (
            <div className="nt-goal-card">
              <p className="nt-goal-text">
                <GoalText text={info.goalText} />
              </p>
            </div>
          ) : null}
        </div>
      </section>

      {/* Founder card + principal's message — design from the approved
          v76 preview: the card is one designed picture (headline,
          photo on a green panel, name plate, slogan badge baked in),
          shown at max-width 560px with the message joined below in a
          white shape. On desktop (>=1024px) the approved design puts
          the card on the left and the message on the right; mobile
          and tablet keep the stacked layout exactly as before. The picture comes from the DB setting
          (প্রতিষ্ঠান প্রধানের কার্ড ছবি, admin Settings); when no card
          picture is set, the CSS card below rebuilds the same design
          from director photo/name/role/slogan. Message from DB. */}
      {(principal || principalMessage || principalCardImage) && (
        <section className="nt-sec nt-sec-tight nt-principal-sec">
          {/* Mobile principal design (approved principal-mobile1-bg-2):
              light cream, sun rays + mosque line-art, arch photo
              overlapping the white glass message card. Below 1024px
              only; desktop keeps the design below unchanged. */}
          <div className="nt-pmob">
            <svg className="nt-pmob-deco nt-pmob-deco-top" viewBox="0 0 780 430" fill="none" aria-hidden="true">
              <g stroke="#0b5a3c" strokeOpacity=".20" strokeWidth="3">
                <path d="M390 26 v34" /><circle cx="390" cy="18" r="9" />
                <path d="M390 60 C320 108 268 150 262 232 L518 232 C512 150 460 108 390 60 Z" />
                <path d="M390 92 C340 128 300 162 296 232 L484 232 C480 162 440 128 390 92 Z" stroke="#b98a1e" strokeOpacity=".35" />
                <path d="M222 232 h336" />
                <path d="M150 430 V210 M132 210 h36 M150 210 c-16-26-14-52 0-78 c14 26 16 52 0 78 Z" />
                <path d="M630 430 V210 M612 210 h36 M630 210 c-16-26-14-52 0-78 c14 26 16 52 0 78 Z" />
                <path d="M96 430 V300 c0-34 24-52 54-52 c30 0 54 18 54 52 V430" stroke="#b98a1e" strokeOpacity=".30" />
                <path d="M576 430 V300 c0-34 24-52 54-52 c30 0 54 18 54 52 V430" stroke="#b98a1e" strokeOpacity=".30" />
              </g>
            </svg>
            <svg className="nt-pmob-deco nt-pmob-deco-bottom" viewBox="0 0 780 190" fill="none" aria-hidden="true">
              <g stroke="#0b5a3c" strokeOpacity=".16" strokeWidth="3">
                <path d="M-10 190 V110 c0-46 34-72 80-72 c46 0 80 26 80 72 V190" />
                <path d="M140 190 V110 c0-46 34-72 80-72 c46 0 80 26 80 72 V190" stroke="#b98a1e" strokeOpacity=".28" />
                <path d="M290 190 V110 c0-46 34-72 80-72 c46 0 80 26 80 72 V190" />
                <path d="M440 190 V110 c0-46 34-72 80-72 c46 0 80 26 80 72 V190" stroke="#b98a1e" strokeOpacity=".28" />
                <path d="M590 190 V110 c0-46 34-72 80-72 c46 0 80 26 80 72 V190" />
              </g>
            </svg>
            <div className="nt-pmob-rel">
              <span className="nt-pmob-badge">✦ আমাদের অঙ্গীকার</span>
              <h2 className="nt-pmob-title">প্রিন্সিপালের বাণী</h2>
              <span className="nt-pmob-under" aria-hidden="true" />
              {principalPhoto ? (
                <div className="nt-pmob-photo">
                  <img src={principalPhoto} alt={principalName || 'প্রিন্সিপাল'} />
                </div>
              ) : null}
              {(principalMessage || principalName || info?.instituteName) && (
                <div className={principalPhoto ? 'nt-pmob-card' : 'nt-pmob-card nt-pmob-card-nophoto'}>
                  {principalSalam ? <div className="nt-pmob-salam">{principalSalam}</div> : null}
                  {principalBodyParas.map((para, i) => (
                    <p key={i}>{para}</p>
                  ))}
                  <div className="nt-pmob-sig">
                    {principalName ? <div className="nt-pmob-signame">{principalName}</div> : null}
                    <div className="nt-pmob-sigtitle">{principalSigLine}</div>
                  </div>
                </div>
              )}
            </div>
          </div>
          {/* Desktop principal design (approved principal-bg2-desktop-3
              wide card, 2026-12-20): light cream sun-ray + mosque
              line-art background, centred badge/heading, one wide
              white glass card with arch photo left inside the card
              and the message right. >=1024px only; mobile design
              above is unchanged. */}
          <div className="nt-pdesk">
            <svg className="nt-pdesk-deco nt-pdesk-deco-top" viewBox="0 0 1600 470" preserveAspectRatio="xMidYMin slice" fill="none" aria-hidden="true">
              <g stroke="#0b5a3c" strokeOpacity=".20" strokeWidth="3">
                <path d="M800 30 v36" /><circle cx="800" cy="20" r="10" />
                <path d="M800 66 C700 128 630 182 622 282 L978 282 C970 182 900 128 800 66 Z" />
                <path d="M800 104 C728 150 678 196 674 282 L926 282 C922 196 872 150 800 104 Z" stroke="#b98a1e" strokeOpacity=".35" />
                <path d="M560 282 h480" />
                <path d="M240 470 V250 M218 250 h44 M240 250 c-20-32-17-64 0-96 c17 32 20 64 0 96 Z" />
                <path d="M1360 470 V250 M1338 250 h44 M1360 250 c-20-32-17-64 0-96 c17 32 20 64 0 96 Z" />
                <path d="M110 470 V360 c0-40 30-62 66-62 c36 0 66 22 66 62 V470" stroke="#b98a1e" strokeOpacity=".30" />
                <path d="M1358 470 V360 c0-40 30-62 66-62 c36 0 66 22 66 62 V470" stroke="#b98a1e" strokeOpacity=".30" />
              </g>
            </svg>
            <svg className="nt-pdesk-deco nt-pdesk-deco-bottom" viewBox="0 0 1600 170" preserveAspectRatio="xMidYMax slice" fill="none" aria-hidden="true">
              <g stroke="#0b5a3c" strokeOpacity=".16" strokeWidth="3">
                <path d="M-10 170 V100 c0-44 34-70 70-70 c36 0 70 26 70 70 V170" />
                <path d="M150 170 V100 c0-44 34-70 70-70 c36 0 70 26 70 70 V170" stroke="#b98a1e" strokeOpacity=".28" />
                <path d="M310 170 V100 c0-44 34-70 70-70 c36 0 70 26 70 70 V170" />
                <path d="M470 170 V100 c0-44 34-70 70-70 c36 0 70 26 70 70 V170" stroke="#b98a1e" strokeOpacity=".28" />
                <path d="M630 170 V100 c0-44 34-70 70-70 c36 0 70 26 70 70 V170" />
                <path d="M790 170 V100 c0-44 34-70 70-70 c36 0 70 26 70 70 V170" stroke="#b98a1e" strokeOpacity=".28" />
                <path d="M950 170 V100 c0-44 34-70 70-70 c36 0 70 26 70 70 V170" />
                <path d="M1110 170 V100 c0-44 34-70 70-70 c36 0 70 26 70 70 V170" stroke="#b98a1e" strokeOpacity=".28" />
                <path d="M1270 170 V100 c0-44 34-70 70-70 c36 0 70 26 70 70 V170" />
                <path d="M1430 170 V100 c0-44 34-70 70-70 c36 0 70 26 70 70 V170" stroke="#b98a1e" strokeOpacity=".28" />
              </g>
            </svg>
            <div className="nt-pdesk-rel">
              <span className="nt-pdesk-badge">✦ আমাদের অঙ্গীকার</span>
              <h2 className="nt-pdesk-title">প্রিন্সিপালের বাণী</h2>
              <span className="nt-pdesk-under" aria-hidden="true" />
              <div className="nt-pdesk-card">
                <div className="nt-pdesk-photo">
                  {principalPhoto ? (
                    <img src={principalPhoto} alt={principalName || 'প্রিন্সিপাল'} />
                  ) : (
                    <span className="nt-pdesk-fallback" aria-hidden="true">
                      {(principalName || 'প্র').trim().charAt(0)}
                    </span>
                  )}
                </div>
                <div className="nt-pdesk-txt">
                  {principalSalam ? (
                    <div className="nt-pdesk-salam">{principalSalam}</div>
                  ) : null}
                  {principalBodyParas.map((para, i) => (
                    <p key={i}>{para}</p>
                  ))}
                  <div className="nt-pdesk-sig">
                    {principalName ? (
                      <div className="nt-pdesk-sig-name">{principalName}</div>
                    ) : null}
                    <div className="nt-pdesk-sig-role">{principalSigLine}</div>
                  </div>
                </div>
              </div>
            </div>
          </div>
          {/* Faint Arabic calligraphy watermark in the principal
              section's empty background areas only (approved
              straight-calligraphy-1 mockup, 2026-12-20): faint
              emerald/gold on the cream, desktop and mobile alike. */}
          <span className="nt-callig nt-callig-quran" lang="ar" dir="rtl" aria-hidden="true">القرآن</span>
          <span className="nt-callig nt-callig-bismillah" lang="ar" dir="rtl" aria-hidden="true">بسم الله</span>
          <span className="nt-callig nt-callig-noor" lang="ar" dir="rtl" aria-hidden="true">النور</span>
          <span className="nt-callig nt-callig-ilm" lang="ar" dir="rtl" aria-hidden="true">العلم</span>
          <div className={principalCardImage ? 'nt-founder-img-wrap' : 'nt-founder-wrap'}>
            {principalCardImage ? (
              <div className="nt-founder-img-box">
                <img
                  src={principalCardImage}
                  alt={principal?.name || 'প্রতিষ্ঠান প্রধান'}
                  className="nt-founder-img"
                />
                {principal && (
                  <div className="nt-principal-plate">
                    <b>{principal.name}</b>
                    {principal.role || info?.instituteName ? (
                      <small>
                        {[principal.role, info?.instituteName].filter(Boolean).join(', ')}
                      </small>
                    ) : null}
                  </div>
                )}
              </div>
            ) : (
            <div className="nt-founder-card">
              <h2 className="nt-founder-head">
                শিক্ষা এবার
                <span>নিজের জীবনে</span>
              </h2>
              <div className="nt-founder-photo-wrap">
                <span className="nt-founder-panel" aria-hidden="true" />
                {principal?.photo ? (
                  <img src={principal.photo} alt={principal.name} className="nt-founder-photo" />
                ) : principal ? (
                  <span className="nt-founder-photo nt-founder-fallback" aria-hidden="true">
                    {principal.name.trim().charAt(0)}
                  </span>
                ) : null}
              </div>
              {principal && (
                <div className="nt-founder-plate">
                  {principal.role ? <small>{principal.role} /</small> : null}
                  <b>{principal.name} /</b>
                  {info?.instituteName ? <small>{info.instituteName}</small> : null}
                </div>
              )}
              {info?.slogan ? <div className="nt-founder-badge">{info.slogan}</div> : null}
            </div>
            )}
            {principalMessage && (
              <div className="nt-headmsg">
                <span className="nt-headmsg-badge">আসসালামু আলাইকুম ওয়া রাহমাতুল্লাহ</span>
                <h3 className="nt-headmsg-title">
                  <span className="nt-headmsg-title-mob">প্রতিষ্ঠান প্রধানের বাণী</span>
                  <span className="nt-headmsg-title-desk">প্রিন্সিপালের বাণী</span>
                </h3>
                <span className="nt-headmsg-quote" aria-hidden="true">“</span>
                {principalMessage.split(/\n+/).map((para, i) => (
                  <p key={i}>{para}</p>
                ))}
                {principal && (
                  <div className="nt-headmsg-sign">
                    {principal.name}
                    {principal.role || info?.instituteName ? (
                      <small>
                        {[principal.role, info?.instituteName].filter(Boolean).join(', ')}
                      </small>
                    ) : null}
                  </div>
                )}
              </div>
            )}
          </div>
        </section>
      )}

      {/* Notice board */}
      {notices.length > 0 && (
        <section className="nt-sec nt-bg-mint" id="notices">
          <SectionHead eyebrow="নোটিশ বোর্ড" title="সর্বশেষ নোটিশ" />
          <div className="nt-notices">
            {visibleNotices.map((n) => (
              <button
                key={n.id}
                type="button"
                className="nt-notice"
                onClick={() => setOpenNotice(n)}
                aria-haspopup="dialog"
              >
                <span className="nt-notice-main">
                  <span className="nt-notice-date">{fmtDateBn(n.date)}</span>
                  <span className="nt-notice-title">{n.title}</span>
                  <span className="nt-notice-more">বিস্তারিত দেখুন →</span>
                </span>
                <span className="nt-notice-icon" aria-hidden="true">{icMega}</span>
              </button>
            ))}
          </div>
          {notices.length > 2 && (
            <button
              type="button"
              className="nt-more-btn"
              onClick={() => setShowAllNotices(!showAllNotices)}
              aria-expanded={showAllNotices}
            >
              {showAllNotices ? 'কম দেখুন' : `আরও দেখুন (${toBn(notices.length - 2)})`}
            </button>
          )}
        </section>
      )}

      {/* Events — design 3 featured + list (approved
          event-design-3 mockups, 2026-12-20), replacing the swipe
          cards. DB events with photos only; hidden when none.
          Tap opens the same lightbox as before. */}
      {featuredEvent && (
        <section className="nt-sec nt-event-sec">
          <span className="nt-event-callig" aria-hidden="true">العلم</span>
          <SectionHead eyebrow="What's New" title="আমাদের ইভেন্টসমূহ" />
          <div className="nt-event-grid">
            <button
              type="button"
              className="nt-event-featured"
              onClick={() => openLightbox(featuredEvent)}
            >
              <img src={featuredEvent.image} alt={featuredEvent.title || ''} />
              <span className="nt-event-featured-shade">
                <span className="nt-event-badge">সর্বশেষ ইভেন্ট</span>
                {featuredEvent.title ? (
                  <span className="nt-event-featured-title">{featuredEvent.title}</span>
                ) : null}
                <span className="nt-event-featured-meta">
                  {featuredEvent.eventDate ? `📅 ${fmtDateBn(featuredEvent.eventDate)}` : ''}
                  {featuredEvent.description ? ` · ${featuredEvent.description}` : ''}
                </span>
              </span>
            </button>
            {listedEvents.length > 0 && (
              <div className="nt-event-list">
                {listedEvents.map((e) => (
                  <button
                    key={e.id}
                    type="button"
                    className="nt-event-row"
                    onClick={() => openLightbox(e)}
                  >
                    <span className="nt-event-thumb">
                      <img src={e.image} alt={e.title || ''} loading="lazy" />
                    </span>
                    <span className="nt-event-row-main">
                      {e.eventDate ? (
                        <span className="nt-event-date">📅 {fmtDateBn(e.eventDate)}</span>
                      ) : null}
                      {e.title ? <span className="nt-event-row-title">{e.title}</span> : null}
                      {e.description ? (
                        <span className="nt-event-row-desc">{e.description}</span>
                      ) : null}
                    </span>
                    <span className="nt-event-chev" aria-hidden="true">›</span>
                  </button>
                ))}
                {thirdEvent && (
                  <button
                    type="button"
                    className="nt-event-row"
                    onClick={() => openLightbox(thirdEvent)}
                  >
                    <span className="nt-event-thumb">
                      <img src={thirdEvent.image} alt={thirdEvent.title || ''} loading="lazy" />
                    </span>
                    <span className="nt-event-row-main">
                      {thirdEvent.eventDate ? (
                        <span className="nt-event-date">📅 {fmtDateBn(thirdEvent.eventDate)}</span>
                      ) : null}
                      {thirdEvent.title ? (
                        <span className="nt-event-row-title">{thirdEvent.title}</span>
                      ) : null}
                      {thirdEvent.description ? (
                        <span className="nt-event-row-desc">{thirdEvent.description}</span>
                      ) : null}
                    </span>
                    <span className="nt-event-chev" aria-hidden="true">›</span>
                  </button>
                )}
                {moreEvents.length > 0 && (
                  <button
                    type="button"
                    className="nt-event-more"
                    onClick={() => setShowAllEvents(true)}
                    aria-label="আরো ইভেন্ট দেখুন"
                  >
                    <span
                      className="nt-event-more-collage"
                      style={{
                        gridTemplateColumns: `repeat(${Math.min(moreEvents.length, 3)}, 1fr)`,
                      }}
                      aria-hidden="true"
                    >
                      {moreEvents.slice(0, 3).map((e) => (
                        <img key={e.id} src={e.image} alt="" loading="lazy" />
                      ))}
                    </span>
                    <span className="nt-event-more-shade" aria-hidden="true" />
                    <span className="nt-event-more-txt">
                      <span className="nt-event-badge">
                        + আরো {toBn(moreEvents.length)}টি ইভেন্ট
                      </span>
                      <span className="nt-event-more-big">আরো ইভেন্ট দেখুন</span>
                      <span className="nt-event-more-sub">
                        বাকি সব ইভেন্টের ছবি একসাথে দেখতে ট্যাপ করুন ›
                      </span>
                    </span>
                  </button>
                )}
              </div>
            )}
          </div>
        </section>
      )}

      {/* Video gallery — below the events (approved mockup
          video-gallery-v1.html, 2026-12-21); hidden when empty. */}
      <VideoGallerySection variant="green" />

      {/* Board results moved to the /results page (2026-12-22). */}

      {/* Guardians' words */}
      {guardiansToShow.length > 0 && (
        <section className="nt-sec nt-bg-ivory">
          <SectionHead eyebrow="অভিভাবকদের কথা" title="যা বলছেন অভিভাবকগণ" />
          <div className="nt-cards nt-cards-3">
            {guardiansToShow.map((t) => (
              <article key={t.id} className="nt-testi">
                <div className="nt-stars" aria-hidden="true">
                  {icStar}{icStar}{icStar}{icStar}{icStar}
                </div>
                <p className="nt-testi-quote">{t.comment}</p>
                <div className="nt-testi-who">
                  <b>{t.name}</b>
                  {t.classLabel ? <small>{t.classLabel}</small> : null}
                </div>
              </article>
            ))}
          </div>
        </section>
      )}

      {/* Students' words — swipeable square cards */}
      {studentsToShow.length > 0 && (
        <section className="nt-sec nt-student-comments nt-bg-mint">
          <SectionHead eyebrow="শিক্ষার্থীদের মতামত" title="শিক্ষার্থীরা যা বলছে" />
          <div className="nt-student-track">
            {studentsToShow.map((t) => (
              <article key={t.id} className="nt-student-card">
                <div className="nt-stars" aria-hidden="true">
                  {icStar}{icStar}{icStar}{icStar}{icStar}
                </div>
                <p className="nt-student-quote">{t.comment}</p>
                <div className="nt-student-who">
                  <span className="nt-student-avatar" aria-hidden="true">
                    {t.name.trim().charAt(0)}
                  </span>
                  <span>
                    <b>{t.name}</b>
                    {t.classLabel ? <small>{t.classLabel}</small> : null}
                  </span>
                </div>
              </article>
            ))}
          </div>
          <div className="nt-swipe-hint">← ডানে-বামে সোয়াইপ করুন →</div>
        </section>
      )}

      {/* Map + contact — below the students’ words (Rakibul,
          2026-12-20); originally below the events (approved
          event-design-3 mockups, 2026-12-20); replaces the old bottom contact
          section so there is only one contact/map block. All
          values from this institution's DB settings. */}
      {(mapQuery || info?.phone || info?.email) && (
        <section className="nt-sec nt-mapsec" id="contact">
          <SectionHead eyebrow="যোগাযোগ" title="আমাদের অবস্থান" />
          <div className="nt-mapgrid">
            <div className="nt-mapframe">
              {mapQuery ? (
                <iframe
                  title="মানচিত্র"
                  src={`https://www.google.com/maps?q=${encodeURIComponent(mapQuery)}&output=embed`}
                  loading="lazy"
                  referrerPolicy="no-referrer-when-downgrade"
                />
              ) : (
                <div className="nt-map-placeholder">
                  <span className="nt-map-pin" aria-hidden="true">{icPin}</span>
                  {info?.instituteName ? <b>{info.instituteName}</b> : null}
                </div>
              )}
            </div>
            <div className="nt-mapcontact">
              <span className="nt-mapcontact-callig" aria-hidden="true">النور</span>
              {info?.instituteName ? <h3>{info.instituteName}</h3> : null}
              {mapAddress ? (
                <p className="nt-maprow">
                  <span className="nt-contact-icon" aria-hidden="true">{icPin}</span>
                  <span>{mapAddress}</span>
                </p>
              ) : null}
              {info?.phone ? (
                <p className="nt-maprow">
                  <span className="nt-contact-icon" aria-hidden="true">{icPhone}</span>
                  <a href={telHref(info.phone)}>{info.phone}</a>
                </p>
              ) : null}
              {info?.email ? (
                <p className="nt-maprow">
                  <span className="nt-contact-icon" aria-hidden="true">{icMail}</span>
                  <a href={`mailto:${info.email}`}>{info.email}</a>
                </p>
              ) : null}
              {mapQuery ? (
                <div className="nt-mapbtns">
                  <a
                    className="nt-mapbtn nt-mapbtn-gold"
                    href={mapOpenUrl}
                    target="_blank"
                    rel="noreferrer"
                  >
                    Google Maps-এ দেখুন
                  </a>
                  <a
                    className="nt-mapbtn nt-mapbtn-green"
                    href={`https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(mapQuery)}`}
                    target="_blank"
                    rel="noreferrer"
                  >
                    দিকনির্দেশনা →
                  </a>
                </div>
              ) : null}
            </div>
          </div>
          <NewSocialRow />
        </section>
      )}


      <NewFooter initialDivisionInfos={initial?.divisionInfos ?? undefined} />

      <LiveVisitor />

      {showAllEvents && (
        <div
          className="nt-event-modal"
          role="dialog"
          aria-modal="true"
          aria-label="সব ইভেন্ট"
          onClick={() => setShowAllEvents(false)}
        >
          <div className="nt-event-modal-box" onClick={(e) => e.stopPropagation()}>
            <div className="nt-event-modal-head">
              <span>আমাদের ইভেন্টসমূহ</span>
              <button
                type="button"
                className="nt-event-modal-x"
                aria-label="বন্ধ করুন"
                onClick={() => setShowAllEvents(false)}
              >
                ×
              </button>
            </div>
            <div className="nt-event-modal-grid">
              {events.map((e) => (
                <button
                  key={e.id}
                  type="button"
                  className="nt-event-modal-card"
                  onClick={() => {
                    setShowAllEvents(false);
                    openLightbox(e);
                  }}
                >
                  <img src={e.image} alt={e.title || ''} loading="lazy" />
                  {e.images && e.images.length > 1 ? (
                    <span className="nt-event-count">📷 {toBn(e.images.length)}</span>
                  ) : null}
                  {e.eventDate ? (
                    <span className="nt-event-date">📅 {fmtDateBn(e.eventDate)}</span>
                  ) : null}
                  {e.title ? <span className="nt-event-modal-title">{e.title}</span> : null}
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {openNotice && (
        <div
          className="nt-notice-modal"
          role="dialog"
          aria-modal="true"
          aria-label={openNotice.title || 'নোটিশ'}
          onClick={() => setOpenNotice(null)}
        >
          <div className="nt-notice-modal-box" onClick={(e) => e.stopPropagation()}>
            <div className="nt-notice-modal-head">
              <span className="nt-notice-date">{fmtDateBn(openNotice.date)}</span>
              <button
                type="button"
                className="nt-notice-modal-x"
                aria-label="বন্ধ করুন"
                onClick={() => setOpenNotice(null)}
              >
                ×
              </button>
            </div>
            <h3 className="nt-notice-modal-title">{openNotice.title}</h3>
            {openNotice.category ? (
              <span className="nt-notice-modal-cat">{openNotice.category}</span>
            ) : null}
            <div className="nt-notice-modal-body">
              {(openNotice.body || '').trim() || 'বিস্তারিত লেখা নেই।'}
            </div>
            {openNotice.downloadable && (
              <a
                className="nt-notice-modal-pdf"
                href={`/notice/${openNotice.id}`}
                target="_blank"
                rel="noopener noreferrer"
              >
                PDF ডাউনলোড
              </a>
            )}
            <button
              type="button"
              className="nt-notice-modal-close"
              onClick={() => setOpenNotice(null)}
            >
              বন্ধ করুন
            </button>
          </div>
        </div>
      )}

      {lightbox && (
        <div
          className="nt-lightbox"
          role="dialog"
          aria-modal="true"
          aria-label={lightbox.title || 'ছবি'}
          onClick={() => setLightbox(null)}
          onTouchStart={(e) => {
            (e.currentTarget as HTMLDivElement).dataset.touchX = String(e.touches[0].clientX);
          }}
          onTouchEnd={(e) => {
            const startX = Number((e.currentTarget as HTMLDivElement).dataset.touchX || 0);
            const dx = e.changedTouches[0].clientX - startX;
            if (Math.abs(dx) > 48) stepLightbox(dx < 0 ? 1 : -1);
          }}
        >
          <button type="button" className="nt-lightbox-x" aria-label="বন্ধ করুন">
            ×
          </button>
          {lightboxPhotos.length > 1 && (
            <button
              type="button"
              className="nt-lightbox-nav nt-lightbox-prev"
              aria-label="আগের ছবি"
              onClick={(e) => { e.stopPropagation(); stepLightbox(-1); }}
            >
              ‹
            </button>
          )}
          <img
            src={lightboxPhotos[Math.min(lightboxIdx, lightboxPhotos.length - 1)]}
            alt={lightbox.title || ''}
            onClick={(e) => e.stopPropagation()}
          />
          {lightboxPhotos.length > 1 && (
            <button
              type="button"
              className="nt-lightbox-nav nt-lightbox-next"
              aria-label="পরের ছবি"
              onClick={(e) => { e.stopPropagation(); stepLightbox(1); }}
            >
              ›
            </button>
          )}
          <div className="nt-lightbox-foot" onClick={(e) => e.stopPropagation()}>
            {lightbox.title ? <div className="nt-lightbox-title">{lightbox.title}</div> : null}
            {lightboxPhotos.length > 1 && (
              <>
                <div className="nt-lightbox-dots" aria-hidden="true">
                  {lightboxPhotos.map((_, i) => (
                    <span key={i} className={i === lightboxIdx ? 'on' : ''} />
                  ))}
                </div>
                <div className="nt-lightbox-count">
                  {toBn(lightboxIdx + 1)} / {toBn(lightboxPhotos.length)}
                </div>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

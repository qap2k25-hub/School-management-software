'use client';

// Video gallery homepage section (approved mockup
// video-gallery-v1.html, 2026-12-21; v2 batch-10, 2026-12-22),
// below the events in both homepage templates: featured latest
// video big with a "সর্বশেষ ভিডিও" badge + max 2 side cards,
// "আরো ভিডিও দেখুন" expands the rest in a grid below; card titles
// clamp to 2 lines (batch10.css). Every video
// is admin data from /api/public/video-gallery (edited in
// /video-gallery) — YouTube/Facebook link, optional custom
// thumbnail (else YouTube's own cover), optional duration label.
// Tapping a card opens a modal embed; the embed URL is rebuilt
// here from the validated host + video id, never taken raw from
// the stored link. No active videos = section hidden.
import { useEffect, useState } from 'react';
import { api, type PublicVideo } from '@/lib/api';
import { MONTHS_BN, toBn } from '@/lib/utils';
import './batch10.css';

const YOUTUBE_HOSTS = new Set([
  'youtube.com', 'www.youtube.com', 'm.youtube.com', 'music.youtube.com',
  'youtube-nocookie.com', 'www.youtube-nocookie.com', 'youtu.be',
]);
const FACEBOOK_HOSTS = new Set([
  'facebook.com', 'www.facebook.com', 'm.facebook.com', 'web.facebook.com',
  'fb.watch', 'www.fb.watch',
]);

// Same validation as the backend (routes/videoGallery.ts): returns
// the platform + a safe embed URL, or null for anything else.
function videoEmbed(raw: string): { platform: 'youtube' | 'facebook'; embed: string; ytId: string } | null {
  let u: URL;
  try {
    u = new URL(raw.trim());
  } catch {
    return null;
  }
  if (u.protocol !== 'https:' && u.protocol !== 'http:') return null;
  const host = u.hostname.toLowerCase();
  const parts = u.pathname.split('/').filter(Boolean);
  if (YOUTUBE_HOSTS.has(host)) {
    const id =
      host === 'youtu.be'
        ? parts[0] || ''
        : u.searchParams.get('v') ||
          (['shorts', 'live', 'embed', 'v'].includes(parts[0]) ? parts[1] || '' : '');
    if (!/^[A-Za-z0-9_-]{6,20}$/.test(id)) return null;
    return {
      platform: 'youtube',
      ytId: id,
      embed: `https://www.youtube-nocookie.com/embed/${id}?autoplay=1&rel=0`,
    };
  }
  if (FACEBOOK_HOSTS.has(host)) {
    const v = u.searchParams.get('v') || '';
    const ok =
      (parts[0] === 'watch' && /^[0-9]{5,}$/.test(v)) ||
      (parts.includes('videos') && /^[0-9]{5,}$/.test(parts[parts.indexOf('videos') + 1] || '')) ||
      ((parts[0] === 'reel' || parts[0] === 'reels') && /^[0-9]{5,}$/.test(parts[1] || '')) ||
      (parts[0] === 'share' && ['v', 'r'].includes(parts[1]) && /^[A-Za-z0-9_-]{5,}$/.test(parts[2] || '')) ||
      (host.endsWith('fb.watch') && /^[A-Za-z0-9_-]{5,}$/.test(parts[0] || ''));
    if (!ok) return null;
    return {
      platform: 'facebook',
      ytId: '',
      embed: `https://www.facebook.com/plugins/video.php?href=${encodeURIComponent(u.toString())}&show_text=false&autoplay=true`,
    };
  }
  return null;
}

function dateBn(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return `${toBn(d.getDate())} ${MONTHS_BN[d.getMonth()]} ${toBn(d.getFullYear())}`;
}

const YtIcon = (
  <svg viewBox="0 0 24 24" fill="#ff3b30" aria-hidden="true"><path d="M23 7.2s-.2-1.6-.9-2.3c-.9-.9-1.9-.9-2.4-1C16.6 3.6 12 3.6 12 3.6s-4.6 0-7.7.3c-.5.1-1.5.1-2.4 1-.7.7-.9 2.3-.9 2.3S.8 9.1.8 11v1.8c0 1.9.2 3.8.2 3.8s.2 1.6.9 2.3c.9.9 2 .9 2.6 1 1.9.2 7.5.3 7.5.3s4.6 0 7.7-.3c.5-.1 1.5-.1 2.4-1 .7-.7.9-2.3.9-2.3s.2-1.9.2-3.8V11c0-1.9-.2-3.8-.2-3.8zM9.8 15.1V8.4l6.3 3.4-6.3 3.3z" /></svg>
);
const FbIcon = (
  <svg viewBox="0 0 24 24" fill="#4da3ff" aria-hidden="true"><path d="M22 12a10 10 0 1 0-11.6 9.9v-7H7.9V12h2.5V9.8c0-2.5 1.5-3.9 3.8-3.9 1.1 0 2.2.2 2.2.2v2.5h-1.3c-1.2 0-1.6.8-1.6 1.6V12h2.8l-.4 2.9h-2.4v7A10 10 0 0 0 22 12z" /></svg>
);
const PlayIcon = (
  <svg viewBox="0 0 24 24" fill="#fff" aria-hidden="true"><path d="M8 5v14l11-7z" /></svg>
);

export default function VideoGallerySection({ variant }: { variant: 'green' | 'classic' }) {
  const [videos, setVideos] = useState<PublicVideo[]>([]);
  const [showAll, setShowAll] = useState(false);
  const [open, setOpen] = useState<PublicVideo | null>(null);

  useEffect(() => {
    let cancelled = false;
    api.publicVideoGallery().then((r) => {
      if (!cancelled && r.ok) setVideos((r.data || []).filter((v) => videoEmbed(v.url)));
    });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(null);
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [open]);

  if (!videos.length) return null;

  const featured = videos[0];
  // v2: side column holds max 2 videos; everything after them is
  // behind "আরো ভিডিও দেখুন".
  const side = videos.slice(1, 3);
  const rest = videos.slice(3);

  const card = (v: PublicVideo, big: boolean) => {
    const info = videoEmbed(v.url);
    if (!info) return null;
    const thumb = v.thumbnail || (info.ytId ? `https://i.ytimg.com/vi/${info.ytId}/hqdefault.jpg` : '');
    return (
      <button
        type="button"
        className={`vg-card${big ? ' vg-card-big' : ''}`}
        key={v.id}
        onClick={() => setOpen(v)}
        aria-label={v.title}
      >
        <span className="vg-thumb">
          {thumb ? (
            <img src={thumb} alt={v.title} loading="lazy" draggable={false} />
          ) : (
            <span className="vg-thumb-empty" aria-hidden="true" />
          )}
          <span className="vg-src">
            {info.platform === 'youtube' ? YtIcon : FbIcon}
            {info.platform === 'youtube' ? 'YouTube' : 'Facebook'}
          </span>
          <span className="vg-play">{PlayIcon}</span>
          {big ? <span className="vg-latest-badge">সর্বশেষ ভিডিও</span> : null}
          {big && v.title ? <span className="vg-cap">{v.title}</span> : null}
          {v.duration ? <span className="vg-dur">{toBn(v.duration)}</span> : null}
        </span>
        <span className="vg-meta">
          <span className="vg-meta-title">{v.title}</span>
          <span className="vg-meta-date">{dateBn(v.createdAt)}</span>
        </span>
      </button>
    );
  };

  const openInfo = open ? videoEmbed(open.url) : null;

  const inner = (
    <>
      <div className="vg-label">আমাদের ভিডিও</div>
      <h2 className="vg-title">
        ভিডিও <span className="vg-title-gold">গ্যালারি</span>
      </h2>
      <p className="vg-sub">প্রতিষ্ঠানের অনুষ্ঠান ও কার্যক্রমের ভিডিও দেখুন</p>
      <div className={`vg-grid${side.length ? '' : ' vg-grid-single'}`}>
        {card(featured, true)}
        {side.length > 0 && <div className="vg-side b10-vg-side">{side.map((v) => card(v, false))}</div>}
      </div>
      {showAll && rest.length > 0 && (
        <div className="vg-more-grid">{rest.map((v) => card(v, false))}</div>
      )}
      {rest.length > 0 && (
        <button type="button" className="vg-more" onClick={() => setShowAll(!showAll)}>
          {showAll ? 'কম ভিডিও দেখুন ↑' : `আরো ভিডিও দেখুন (${toBn(rest.length)}) →`}
        </button>
      )}
      {open && openInfo && (
        <div className="vg-overlay" onClick={() => setOpen(null)}>
          <div
            className="vg-modal"
            onClick={(e) => e.stopPropagation()}
            role="dialog"
            aria-modal="true"
            aria-label={open.title}
          >
            <button type="button" className="vg-close" aria-label="বন্ধ করুন" onClick={() => setOpen(null)}>
              ✕
            </button>
            <div className="vg-frame">
              <iframe
                src={openInfo.embed}
                title={open.title}
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                allowFullScreen
              />
            </div>
            <b className="vg-modal-title">{open.title}</b>
          </div>
        </div>
      )}
    </>
  );

  return variant === 'green' ? (
    <section className="nt-sec vg-sec" id="videos">
      {inner}
    </section>
  ) : (
    <section className="pub-section vg-sec vg-classic reveal" id="videos">
      {inner}
    </section>
  );
}

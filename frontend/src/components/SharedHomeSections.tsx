'use client';

// Shared homepage sections (batch-10, 2026-12-22) so division /
// class / admission pages can reuse the exact green-gold homepage
// blocks without copying them: events (design-3 featured + list,
// lightbox + all-events modal), guardians' words, students' words
// and map + contact. Same nt-* classes and same data APIs as
// template/NewHomepage (api.publicEvents / publicTestimonials /
// usePublicInfo) — every value is DB data, an empty section hides
// itself, nothing institution-specific is hardcoded. Both
// testimonial sections are swipe tracks; the map sits on top on
// mobile (b10-map-top-mobile in batch10.css).
import { useEffect, useState } from 'react';
import {
  api,
  type PublicEvent,
  type PublicTestimonial,
} from '@/lib/api';
import { usePublicInfo } from '@/lib/usePublicInfo';
import { fmtDateBn, telHref, toBn } from '@/lib/utils';
import { NewSocialRow } from './template/NewHeader';
import './batch10.css';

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

function SectionHead({ eyebrow, title }: { eyebrow: string; title: string }) {
  return (
    <>
      <div className="nt-eyebrow">{eyebrow}</div>
      <h3 className="nt-sec-title">{title}</h3>
    </>
  );
}

// One fetch per page load shared by every mounted section (the
// guardians + students sections would otherwise fetch the same
// testimonials twice). The institution is fixed by the domain, so
// the module cache never mixes institutions.
let eventsCache: PublicEvent[] | null = null;
let eventsInflight: Promise<PublicEvent[] | null> | null = null;
function fetchEvents(): Promise<PublicEvent[] | null> {
  if (eventsCache) return Promise.resolve(eventsCache);
  if (eventsInflight) return eventsInflight;
  eventsInflight = api
    .publicEvents()
    .then((r) => {
      eventsInflight = null;
      if (r.ok) {
        eventsCache = r.data.filter((e) => e.image);
        return eventsCache;
      }
      return null;
    })
    .catch(() => {
      eventsInflight = null;
      return null;
    });
  return eventsInflight;
}

let testimonialsCache: PublicTestimonial[] | null = null;
let testimonialsInflight: Promise<PublicTestimonial[] | null> | null = null;
function fetchTestimonials(): Promise<PublicTestimonial[] | null> {
  if (testimonialsCache) return Promise.resolve(testimonialsCache);
  if (testimonialsInflight) return testimonialsInflight;
  testimonialsInflight = api
    .publicTestimonials()
    .then((r) => {
      testimonialsInflight = null;
      if (r.ok) {
        testimonialsCache = r.data;
        return testimonialsCache;
      }
      return null;
    })
    .catch(() => {
      testimonialsInflight = null;
      return null;
    });
  return testimonialsInflight;
}

function useEvents(initial?: PublicEvent[]): PublicEvent[] {
  const [events, setEvents] = useState<PublicEvent[]>(
    () => eventsCache ?? (initial ?? []).filter((e) => e.image),
  );
  useEffect(() => {
    let cancelled = false;
    fetchEvents().then((d) => {
      if (!cancelled && d) setEvents(d);
    });
    return () => {
      cancelled = true;
    };
  }, []);
  return events;
}

function useTestimonials(initial?: PublicTestimonial[]): PublicTestimonial[] {
  const [testimonials, setTestimonials] = useState<PublicTestimonial[]>(
    () => testimonialsCache ?? initial ?? [],
  );
  useEffect(() => {
    let cancelled = false;
    fetchTestimonials().then((d) => {
      if (!cancelled && d) setTestimonials(d);
    });
    return () => {
      cancelled = true;
    };
  }, []);
  return testimonials;
}

// Same guardian/student split as NewHomepage: testimonials whose
// class label says অভিভাবক are the guardians'; with no guardian
// entries and more than 3 student entries, the list is halved so
// both sections still show (guardians first half, students rest).
function splitTestimonials(testimonials: PublicTestimonial[]) {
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
  return { guardiansToShow, studentsToShow };
}

// Events — design 3 featured + list (approved event-design-3
// mockups, 2026-12-20), identical to NewHomepage: latest event
// featured, next two as rows, third row is the collage
// "আরো ইভেন্ট দেখুন" card when 2+ events remain after them (one
// remaining event shows as a normal third row). Tap opens the
// lightbox (multi-photo, swipe / arrows / dots); the collage card
// opens the all-events modal. DB events with photos only; hidden
// when none.
export function EventsSection({ initialEvents }: { initialEvents?: PublicEvent[] }) {
  const events = useEvents(initialEvents);
  const [lightbox, setLightbox] = useState<PublicEvent | null>(null);
  const [lightboxIdx, setLightboxIdx] = useState(0);
  const [showAllEvents, setShowAllEvents] = useState(false);
  const lightboxPhotos = lightbox
    ? lightbox.images && lightbox.images.length
      ? lightbox.images
      : [lightbox.image]
    : [];
  const openLightbox = (e: PublicEvent) => {
    setLightboxIdx(0);
    setLightbox(e);
  };
  const stepLightbox = (dir: 1 | -1) => {
    if (lightboxPhotos.length < 2) return;
    setLightboxIdx((i) => (i + dir + lightboxPhotos.length) % lightboxPhotos.length);
  };

  useEffect(() => {
    if (!lightbox && !showAllEvents) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setLightbox(null);
        setShowAllEvents(false);
      }
      if (e.key === 'ArrowRight') stepLightbox(1);
      if (e.key === 'ArrowLeft') stepLightbox(-1);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
    // stepLightbox only depends on the open event's photo count.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lightbox, showAllEvents, lightboxPhotos.length]);

  const featuredEvent = events[0] || null;
  if (!featuredEvent) return null;
  const listedEvents = events.slice(1, 3);
  const remainingEvents = events.slice(3);
  const moreEvents = remainingEvents.length >= 2 ? remainingEvents : [];
  const thirdEvent = remainingEvents.length === 1 ? remainingEvents[0] : null;

  const eventRow = (e: PublicEvent) => (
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
  );

  return (
    <>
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
              {listedEvents.map(eventRow)}
              {thirdEvent && eventRow(thirdEvent)}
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
    </>
  );
}

// Guardians' words — swipeable cards (batch-10: was a static
// 3-column grid on the homepage; now the same swipe track as the
// students' section, nt-swipe-sec cream full-bleed background).
export function GuardiansSection({
  initialTestimonials,
}: {
  initialTestimonials?: PublicTestimonial[];
}) {
  const testimonials = useTestimonials(initialTestimonials);
  const { guardiansToShow } = splitTestimonials(testimonials);
  if (!guardiansToShow.length) return null;
  return (
    <section className="nt-sec nt-swipe-sec nt-bg-cream b10-guardians-sec">
      <SectionHead eyebrow="অভিভাবকদের কথা" title="যা বলছেন অভিভাবকগণ" />
      <div className="nt-student-track">
        {guardiansToShow.map((t) => (
          <article key={t.id} className="nt-testi b10-swipe-card">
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
      <div className="nt-swipe-hint">← ডানে-বামে সোয়াইপ করুন →</div>
    </section>
  );
}

// Students' words — swipeable square cards, identical to
// NewHomepage.
export function StudentsSection({
  initialTestimonials,
}: {
  initialTestimonials?: PublicTestimonial[];
}) {
  const testimonials = useTestimonials(initialTestimonials);
  const { studentsToShow } = splitTestimonials(testimonials);
  if (!studentsToShow.length) return null;
  return (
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
  );
}

// Map + contact — identical to NewHomepage (map query prefers the
// admin-pasted Maps link's coordinates, then the DB pin, then the
// institution address; never another institution's data), with
// b10-map-top-mobile so the map is on top on phones. All values
// from this institution's DB settings via usePublicInfo.
export function LocationSection() {
  const info = usePublicInfo();
  const lat = (info?.mapLat || '').trim();
  const lng = (info?.mapLng || '').trim();
  const hasMap = !!lat && !!lng && !Number.isNaN(Number(lat)) && !Number.isNaN(Number(lng));
  const mapAddress = (info?.address || '').replace(/^ঠিকানা\s*:\s*/, '').trim();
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

  if (!(mapQuery || info?.phone || info?.email)) return null;
  return (
    <section className="nt-sec nt-mapsec" id="contact">
      <SectionHead eyebrow="যোগাযোগ" title="আমাদের অবস্থান" />
      <div className="nt-mapgrid b10-map-top-mobile">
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
  );
}

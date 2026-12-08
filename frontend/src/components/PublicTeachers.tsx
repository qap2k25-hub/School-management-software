'use client';

import { useEffect, useState } from 'react';
import { api, type ApiResult, type PublicInfo } from '@/lib/api';
import { useLang } from '@/lib/i18n';
import { EmptyState } from '@/components/graphics';

// Graduation-cap icon — same as the homepage teachers section.
const icTeacher = (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M12 4 2.5 9 12 14l9.5-5L12 4z" />
    <path d="M6.5 11.5V16c0 1.5 2.5 2.5 5.5 2.5s5.5-1 5.5-2.5v-4.5" />
    <path d="M21 9v5" />
  </svg>
);

// WhatsApp brand glyph (filled) — the teacher mobile number links to wa.me.
const icWhatsApp = (
  <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
    <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413z" />
  </svg>
);

const icChevron = (
  <svg className="pub-chev" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="m6 9 6 6 6-6" />
  </svg>
);

// Bengali digits → ASCII, then a wa.me link for a Bangladeshi mobile
// (০১৩০০-৯৪৯২৫১ → https://wa.me/8801300949251).
const BN_DIGITS: Record<string, string> = { '০': '0', '১': '1', '২': '2', '৩': '3', '৪': '4', '৫': '5', '৬': '6', '৭': '7', '৮': '8', '৯': '9' };
const waLink = (mobile: string) => {
  const d = mobile.replace(/[০-৯]/g, (c) => BN_DIGITS[c] || c).replace(/\D/g, '');
  if (!d) return '';
  const intl = d.startsWith('880') ? d : d.startsWith('0') ? '880' + d.slice(1) : '880' + d;
  return 'https://wa.me/' + intl;
};

// Public teachers — the coaching division's teachers: circular photo
// (graduation-cap fallback), tap a name to expand ONLY শিক্ষাগত যোগ্যতা
// + মোবাইল, with a WhatsApp icon linking to wa.me.
// Moved verbatim from the homepage into the coaching division page: same
// PublicInfo data, same expand behaviour, same teacher grid.
// NOTE: no .reveal classes here — the division page has no scroll-reveal
// observer, and .reveal defaults to opacity: 0 (invisible).
export default function PublicTeachers({ title }: { title?: string }) {
  const { t } = useLang();
  const [info, setInfo] = useState<PublicInfo | null>(null);
  const [infoLoading, setInfoLoading] = useState(true);
  const [openTeacher, setOpenTeacher] = useState<number | null>(null);

  useEffect(() => {
    let cancelled = false;
    // One retry per call: on a cold start the first request can fail or
    // time out while Neon wakes from scale-to-zero; the retry lands on a
    // warm function/DB and succeeds.
    const withRetry = async <T,>(
      fn: () => Promise<ApiResult<T>>,
      onOk: (d: T) => void,
      setLoading: (b: boolean) => void,
    ) => {
      const r1 = await fn();
      if (cancelled) return;
      if (r1.ok) {
        onOk(r1.data);
        setLoading(false);
        return;
      }
      await new Promise((res) => setTimeout(res, 2000));
      if (cancelled) return;
      const r2 = await fn();
      if (cancelled) return;
      if (r2.ok) onOk(r2.data);
      setLoading(false);
    };
    withRetry(api.publicInfo, setInfo, setInfoLoading);
    return () => {
      cancelled = true;
    };
  }, []);

  const teachers = info?.teachers || [];

  return (
    <>
      <h2 id="teachers">{title || t('আমাদের শিক্ষকবৃন্দ')}</h2>
      {infoLoading ? (
        <p className="muted">{t('লোড হচ্ছে…')}</p>
      ) : teachers.length === 0 ? (
        <EmptyState kind="teachers">{t('কোনো শিক্ষকের তথ্য পাওয়া যায়নি।')}</EmptyState>
      ) : (
        <div className="teacher-grid">
          {teachers.map((tc, i) => {
            const hasDetails = !!(tc.qualifications || tc.mobile);
            const open = openTeacher === i;
            const wa = tc.mobile ? waLink(tc.mobile) : '';
            return (
              <div className="teacher-card" key={tc.name + '-' + i}>
                {hasDetails ? (
                  <button
                    type="button"
                    className="teacher-head"
                    onClick={() => setOpenTeacher(open ? null : i)}
                    aria-expanded={open}
                  >
                    {tc.photo ? (
                      <img className="teacher-photo" src={tc.photo} alt="" loading="lazy" />
                    ) : (
                      <span className="teacher-ic" aria-hidden="true">{icTeacher}</span>
                    )}
                    <b>{tc.name}</b>
                    <span className={'teacher-chev' + (open ? ' open' : '')} aria-hidden="true">{icChevron}</span>
                  </button>
                ) : (
                  <div className="teacher-head static">
                    {tc.photo ? (
                      <img className="teacher-photo" src={tc.photo} alt="" loading="lazy" />
                    ) : (
                      <span className="teacher-ic" aria-hidden="true">{icTeacher}</span>
                    )}
                    <b>{tc.name}</b>
                  </div>
                )}
                {open && hasDetails && (
                  <div className="teacher-details">
                    {tc.qualifications && (
                      <div className="teacher-detail">
                        <span className="td-ic" aria-hidden="true">{icTeacher}</span>
                        <div>
                          <small>{t('শিক্ষাগত যোগ্যতা')}</small>
                          <p>{tc.qualifications}</p>
                        </div>
                      </div>
                    )}
                    {tc.mobile && (
                      wa ? (
                        <a className="teacher-detail td-link" href={wa} target="_blank" rel="noreferrer">
                          <span className="td-ic wa" aria-hidden="true">{icWhatsApp}</span>
                          <div>
                            <small>{t('মোবাইল')}</small>
                            <p>{tc.mobile}</p>
                          </div>
                        </a>
                      ) : (
                        <div className="teacher-detail">
                          <span className="td-ic wa" aria-hidden="true">{icWhatsApp}</span>
                          <div>
                            <small>{t('মোবাইল')}</small>
                            <p>{tc.mobile}</p>
                          </div>
                        </div>
                      )
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </>
  );
}

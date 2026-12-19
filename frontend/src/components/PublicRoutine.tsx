'use client';

import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import InstitutionLogo from '@/components/InstitutionLogo';
import { api, type ApiResult, type RoutineData } from '@/lib/api';
import { useLang } from '@/lib/i18n';
import { addDays, dayIndexFromDate, DAY_NAMES, fmtDateBn, toBn } from '@/lib/utils';
import { usePublicCoachingClasses } from '@/lib/useClasses';
import { usePublicInfo } from '@/lib/usePublicInfo';
import { useInstitutionIdentity } from '@/lib/institutionIdentity';
import { EmptyState } from '@/components/graphics';

// Layout effect on the client only (avoids the SSR useLayoutEffect warning).
const useIsomorphicLayoutEffect = typeof window !== 'undefined' ? useLayoutEffect : useEffect;

const classLabel = (c: string, lang: string, t: (s: string) => string, label?: string) =>
  lang === 'bn' ? (label || c) + ' ' + t('শ্রেণি') : 'Class ' + c;

// Public class routine — the dated timetable (class pills + routine sheet).
// Moved verbatim from the homepage into the coaching division page: same
// RoutineData, same sheet, same fit-to-width scaling on phones.
// NOTE: no .reveal classes here — the division page has no scroll-reveal
// observer, and .reveal defaults to opacity: 0 (invisible).
// fixedClass (student dashboard): lock the sheet to one class and hide the
// class pills — the student only ever sees their own class's routine.
export default function PublicRoutine({
  fixedClass,
  hideTitle,
  hideDivisionLine,
}: {
  fixedClass?: string;
  // New template class page: it already shows its own routine heading,
  // and a single-division site must not show the word বিভাগ.
  hideTitle?: boolean;
  hideDivisionLine?: boolean;
}) {
  const { t, lang } = useLang();
  const info = usePublicInfo();
  const identity = useInstitutionIdentity();
  const { classes: coachingClasses } = usePublicCoachingClasses();
  const [routine, setRoutine] = useState<RoutineData | null>(null);
  const [routineLoading, setRoutineLoading] = useState(true);
  const [selClass, setSelClass] = useState<string>(fixedClass || 'Eight');
  const fitRef = useRef<HTMLDivElement | null>(null);
  const sheetRef = useRef<HTMLDivElement | null>(null);
  const [fit, setFit] = useState({ scale: 1, height: 0 });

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
    withRetry(api.publicRoutine, setRoutine, setRoutineLoading);
    return () => {
      cancelled = true;
    };
  }, []);

  // A class pill on the coaching division page can select this class:
  // the page dispatches 'qap:routine-class' with the class key. Ignored
  // when fixedClass locks the sheet (student dashboard).
  useEffect(() => {
    if (fixedClass) return;
    const onSel = (e: Event) => {
      const cls = (e as CustomEvent<string>).detail;
      if (typeof cls === 'string' && cls) setSelClass(cls);
    };
    window.addEventListener('qap:routine-class', onSel);
    return () => window.removeEventListener('qap:routine-class', onSel);
  }, [fixedClass]);

  // Fit-to-width: scale the routine sheet down on narrow screens (phones)
  // so the whole sheet is visible with nothing cut off — same behaviour as
  // the management routine page. Desktop is untouched (scale 1).
  useIsomorphicLayoutEffect(() => {
    const measure = () => {
      const wrap = fitRef.current;
      const sheet = sheetRef.current;
      if (!wrap || !sheet) return;
      const wrapW = wrap.clientWidth;
      const sheetW = sheet.scrollWidth;
      if (sheetW <= wrapW) {
        setFit((f) => (f.scale === 1 ? f : { scale: 1, height: 0 }));
        return;
      }
      const scale = Math.max(0.2, Math.min(1, (wrapW - 12) / sheetW));
      setFit({ scale, height: Math.ceil(sheet.offsetHeight * scale) + 12 });
    };
    measure();
    const ro = new ResizeObserver(measure);
    if (fitRef.current) ro.observe(fitRef.current);
    if (sheetRef.current) ro.observe(sheetRef.current);
    window.addEventListener('resize', measure);
    window.addEventListener('orientationchange', measure);
    return () => {
      ro.disconnect();
      window.removeEventListener('resize', measure);
      window.removeEventListener('orientationchange', measure);
    };
  }, [routine, selClass]);

  const periods = useMemo(() => {
    if (!routine) return [1, 2, 3];
    const maxP = Math.max(
      0,
      ...routine.savedCells.filter((x) => x.className === selClass).map((x) => Number(x.period)),
      routine.periodTimes.length,
    );
    const n = Math.max(1, maxP);
    return Array.from({ length: n }, (_, i) => i + 1);
  }, [routine, selClass]);

  const timeFor = (p: number) =>
    routine?.periodTimes.find((x) => Number(x.period) === p) || { start: '', end: '' };

  const cellFor = (dayIndex: number, period: number) =>
    routine?.savedCells.find((x) => x.className === selClass && x.dayIndex === dayIndex && Number(x.period) === period);

  const datedRows = () => {
    if (!routine) return [] as { di: number; date: string }[];
    const rows: { di: number; date: string }[] = [];
    for (let i = 0; i < routine.rangeDays; i++) {
      const d = addDays(routine.rangeStart, i);
      rows.push({ di: dayIndexFromDate(d), date: d });
    }
    return rows;
  };

  return (
    <>
      {!hideTitle && <h2 id="routine">{t('ক্লাসের রুটিন')}</h2>}
      {!fixedClass && (
        <div className="pub-class-pills">
          {coachingClasses.map((c) => (
            <button
              type="button"
              key={c.name}
              className={selClass === c.name ? 'btn small' : 'btn small secondary'}
              onClick={() => setSelClass(c.name)}
            >
              {classLabel(c.name, lang, t, c.labelBn)}
            </button>
          ))}
        </div>
      )}
      {!routine && routineLoading ? (
        <p className="muted">{t('লোড হচ্ছে…')}</p>
      ) : !routine ? (
        <EmptyState kind="generic">{t('রুটিন এখনো প্রকাশিত হয়নি।')}</EmptyState>
      ) : (
        <div
          className={'routine-fit' + (fit.scale < 1 ? ' fitted' : '')}
          ref={fitRef}
          style={fit.scale < 1 ? { height: fit.height } : undefined}
        >
          <div
            className="routine-sheet"
            ref={sheetRef}
            style={fit.scale < 1 ? { transform: 'scale(' + fit.scale + ')', transformOrigin: 'top left' } : undefined}
          >
            <div className="wm">
              <InstitutionLogo alt="" />
            </div>
            <div className="routine-head">
              <div className="en">{info?.instituteNameEn ? info.instituteNameEn.toUpperCase() + (identity.isCustomer ? '' : ' (QAP)') : ''}</div>
              <div style={{ fontWeight: 700 }}>{info?.instituteName || '—'}</div>
              {!hideDivisionLine && identity.known && !identity.isCustomer && <div>{t('আদর্শ কোচিং বিভাগ')}</div>}
              <div>{info?.address || '—'}</div>
            </div>
            <div className="routine-classline">
              {t('শ্রেণীঃ')} {selClass}
            </div>
            <table className="routine-table">
              <thead>
                <tr>
                  <th rowSpan={3} className="corner-cell" style={{ width: 110 }}>
                    <span className="c-tr">{t('সময়')}</span>
                    <span className="c-bl">{t('বার')}</span>
                  </th>
                  <th colSpan={periods.length}>{t('সকাল')}</th>
                </tr>
                <tr>
                  {periods.map((p) => {
                    const tt = timeFor(p);
                    return (
                      <th key={p}>
                        {toBn(tt.start)}-{toBn(tt.end)}
                      </th>
                    );
                  })}
                </tr>
                <tr>
                  {periods.map((p) => (
                    <th key={p}>{t('{n}ম ঘণ্টা', { n: toBn(p) })}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {datedRows().map((r, idx) => {
                  const dayName = DAY_NAMES[r.di];
                  const isExam = dayName === 'সোমবার';
                  const isOff = dayName === 'রবিবার';
                  const dayCell = (
                    <td className="daycol">
                      {dayName}
                      <br />
                      <span style={{ fontWeight: 400, fontSize: 12 }}>{fmtDateBn(r.date)}</span>
                    </td>
                  );
                  if (isExam)
                    return (
                      <tr key={'ex-' + idx}>
                        {dayCell}
                        <td className="off" colSpan={periods.length}>
                          {t('পরীক্ষা')}
                        </td>
                      </tr>
                    );
                  if (isOff)
                    return (
                      <tr key={'off-' + idx}>
                        {dayCell}
                        <td className="off" colSpan={periods.length}>
                          {t('ছুটি')}
                        </td>
                      </tr>
                    );
                  return (
                    <tr key={'d-' + idx}>
                      {dayCell}
                      {periods.map((p) => {
                        const v = cellFor(r.di, p);
                        return (
                          <td key={p} className="cell pub-cell">
                            {v?.subject ? (
                              <>
                                <div className="subj">{v.subject}</div>
                                <div className="tchr">({v.teacher || '—'})</div>
                              </>
                            ) : (
                              <span className="muted">—</span>
                            )}
                          </td>
                        );
                      })}
                    </tr>
                  );
                })}
              </tbody>
            </table>
            <p style={{ marginTop: 10 }}>{t('বিঃদ্রঃ রুটিন পরিবর্তনশীল; পরীক্ষার দিন ও ছুটির দিনে ক্লাস হবে না।')}</p>
          </div>
        </div>
      )}
    </>
  );
}

'use client';

import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import InstitutionLogo from '@/components/InstitutionLogo';
import { api, type PeriodTime, type RoutineCell, type RoutineData, type Subject, type Teacher } from '@/lib/api';
import { useLang, useFmt } from '@/lib/i18n';
import { addDays, dayIndexFromDate, DAY_NAMES, fmtDateBn, toBn } from '@/lib/utils';
import { useDivisionClasses, useSelectedDivisionKey } from '@/lib/useClasses';
import { usePublicInfo } from '@/lib/usePublicInfo';
import { useInstitutionIdentity } from '@/lib/institutionIdentity';

// Layout effect on the client only (avoids the SSR useLayoutEffect warning).
// Used to measure the routine sheet before paint so it never flashes unscaled.
const useIsomorphicLayoutEffect = typeof window !== 'undefined' ? useLayoutEffect : useEffect;

const key = (c: string, d: number, p: number) => c + '|' + d + '|' + p;
const WEEK_ORDER = [5, 6, 0, 1, 2, 3, 4]; // বৃহস্পতিবার..বুধবার

interface DraftCell {
  subject: string;
  teacher: string;
}

interface EditState {
  dayIndex: number;
  period: number;
  subject: string;
  teacher: string;
}

interface DatedRow {
  di: number;
  date?: string;
}

export default function RoutinePage() {
  const { t } = useLang();
  const fmt = useFmt();
  const info = usePublicInfo();
  const identity = useInstitutionIdentity();
  const divisionKey = useSelectedDivisionKey();
  const { names: classNames, labelBn } = useDivisionClasses(divisionKey);
  const [saved, setSaved] = useState<RoutineCell[] | null>(null);
  const [draft, setDraft] = useState<Record<string, DraftCell>>({});
  const [savedTimes, setSavedTimes] = useState<PeriodTime[]>([]);
  const [times, setTimes] = useState<PeriodTime[]>([]);
  // Range comes from DB (RoutineMeta via bootstrap/routine API).
  const [rangeDays, setRangeDays] = useState(0);
  const [rangeStart, setRangeStart] = useState('');
  const [savedRange, setSavedRange] = useState({ rangeDays: 0, rangeStart: '' });
  const [cls, setCls] = useState('Eight');
  const [view, setView] = useState<'weekly' | 'dated'>('dated');
  const [periodCounts, setPeriodCounts] = useState<Record<string, number>>({});
  const [savedCounts, setSavedCounts] = useState<Record<string, number>>({});
  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [teachers, setTeachers] = useState<Teacher[]>([]);
  const [edit, setEdit] = useState<EditState | null>(null);
  const [err, setErr] = useState('');
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);
  const [confirmRemove, setConfirmRemove] = useState(false);
  const fitRef = useRef<HTMLDivElement | null>(null);
  const sheetRef = useRef<HTMLDivElement | null>(null);
  const [fit, setFit] = useState({ scale: 1, height: 0 });

  const load = async () => {
    const r = await api.get<RoutineData>('/api/routine');
    if (!r.ok) {
      setErr(r.error);
      return;
    }
    const d = r.data;
    const m: Record<string, DraftCell> = {};
    const counts: Record<string, number> = {};
    d.savedCells.forEach((c) => {
      m[key(c.className, c.dayIndex, c.period)] = { subject: c.subject || '', teacher: c.teacher || '' };
      counts[c.className] = Math.max(counts[c.className] || 0, Number(c.period));
    });
    classNames.forEach((c) => {
      if (!counts[c]) counts[c] = 3;
    });
    setSaved(d.savedCells);
    setDraft(m);
    setSavedTimes(d.periodTimes);
    setTimes(d.periodTimes);
    setRangeDays(d.rangeDays);
    setRangeStart(d.rangeStart);
    setSavedRange({ rangeDays: d.rangeDays, rangeStart: d.rangeStart });
    setPeriodCounts(counts);
    setSavedCounts({ ...counts });
    const s2 = await api.get<Subject[]>('/api/subjects?division=' + encodeURIComponent(divisionKey));
    if (s2.ok) setSubjects(s2.data);
    const t2 = await api.get<Teacher[]>('/api/teachers');
    if (t2.ok) setTeachers(t2.data);
  };

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Fit-to-width: scale the A4 routine sheet down on narrow screens (phones)
  // so the whole sheet is visible with nothing cut off. When the sheet fits
  // (desktop), scale stays 1 and no height is forced — desktop is untouched.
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
  }, [saved]);

  const dirtyKeys = useMemo(() => {
    if (!saved) return new Set<string>();
    const s = new Set<string>();
    const all = new Set([...Object.keys(draft)]);
    saved.forEach((c) => all.add(key(c.className, c.dayIndex, c.period)));
    all.forEach((k) => {
      const [c, di, p] = k.split('|');
      const sv = saved.find((x) => x.className === c && String(x.dayIndex) === di && String(x.period) === p);
      const dv = draft[k] || { subject: '', teacher: '' };
      if ((sv?.subject || '') !== dv.subject || (sv?.teacher || '') !== dv.teacher) s.add(k);
    });
    return s;
  }, [draft, saved]);

  const timesDirty = JSON.stringify(times) !== JSON.stringify(savedTimes);
  const countsDirty = JSON.stringify(periodCounts) !== JSON.stringify(savedCounts);
  const rangeDirty = rangeDays !== savedRange.rangeDays || rangeStart !== savedRange.rangeStart;
  const dirtyCount = dirtyKeys.size + (timesDirty ? 1 : 0) + (countsDirty ? 1 : 0) + (rangeDirty ? 1 : 0);

  const periods = Array.from({ length: periodCounts[cls] || 3 }, (_, i) => i + 1);
  const timeFor = (p: number) => times.find((t) => Number(t.period) === p) || { start: '', end: '' };

  const conflictFor = (dayIndex: number, period: number, teacher: string, excludeClass: string): string | null => {
    if (!teacher) return null;
    for (const k of Object.keys(draft)) {
      const [c, di, p] = k.split('|');
      if (c !== excludeClass && Number(di) === dayIndex && Number(p) === period && draft[k].teacher === teacher && (draft[k].subject || draft[k].teacher))
        return c;
    }
    return null;
  };

  const openCell = (dayIndex: number, period: number) => {
    const cur = draft[key(cls, dayIndex, period)] || { subject: '', teacher: '' };
    setEdit({ dayIndex, period, subject: cur.subject, teacher: cur.teacher });
  };

  const saveCell = () => {
    if (!edit) return;
    const conf = conflictFor(edit.dayIndex, edit.period, edit.teacher, cls);
    if (conf) {
      setErr(t('শিক্ষক-সংঘর্ষ: {t} একই সময়ে {c} শ্রেণিতেও আছেন।', { t: edit.teacher, c: conf }));
      return;
    }
    setDraft({ ...draft, [key(cls, edit.dayIndex, edit.period)]: { subject: edit.subject, teacher: edit.teacher } });
    setEdit(null);
    setErr('');
  };

  const addPeriod = () => {
    setPeriodCounts({ ...periodCounts, [cls]: (periodCounts[cls] || 3) + 1 });
    setConfirmRemove(false);
  };

  const removePeriod = () => {
    const n = periodCounts[cls] || 3;
    if (n <= 1) return;
    const occupied = Object.keys(draft).some((k) => {
      const [c, , p] = k.split('|');
      return c === cls && Number(p) === n && (draft[k].subject || draft[k].teacher);
    });
    if (occupied && !confirmRemove) {
      setConfirmRemove(true);
      return;
    }
    const nd = { ...draft };
    Object.keys(nd).forEach((k) => {
      const [c, , p] = k.split('|');
      if (c === cls && Number(p) === n) delete nd[k];
    });
    setDraft(nd);
    setPeriodCounts({ ...periodCounts, [cls]: n - 1 });
    setConfirmRemove(false);
  };

  const saveRoutine = async () => {
    setBusy(true);
    setErr('');
    const cells: { className: string; dayIndex: number; period: number; subject: string; teacher: string }[] = [];
    const cleared: { className: string; dayIndex: number; period: number }[] = [];
    dirtyKeys.forEach((k) => {
      const [c, di, p] = k.split('|');
      const v = draft[k] || { subject: '', teacher: '' };
      if (v.subject || v.teacher)
        cells.push({ className: c, dayIndex: Number(di), period: Number(p), subject: v.subject, teacher: v.teacher });
      else cleared.push({ className: c, dayIndex: Number(di), period: Number(p) });
    });
    // Persist newly added (still empty) periods. A class's period count is
    // derived from its saved cells, so an added period with no edited cell
    // would vanish on reload. Send one empty placeholder cell per new period
    // so the count survives (the row itself renders as an empty cell).
    const cellKeys = new Set(cells.map((c) => c.className + '|' + c.dayIndex + '|' + c.period));
    classNames.forEach((c) => {
      const sc = savedCounts[c] || 3;
      const nc = periodCounts[c] || 3;
      for (let p = sc + 1; p <= nc; p++) {
        const pk = c + '|0|' + p;
        if (!cellKeys.has(pk)) {
          cells.push({ className: c, dayIndex: 0, period: p, subject: '', teacher: '' });
          cellKeys.add(pk);
        }
      }
    });
    const removedPeriods: { className: string; period: number }[] = [];
    classNames.forEach((c) => {
      const sc = savedCounts[c] || 3;
      const nc = periodCounts[c] || 3;
      for (let p = nc + 1; p <= sc; p++) removedPeriods.push({ className: c, period: p });
    });
    const changedTimes = timesDirty ? times : [];
    const r = await api.post<{ routine: RoutineData }>('/api/routine', {
      cells,
      cleared,
      periodTimes: changedTimes,
      removedPeriods,
      rangeDays,
      rangeStart,
    });
    setBusy(false);
    if (!r.ok) {
      setErr(r.error);
      return;
    }
    setMsg(t('রুটিন সংরক্ষিত হয়েছে।'));
    load();
  };

  const discard = () => {
    if (!confirm(t('অসংরক্ষিত সব পরিবর্তন বাতিল করবেন?'))) return;
    load();
    setEdit(null);
    setMsg('');
  };

  const subjectOptions = () => {
    const names = new Set(subjects.filter((s) => s.className === cls).map((s) => s.name));
    Object.values(draft).forEach((v) => {
      if (v.subject) names.add(v.subject);
    });
    return [...names].sort();
  };

  const renderRows = (rows: DatedRow[]) =>
    rows.map((r, idx) => {
      const di = r.di;
      const dayName = fmt.day(di);
      const isExam = view === 'weekly' ? di === 3 : di === 2;
      const isOff = view === 'weekly' ? di === 4 : di === 1;
      const dayCell = (
        <td className="daycol">
          {dayName}
          {r.date ? (
            <>
              <br />
              <span style={{ fontWeight: 400, fontSize: 12 }}>{fmt.date(r.date)}</span>
            </>
          ) : null}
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
            const v = draft[key(cls, di, p)] || { subject: '', teacher: '' };
            const dirty = dirtyKeys.has(key(cls, di, p));
            return (
              <td key={p} className={'cell' + (dirty ? ' dirty' : '')} onClick={() => openCell(di, p)}>
                {v.subject ? (
                  <>
                    <div className="subj">
                      {v.subject}
                      {dirty ? ' *' : ''}
                    </div>
                    <div className="tchr">({v.teacher || '—'})</div>
                  </>
                ) : (
                  <span className="cell-plus" aria-hidden="true">
                    +
                  </span>
                )}
              </td>
            );
          })}
        </tr>
      );
    });

  const datedRows = () => {
    const rows: DatedRow[] = [];
    for (let i = 0; i < rangeDays; i++) {
      const d = addDays(rangeStart, i);
      rows.push({ di: dayIndexFromDate(d), date: d });
    }
    return rows;
  };

  if (!saved) return <p>{t('লোড হচ্ছে…')}</p>;

  return (
    <div>
      <h1 style={{ fontSize: 19 }}>{t('রুটিন')}</h1>
      {err && <div className="err">{err}</div>}
      {msg && <div className="okmsg">{msg}</div>}
      <div className="row no-print">
        <div>
          <label>{t('শ্রেণি')}</label>
          <select
            value={cls}
            onChange={(e) => {
              setCls(e.target.value);
              setEdit(null);
              setConfirmRemove(false);
            }}
          >
            {classNames.map((c) => (
              <option key={c} value={c}>
                {fmt.classLabel(c, labelBn(c))}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label>{t('ভিউ')}</label>
          <select value={view} onChange={(e) => setView(e.target.value as 'weekly' | 'dated')}>
            <option value="weekly">{t('সাপ্তাহিক')}</option>
            <option value="dated">{t('তারিখভিত্তিক')}</option>
          </select>
        </div>
        <div>
          <label>{t('প্রথম দিন')}</label>
          <input type="date" value={rangeStart} onChange={(e) => setRangeStart(e.target.value)} />
        </div>
        <div>
          <label>{t('দিন সংখ্যা (১–৩১)')}</label>
          <input type="number" min="1" max="31" value={rangeDays} onChange={(e) => setRangeDays(Number(e.target.value))} />
        </div>
      </div>
      {dirtyCount > 0 && (
        <div className="okmsg dirty-banner">
          <span className="dirty-mark">● {t('অসংরক্ষিত পরিবর্তন: {n}টি', { n: fmt.num(dirtyCount) })}</span> —{' '}
          {t('Save Routine চাপলে সংরক্ষিত হবে। প্রিন্ট/PDF-এ শুধু সংরক্ষিত তথ্য দেখাবে।')}
        </div>
      )}
      <div className="no-print" style={{ display: 'flex', gap: 8, marginBottom: 10, flexWrap: 'wrap' }}>
        <button className="btn" disabled={!dirtyCount || busy} onClick={saveRoutine}>
          {t('রুটিন সংরক্ষণ করুন')} {dirtyCount ? '(' + fmt.num(dirtyCount) + ')' : ''}
        </button>
        <button className="btn secondary" disabled={!dirtyCount} onClick={discard}>
          {t('পরিবর্তন বাতিল')}
        </button>
        <button className="btn secondary" onClick={addPeriod}>
          {t('＋ পিরিয়ড যোগ করুন')} ({cls})
        </button>
        <button className="btn secondary" onClick={removePeriod}>
          {confirmRemove ? t('নিশ্চিত? আবার চাপুন — শেষ পিরিয়ড মুছবে') : t('− পিরিয়ড মুছুন')}
        </button>
        <button className="btn secondary" onClick={() => window.print()}>
          {t('প্রিন্ট / PDF')}
        </button>
      </div>
      <div
        className={'routine-fit' + (fit.scale < 1 ? ' fitted' : '')}
        ref={fitRef}
        style={fit.scale < 1 ? { height: fit.height } : undefined}
      >
        <div
          className="routine-sheet print-area"
          ref={sheetRef}
          style={fit.scale < 1 ? { transform: 'scale(' + fit.scale + ')', transformOrigin: 'top left' } : undefined}
        >
          <div className="wm">
            <InstitutionLogo alt="" />
          </div>
          <div className="routine-head">
            <div className="en">{info?.instituteNameEn ? info.instituteNameEn.toUpperCase() + (identity.isCustomer ? '' : ' (QAP)') : ''}</div>
            <div style={{ fontWeight: 700 }}>{info?.instituteName || '—'}</div>
            {identity.known && !identity.isCustomer && <div>{t('আদর্শ কোচিং বিভাগ')}</div>}
            <div>{info?.address || '—'}</div>
          </div>
          <div className="routine-classline">
            {t('শ্রেণীঃ')} {cls}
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
                  const t2 = timeFor(p);
                  return (
                    <th key={p}>
                      {fmt.num(t2.start)}-{fmt.num(t2.end)}
                    </th>
                  );
                })}
              </tr>
              <tr>
                {periods.map((p) => (
                  <th key={p}>{t('{n}ম ঘণ্টা', { n: fmt.num(p) })}</th>
                ))}
              </tr>
            </thead>
            <tbody>{view === 'weekly' ? renderRows(WEEK_ORDER.map((di) => ({ di }))) : renderRows(datedRows())}</tbody>
          </table>
          <p style={{ marginTop: 10 }}>{t('বিঃদ্রঃ রুটিন পরিবর্তনশীল; পরীক্ষার দিন ও ছুটির দিনে ক্লাস হবে না।')}</p>
        </div>
      </div>
      <div className="panel" style={{ marginTop: 16 }}>
        <h2>{t('Period Times (সব শ্রেণির জন্য একই)')}</h2>
        {times.map((tm, i) => (
          <div className="row" key={tm.period}>
            <div>
              <label>{t('পিরিয়ড {n} — শুরু', { n: fmt.num(tm.period) })}</label>
              <input
                type="time"
                value={tm.start}
                onChange={(e) => {
                  const nt = [...times];
                  nt[i] = { ...nt[i], start: e.target.value };
                  setTimes(nt);
                }}
              />
            </div>
            <div>
              <label>{t('পিরিয়ড {n} — শেষ', { n: fmt.num(tm.period) })}</label>
              <input
                type="time"
                value={tm.end}
                onChange={(e) => {
                  const nt = [...times];
                  nt[i] = { ...nt[i], end: e.target.value };
                  setTimes(nt);
                }}
              />
            </div>
          </div>
        ))}
        <p className="muted">{t('সময় পরিবর্তন করলে সব শ্রেণির একই পিরিয়ডের সময় বদলে যাবে — Save Routine চাপলে সংরক্ষিত হবে।')}</p>
      </div>
      {edit && (
        <div className="panel">
          <h2>{t('সেল সম্পাদনা — {day}, পিরিয়ড {p} ({cls})', { day: fmt.day(edit.dayIndex), p: fmt.num(edit.period), cls })}</h2>
          <div className="row">
            <div>
              <label>{t('বিষয়')}</label>
              <select value={edit.subject} onChange={(e) => setEdit({ ...edit, subject: e.target.value })}>
                <option value="">{t('— খালি —')}</option>
                {subjectOptions().map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label>{t('শিক্ষক (তালিকা বা নিজে লিখুন)')}</label>
              <input
                list="tlist"
                value={edit.teacher}
                onChange={(e) => setEdit({ ...edit, teacher: e.target.value })}
                placeholder={t('শিক্ষকের নাম')}
              />
              <datalist id="tlist">
                {teachers.map((tc) => (
                  <option key={tc.row} value={tc.name} />
                ))}
              </datalist>
            </div>
          </div>
          {edit.teacher && conflictFor(edit.dayIndex, edit.period, edit.teacher, cls) && (
            <div className="err">
              {t('শিক্ষক-সংঘর্ষ: {t} একই সময়ে {c} শ্রেণিতে আছেন — এই শিক্ষক নেওয়া যাবে না।', {
                t: edit.teacher,
                c: conflictFor(edit.dayIndex, edit.period, edit.teacher, cls) || '',
              })}
            </div>
          )}
          <div style={{ marginTop: 12 }}>
            <button
              className="btn"
              disabled={!!(edit.teacher && conflictFor(edit.dayIndex, edit.period, edit.teacher, cls))}
              onClick={saveCell}
            >
              {t('সেলে বসান (ড্রাফট)')}
            </button>{' '}
            <button className="btn secondary" onClick={() => setEdit({ ...edit, subject: '', teacher: '' })}>
              {t('খালি করুন')}
            </button>{' '}
            <button className="btn secondary" onClick={() => setEdit(null)}>
              {t('বন্ধ')}
            </button>
          </div>
        </div>
      )}
      <div className="no-print" style={{ display: 'flex', gap: 8, margin: '10px 0' }}>
        <button className="btn" disabled={!dirtyCount || busy} onClick={saveRoutine}>
          {t('রুটিন সংরক্ষণ করুন')} {dirtyCount ? '(' + fmt.num(dirtyCount) + ')' : ''}
        </button>
        <button className="btn secondary" disabled={!dirtyCount} onClick={discard}>
          {t('পরিবর্তন বাতিল')}
        </button>
      </div>
    </div>
  );
}

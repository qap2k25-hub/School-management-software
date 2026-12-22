'use client';

// Board exam results (approved mockup result-page-board-results-v2,
// 2026-12-22): its own /results page (no longer a homepage
// section) with division + exam as ONE-LINE dropdown selects —
// tap the line, a list opens below, the selected option is
// ticked — then the year cards (pass %, students, scholarship,
// A+..F grade boxes), unchanged from the 2026-12-21 design.
// Every value is admin data from /api/public/board-results
// (edited in /board-results); division names come from the DB
// division infos, exam types are admin-named. Pass % is computed
// from the grade counts. No rows = the page shows a "শীঘ্রই
// প্রকাশ করা হবে" empty state instead of a blank page.
import { useEffect, useMemo, useRef, useState } from 'react';
import { api, type PublicBoardResult, type PublicDivisionInfo } from '@/lib/api';
import { toBn } from '@/lib/utils';
import { DIVISION_ORDER } from '@/lib/divisions';
import './batch10.css';

const DIV_FALLBACK: Record<string, string> = {
  madrasa: 'একাডেমিক / কিতাব বিভাগ',
  quran: 'নূরানী কোরআন শিক্ষা বিভাগ',
  coaching: 'আদর্শ কোচিং বিভাগ',
  computer: 'কম্পিউটার ট্রেনিং বিভাগ',
};
const GRADES = [
  { key: 'gradeAPlus', label: 'A+' },
  { key: 'gradeA', label: 'A' },
  { key: 'gradeAMinus', label: 'A-' },
  { key: 'gradeB', label: 'B' },
  { key: 'gradeC', label: 'C' },
  { key: 'gradeF', label: 'F' },
] as const;

function passText(r: PublicBoardResult): { text: string; mid: boolean } {
  const total = GRADES.reduce((sum, g) => sum + (r[g.key] || 0), 0) || r.students;
  if (!total) return { text: '—', mid: true };
  const pct = ((total - (r.gradeF || 0)) / total) * 100;
  const rounded = Math.round(pct * 100) / 100;
  const text = Number.isInteger(rounded) ? `${rounded}%` : `${rounded.toFixed(2)}%`;
  return { text: toBn(text), mid: pct < 100 };
}

interface SelectOption {
  value: string;
  label: string;
}

// One-line dropdown select (mockup v2): numbered label above, a
// single-line field with a round chevron; tapping opens the list
// below it, the chosen option carries a tick. Closes on select,
// on an outside tap, or on Escape.
function LineSelect({
  num,
  label,
  valueLabel,
  options,
  value,
  open,
  onToggle,
  onPick,
}: {
  num: string;
  label: string;
  valueLabel: string;
  options: SelectOption[];
  value: string;
  open: boolean;
  onToggle: () => void;
  onPick: (value: string) => void;
}) {
  return (
    <div className={`brs-field${open ? ' open' : ''}`}>
      <span className="brs-label">
        <span className="brs-num" aria-hidden="true">{num}</span>
        {label}
      </span>
      <button
        type="button"
        className="brs-line"
        aria-haspopup="listbox"
        aria-expanded={open}
        onClick={onToggle}
      >
        <span className="brs-val">{valueLabel}</span>
        <span className="brs-chev" aria-hidden="true">▾</span>
      </button>
      {open && (
        <div className="brs-drop" role="listbox" aria-label={label}>
          {options.map((o) => (
            <button
              key={o.value}
              type="button"
              role="option"
              aria-selected={o.value === value}
              className={`brs-opt${o.value === value ? ' sel' : ''}`}
              onClick={() => onPick(o.value)}
            >
              <span className="brs-tick" aria-hidden="true">✓</span>
              <span className="brs-opt-label">{o.label}</span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

export default function BoardResultsSection({
  variant,
  initialRows,
  initialInfos,
}: {
  variant: 'green' | 'classic';
  initialRows?: PublicBoardResult[] | null;
  initialInfos?: PublicDivisionInfo[] | null;
}) {
  const [rows, setRows] = useState<PublicBoardResult[]>(initialRows ?? []);
  const [infos, setInfos] = useState<PublicDivisionInfo[]>(initialInfos ?? []);
  const [loaded, setLoaded] = useState<boolean>(initialRows != null);
  const [div, setDiv] = useState<string>('');
  const [exam, setExam] = useState<string>('');
  const [openSel, setOpenSel] = useState<'div' | 'exam' | null>(null);
  const wrapRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    let cancelled = false;
    api.publicBoardResults().then((r) => {
      if (cancelled) return;
      if (r.ok) setRows(r.data || []);
      setLoaded(true);
    });
    api.publicDivisionContent('').then((r) => {
      if (!cancelled && r.ok) setInfos(r.data.infos || []);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  // Close the open dropdown on an outside tap / Escape.
  useEffect(() => {
    if (!openSel) return;
    const onDown = (e: MouseEvent | TouchEvent) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target as Node)) {
        setOpenSel(null);
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpenSel(null);
    };
    document.addEventListener('mousedown', onDown);
    document.addEventListener('touchstart', onDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDown);
      document.removeEventListener('touchstart', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [openSel]);

  const divisions = useMemo(() => {
    const present = [...new Set(rows.map((r) => r.division))];
    return [
      ...DIVISION_ORDER.filter((k) => present.includes(k)),
      ...present.filter((k) => !(DIVISION_ORDER as string[]).includes(k)),
    ] as string[];
  }, [rows]);
  const activeDiv = divisions.includes(div) ? div : divisions[0] || '';

  const examTypes = useMemo(() => {
    const list: { name: string; years: number[]; count: number }[] = [];
    for (const r of rows.filter((x) => x.division === activeDiv)) {
      const hit = list.find((e) => e.name === r.examType);
      if (hit) {
        hit.years.push(r.year);
        hit.count += 1;
      } else {
        list.push({ name: r.examType, years: [r.year], count: 1 });
      }
    }
    return list;
  }, [rows, activeDiv]);
  const activeExam =
    exam === '__all__' || examTypes.some((e) => e.name === exam)
      ? exam
      : examTypes[0]?.name || '';

  const divName = (key: string) => {
    const info = infos.find((i) => i.division === key);
    const name = (info?.name || '').trim();
    if (name) return /বিভাগ/.test(name) ? name : `${name} বিভাগ`;
    return DIV_FALLBACK[key] || key;
  };
  const cards = rows
    .filter((r) => r.division === activeDiv && (activeExam === '__all__' || r.examType === activeExam))
    .slice()
    .sort((a, b) => a.sortOrder - b.sortOrder || b.year - a.year || a.id - b.id);
  const totalInDiv = rows.filter((r) => r.division === activeDiv).length;
  const yearRange = (years: number[]) => {
    const min = Math.min(...years);
    const max = Math.max(...years);
    return min === max ? toBn(min) : `${toBn(min)}–${toBn(max)}`;
  };
  const examLabel = (name: string) => {
    const e = examTypes.find((x) => x.name === name);
    return e ? `${e.name} (${yearRange(e.years)})` : name;
  };

  const inner = (
    <>
      {variant === 'green' ? (
        <>
          <div className="nt-eyebrow">বোর্ড ফলাফল</div>
          <h3 className="nt-sec-title brs-title">বোর্ড পরীক্ষার ফলাফল</h3>
        </>
      ) : (
        <h2 className="br-classic-title">বোর্ড পরীক্ষার ফলাফল</h2>
      )}
      <p className="br-sub">আগে বিভাগ বেছে নিন, তারপর সেই বিভাগের পরীক্ষার ফলাফল দেখুন</p>

      {!loaded ? (
        <p className="brs-empty" aria-busy="true">লোড হচ্ছে…</p>
      ) : !rows.length || !activeDiv ? (
        <p className="brs-empty">বোর্ড পরীক্ষার ফলাফল শীঘ্রই প্রকাশ করা হবে।</p>
      ) : (
        <>
          <div className="brs-selectors" ref={wrapRef}>
            <LineSelect
              num="১"
              label="বিভাগ বেছে নিন"
              value={activeDiv}
              valueLabel={divName(activeDiv)}
              options={divisions.map((key) => ({ value: key, label: divName(key) }))}
              open={openSel === 'div'}
              onToggle={() => setOpenSel(openSel === 'div' ? null : 'div')}
              onPick={(key) => {
                setDiv(key);
                setExam('');
                setOpenSel(null);
              }}
            />
            <LineSelect
              num="২"
              label="পরীক্ষা বেছে নিন"
              value={activeExam}
              valueLabel={
                activeExam === '__all__'
                  ? `সকল পরীক্ষা (${toBn(totalInDiv)})`
                  : examLabel(activeExam)
              }
              options={[
                ...examTypes.map((e) => ({
                  value: e.name,
                  label: `${e.name} (${yearRange(e.years)})`,
                })),
                ...(examTypes.length > 1
                  ? [{ value: '__all__', label: `সকল পরীক্ষা (${toBn(totalInDiv)})` }]
                  : []),
              ]}
              open={openSel === 'exam'}
              onToggle={() => setOpenSel(openSel === 'exam' ? null : 'exam')}
              onPick={(name) => {
                setExam(name);
                setOpenSel(null);
              }}
            />
          </div>
          <p className="brs-hint">
            এক লাইনের ঘরটায় ট্যাপ করলেই নিচে তালিকা খুলবে, সেখান থেকে একটা বেছে নিলেই হবে।
          </p>

          <div className="br-grid brs-grid">
            {cards.map((r, i) => {
              const pass = passText(r);
              return (
                <article className="br-card" key={r.id}>
                  <div className="br-card-top">
                    <span className="br-num">#{toBn(String(i + 1).padStart(2, '0'))}</span>
                    <span className="br-exam">{r.examType}</span>
                    <span className="br-year">{toBn(r.year)}</span>
                    <span className={`br-pass${pass.mid ? ' mid' : ''}`}>{pass.text}</span>
                  </div>
                  <div className="br-meta">
                    <div>
                      <span>শিক্ষার্থী</span>
                      <b>{toBn(r.students)}</b>
                    </div>
                    <div>
                      <span>বৃত্তি</span>
                      <b className="br-sch">{r.scholarship || toBn(0)}</b>
                    </div>
                  </div>
                  <div className="br-grades">
                    {GRADES.map((g, j) => {
                      const v = r[g.key] || 0;
                      return (
                        <div
                          key={g.key}
                          className={`br-g${j === 0 ? ' ap' : ''}${j === 5 && v ? ' f' : ''}${
                            v && j > 0 ? ' has' : ''
                          }${!v ? ' zero' : ''}`}
                        >
                          <small>{g.label}</small>
                          <b>{toBn(v)}</b>
                        </div>
                      );
                    })}
                  </div>
                </article>
              );
            })}
          </div>
        </>
      )}
    </>
  );

  return variant === 'green' ? (
    <section className="nt-sec nt-bg-cream br-sec brs-sec" id="results">
      {inner}
    </section>
  ) : (
    <section className="pub-section br-sec br-classic reveal brs-sec" id="results">
      {inner}
    </section>
  );
}

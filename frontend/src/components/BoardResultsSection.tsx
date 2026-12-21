'use client';

// Board exam results homepage section (approved mockup
// board-results-madrasah-v2.html, 2026-12-21): step 1 division
// selector cards, step 2 exam-type tabs for that division, then
// year cards (pass %, students, scholarship, A+..F grade boxes).
// Every value is admin data from /api/public/board-results
// (edited in /board-results); division names come from the DB
// division infos, exam types are admin-named. Pass % is computed
// from the grade counts. No rows = section hidden. Used by both
// homepage templates (green-gold + classic); id="results" is the
// nav "রেজাল্ট" target.
import { useEffect, useMemo, useState } from 'react';
import { api, type PublicBoardResult, type PublicDivisionInfo } from '@/lib/api';
import { toBn } from '@/lib/utils';
import { DIVISION_ORDER } from '@/lib/divisions';

const DIV_ICON: Record<string, string> = {
  madrasa: '📚',
  quran: '🕌',
  coaching: '🎓',
  computer: '💻',
};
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
  const [div, setDiv] = useState<string>('');
  const [exam, setExam] = useState<string>('');

  useEffect(() => {
    let cancelled = false;
    api.publicBoardResults().then((r) => {
      if (!cancelled && r.ok) setRows(r.data || []);
    });
    api.publicDivisionContent('').then((r) => {
      if (!cancelled && r.ok) setInfos(r.data.infos || []);
    });
    return () => {
      cancelled = true;
    };
  }, []);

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

  if (!rows.length || !activeDiv) return null;

  const divName = (key: string) => {
    const info = infos.find((i) => i.division === key);
    const name = (info?.name || '').trim();
    if (name) return /বিভাগ/.test(name) ? name : `${name} বিভাগ`;
    return DIV_FALLBACK[key] || key;
  };
  const divExams = (key: string) =>
    [...new Set(rows.filter((r) => r.division === key).map((r) => r.examType))].join(' · ');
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

  const inner = (
    <>
      {variant === 'green' ? (
        <>
          <div className="nt-eyebrow">বোর্ড ফলাফল</div>
          <h3 className="nt-sec-title">বোর্ড পরীক্ষার ফলাফল</h3>
        </>
      ) : (
        <h2 className="br-classic-title">বোর্ড পরীক্ষার ফলাফল</h2>
      )}
      <p className="br-sub">আগে বিভাগ বেছে নিন, তারপর সেই বিভাগের পরীক্ষার ফলাফল দেখুন</p>

      <p className="br-step">
        <i>১</i>বিভাগ বেছে নিন
      </p>
      <div className="br-divisions">
        {divisions.map((key) => (
          <button
            key={key}
            type="button"
            className={`br-div${key === activeDiv ? ' active' : ''}`}
            onClick={() => {
              setDiv(key);
              setExam('');
            }}
            aria-pressed={key === activeDiv}
          >
            <span className="br-div-ico" aria-hidden="true">
              {DIV_ICON[key] || '📚'}
            </span>
            <span className="br-div-name">{divName(key)}</span>
            <span className="br-div-sub">{divExams(key)}</span>
          </button>
        ))}
      </div>

      <p className="br-step">
        <i>২</i>
        {divName(activeDiv).replace(/ বিভাগ$/, '')} বিভাগের পরীক্ষা বেছে নিন
      </p>
      <div className="br-panel">
        <div className="br-tabs">
          {examTypes.map((e) => (
            <button
              key={e.name}
              type="button"
              className={`br-tab${e.name === activeExam ? ' active' : ''}`}
              onClick={() => setExam(e.name)}
              aria-pressed={e.name === activeExam}
            >
              {e.name} ({yearRange(e.years)})
            </button>
          ))}
          {examTypes.length > 1 && (
            <button
              type="button"
              className={`br-tab${activeExam === '__all__' ? ' active' : ''}`}
              onClick={() => setExam('__all__')}
              aria-pressed={activeExam === '__all__'}
            >
              সকল পরীক্ষা ({toBn(totalInDiv)})
            </button>
          )}
        </div>
        <p className="br-panel-sub">{divName(activeDiv)}ের ফলাফল</p>
      </div>

      <div className="br-grid">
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
  );

  return variant === 'green' ? (
    <section className="nt-sec nt-bg-cream br-sec" id="results">
      {inner}
    </section>
  ) : (
    <section className="pub-section br-sec br-classic reveal" id="results">
      {inner}
    </section>
  );
}

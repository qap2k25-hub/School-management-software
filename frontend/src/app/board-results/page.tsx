'use client';

import { useEffect, useMemo, useState } from 'react';
import { api, type BoardResultAdmin } from '@/lib/api';
import { EmptyState } from '@/components/graphics';
import { useLang } from '@/lib/i18n';
import { useDivisionSwitches } from '@/lib/divisionSwitches';
import { ADMIN_DIVISIONS, divisionLabel, type DivisionKey } from '@/lib/divisions';

// Board exam results for the homepage results section (division
// selector -> exam-type tabs -> year cards, approved mockup
// 2026-12-21). Everything is editable here: division, exam type
// name (add/edit/delete — e.g. দাওরায়ে হাদিস), year, students,
// scholarship, grade counts, order, show/hide. Pass % is computed
// from the grade counts on the homepage. No rows = section hidden.
interface Form {
  division: string;
  examType: string;
  year: string;
  students: string;
  scholarship: string;
  gradeAPlus: string;
  gradeA: string;
  gradeAMinus: string;
  gradeB: string;
  gradeC: string;
  gradeF: string;
  active: boolean;
}

const empty: Form = {
  division: 'madrasa', examType: '', year: '', students: '', scholarship: '',
  gradeAPlus: '', gradeA: '', gradeAMinus: '', gradeB: '', gradeC: '', gradeF: '',
  active: true,
};
const GRADE_FIELDS = [
  { key: 'gradeAPlus', label: 'A+' },
  { key: 'gradeA', label: 'A' },
  { key: 'gradeAMinus', label: 'A-' },
  { key: 'gradeB', label: 'B' },
  { key: 'gradeC', label: 'C' },
  { key: 'gradeF', label: 'F' },
] as const;
const num = (v: string) => Math.max(0, Math.round(Number(v) || 0));

export default function BoardResultsPage() {
  const { t } = useLang();
  const { switches } = useDivisionSwitches();
  const [list, setList] = useState<BoardResultAdmin[]>([]);
  const [form, setForm] = useState<Form | null>(null);
  const [editRow, setEditRow] = useState<number | null>(null);
  const [err, setErr] = useState('');
  const [msg, setMsg] = useState('');

  const enabledDivisions = ADMIN_DIVISIONS.filter((d) => switches[d.key]);
  const examTypeSuggestions = useMemo(
    () => [...new Set(list.filter((r) => !form || r.division === form.division).map((r) => r.examType))],
    [list, form],
  );

  const load = async () => {
    const r = await api.listBoardResults();
    if (r.ok) setList(r.data);
    else setErr(r.error);
  };

  useEffect(() => {
    load();
  }, []);

  const startNew = () => {
    setForm({ ...empty, division: enabledDivisions[0]?.key || 'madrasa' });
    setEditRow(null);
    setErr('');
    setMsg('');
  };

  const startEdit = (r: BoardResultAdmin) => {
    setForm({
      division: r.division, examType: r.examType, year: String(r.year),
      students: String(r.students), scholarship: r.scholarship,
      gradeAPlus: String(r.gradeAPlus), gradeA: String(r.gradeA),
      gradeAMinus: String(r.gradeAMinus), gradeB: String(r.gradeB),
      gradeC: String(r.gradeC), gradeF: String(r.gradeF),
      active: r.active,
    });
    setEditRow(r.row);
    setErr('');
    setMsg('');
  };

  const save = async () => {
    if (!form) return;
    if (!form.examType.trim()) {
      setErr(t('পরীক্ষার ধরনের নাম লিখুন।'));
      return;
    }
    if (!Number(form.year)) {
      setErr(t('সাল ঠিক করে লিখুন।'));
      return;
    }
    const body = {
      division: form.division,
      examType: form.examType.trim(),
      year: Math.round(Number(form.year)),
      students: num(form.students),
      scholarship: form.scholarship.trim(),
      gradeAPlus: num(form.gradeAPlus), gradeA: num(form.gradeA),
      gradeAMinus: num(form.gradeAMinus), gradeB: num(form.gradeB),
      gradeC: num(form.gradeC), gradeF: num(form.gradeF),
      active: form.active,
    };
    const r = editRow
      ? await api.updateBoardResult(editRow, body)
      : await api.createBoardResult(body);
    if (!r.ok) {
      setErr(r.error);
      return;
    }
    setMsg(editRow ? t('ফলাফল আপডেট হয়েছে।') : t('ফলাফল যোগ হয়েছে।'));
    setForm(null);
    setEditRow(null);
    load();
  };

  const del = async (row: number) => {
    if (!confirm(t('এই ফলাফলটি মুছবেন?'))) return;
    const r = await api.deleteBoardResult(row);
    if (!r.ok) {
      setErr(r.error);
      return;
    }
    setMsg(t('ফলাফল মুছা হয়েছে।'));
    load();
  };

  const move = async (index: number, dir: -1 | 1) => {
    const a = list[index];
    const b = list[index + dir];
    if (!a || !b) return;
    const r1 = await api.updateBoardResult(a.row, { sortOrder: b.sortOrder });
    if (!r1.ok) {
      setErr(r1.error);
      return;
    }
    const r2 = await api.updateBoardResult(b.row, { sortOrder: a.sortOrder });
    if (!r2.ok) {
      setErr(r2.error);
      return;
    }
    load();
  };

  const toggleActive = async (r: BoardResultAdmin) => {
    const res = await api.updateBoardResult(r.row, { active: !r.active });
    if (!res.ok) {
      setErr(res.error);
      return;
    }
    load();
  };

  return (
    <div>
      <h1 style={{ fontSize: 19 }}>{t('বোর্ড পরীক্ষার ফলাফল')}</h1>
      <p className="muted">
        {t('এখান থেকে প্রথম পাতার বোর্ড ফলাফল বদলানো যায় — বিভাগ, পরীক্ষার ধরন (যেমন: দাওরায়ে হাদিস), সাল, শিক্ষার্থী, বৃত্তি আর গ্রেডের সংখ্যা। পাসের হার গ্রেড থেকে নিজে হিসাব হয়ে দেখাবে। কোনো ফলাফল না থাকলে সেকশনটা দেখাবে না।')}
      </p>
      {err && <div className="err">{err}</div>}
      {msg && <div className="err" style={{ background: '#e6f7ec', color: '#14532d', borderColor: '#bbf7d0' }}>{msg}</div>}

      <button type="button" className="btn" onClick={startNew} style={{ marginBottom: 14 }}>
        {t('নতুন ফলাফল')}
      </button>

      {form && (
        <div className="card" style={{ marginBottom: 16 }}>
          <div className="row">
            <div>
              <label>{t('বিভাগ')}</label>
              <select
                value={form.division}
                onChange={(e) => setForm({ ...form, division: e.target.value })}
                style={{ width: '100%', boxSizing: 'border-box', fontFamily: 'inherit', fontSize: 15, padding: '10px 12px', border: '1px solid #c9d4e2', borderRadius: 10, background: '#fff' }}
              >
                {enabledDivisions.map((d) => (
                  <option key={d.key} value={d.key}>
                    {t(divisionLabel(d.key, switches.coreDivision))}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label>{t('পরীক্ষার ধরন')}</label>
              <input
                value={form.examType}
                onChange={(e) => setForm({ ...form, examType: e.target.value })}
                placeholder={t('যেমন: দাওরায়ে হাদিস')}
                list="board-exam-types"
              />
              <datalist id="board-exam-types">
                {examTypeSuggestions.map((name) => (
                  <option key={name} value={name} />
                ))}
              </datalist>
            </div>
          </div>
          <div className="row" style={{ marginTop: 12 }}>
            <div>
              <label>{t('সাল')}</label>
              <input inputMode="numeric" value={form.year} onChange={(e) => setForm({ ...form, year: e.target.value })} placeholder="2026" />
            </div>
            <div>
              <label>{t('শিক্ষার্থী')}</label>
              <input inputMode="numeric" value={form.students} onChange={(e) => setForm({ ...form, students: e.target.value })} placeholder="0" />
            </div>
            <div>
              <label>{t('বৃত্তি')}</label>
              <input value={form.scholarship} onChange={(e) => setForm({ ...form, scholarship: e.target.value })} placeholder={t('যেমন: মুমতাজ-০৫')} />
            </div>
          </div>
          <div style={{ marginTop: 12 }}>
            <label>{t('গ্রেড অনুযায়ী শিক্ষার্থী')}</label>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(90px, 100%), 1fr))', gap: 10 }}>
              {GRADE_FIELDS.map((g) => (
                <div key={g.key}>
                  <label>{g.label}</label>
                  <input
                    inputMode="numeric"
                    value={form[g.key]}
                    onChange={(e) => setForm({ ...form, [g.key]: e.target.value })}
                    placeholder="0"
                  />
                </div>
              ))}
            </div>
          </div>
          <div style={{ marginTop: 12 }}>
            <label style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
              <input
                type="checkbox"
                style={{ width: 'auto' }}
                checked={form.active}
                onChange={(e) => setForm({ ...form, active: e.target.checked })}
              />
              {t('দেখানো হবে')}
            </label>
          </div>
          <div style={{ marginTop: 14, display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            <button type="button" className="btn" onClick={save}>{t('সংরক্ষণ')}</button>
            <button type="button" className="btn secondary" onClick={() => { setForm(null); setEditRow(null); }}>{t('বাতিল')}</button>
          </div>
        </div>
      )}

      {list.length === 0 ? (
        <EmptyState kind="generic">{t('এখনো কোনো ফলাফল যোগ করা হয়নি।')}</EmptyState>
      ) : (
        <div className="notice-list">
          {list.map((r, i) => (
            <article className="notice-card" key={r.row}>
              <div style={{ minWidth: 0 }}>
                <b style={{ display: 'block' }}>
                  {r.examType} — {r.year}
                </b>
                <span className="muted">
                  {t(divisionLabel(r.division as DivisionKey, switches.coreDivision))}
                  {' · '}{t('শিক্ষার্থী')} {r.students}
                  {r.scholarship ? ` · ${t('বৃত্তি')} ${r.scholarship}` : ''}
                  {' · '}A+ {r.gradeAPlus} · A {r.gradeA} · A- {r.gradeAMinus} · B {r.gradeB} · C {r.gradeC} · F {r.gradeF}
                  {!r.active ? ` · ${t('লুকানো')}` : ''}
                </span>
              </div>
              <div style={{ marginTop: 10, display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
                <span style={{ flex: 1 }} />
                <button type="button" className="btn small secondary" disabled={i === 0} onClick={() => move(i, -1)}>
                  ↑ {t('উপরে তুলুন')}
                </button>
                <button type="button" className="btn small secondary" disabled={i === list.length - 1} onClick={() => move(i, 1)}>
                  ↓ {t('নিচে নামান')}
                </button>
                <button type="button" className="btn small secondary" onClick={() => toggleActive(r)}>
                  {r.active ? t('লুকান') : t('দেখান')}
                </button>
                <button type="button" className="btn small" onClick={() => startEdit(r)}>{t('সম্পাদনা')}</button>
                <button type="button" className="btn small danger" onClick={() => del(r.row)}>{t('মুছুন')}</button>
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}

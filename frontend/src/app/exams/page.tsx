'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { api, type Exam, type ExamType } from '@/lib/api';
import { useLang, useFmt } from '@/lib/i18n';
import { fmtDateBn, toBn, todayStr } from '@/lib/utils';
import { useDivisionClasses, useSelectedDivisionKey } from '@/lib/useClasses';
import { EXAM_TYPES, examStatusBn, examTitle, examTypeBn, fmtPublishAtBn, publishStatusBn } from '@/lib/exams';

// Admin exam list + create (Result system Phase 2, 2026-12-09).
// Marks only — no GPA / grades / positions. Exam types are weekly /
// monthly / model-test; a model test is created on demand like any exam.
// All settings (name, label, date, subjects) are editable from here.
type SubjectRow = { name: string; fullMarks: string };

const emptySubjectRow = (): SubjectRow => ({ name: '', fullMarks: '100' });

export default function ExamsPage() {
  const { t } = useLang();
  const fmt = useFmt();
  const divisionKey = useSelectedDivisionKey();
  const { names: classNames, labelBn } = useDivisionClasses(divisionKey);
  const [exams, setExams] = useState<Exam[]>([]);
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState('');
  const [msg, setMsg] = useState('');

  // Filters.
  const [fClass, setFClass] = useState<string>('');
  const [fType, setFType] = useState<string>('');
  const [fStatus, setFStatus] = useState<string>('');

  // Create form.
  const [showCreate, setShowCreate] = useState(false);
  const [cType, setCType] = useState<ExamType>('weekly');
  const [cClass, setCClass] = useState<string>('Nine');
  const [cLabel, setCLabel] = useState('');
  const [cDate, setCDate] = useState(todayStr());
  const [cSubjects, setCSubjects] = useState<SubjectRow[]>([emptySubjectRow()]);
  const [creating, setCreating] = useState(false);

  // Edit form (one exam at a time).
  const [editId, setEditId] = useState<number | null>(null);
  const [eName, setEName] = useState('');
  const [eLabel, setELabel] = useState('');
  const [eDate, setEDate] = useState('');
  const [eSubjects, setESubjects] = useState<SubjectRow[]>([]);
  const [savingEdit, setSavingEdit] = useState(false);
  const [togglingId, setTogglingId] = useState<number | null>(null);

  const load = async () => {
    setErr('');
    setLoading(true);
    const r = await api.listExams({
      className: fClass || undefined,
      type: fType || undefined,
      status: fStatus || undefined,
    });
    setLoading(false);
    if (!r.ok) {
      setErr(r.error);
      return;
    }
    setExams(r.data);
  };

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fClass, fType, fStatus]);

  const validSubjects = (rows: SubjectRow[]) => {
    const list = rows
      .map((r) => ({ name: r.name.trim(), fullMarks: Number(r.fullMarks) }))
      .filter((r) => r.name !== '');
    return list;
  };

  const createExam = async () => {
    setErr('');
    setMsg('');
    if (!cLabel.trim()) {
      setErr(t('পরীক্ষার লেবেল দিন (যেমন: 2026-12 সপ্তাহ ১)।'));
      return;
    }
    const subjects = validSubjects(cSubjects);
    if (subjects.length === 0) {
      setErr(t('কমপক্ষে একটি বিষয় দিন।'));
      return;
    }
    if (subjects.some((s) => !Number.isFinite(s.fullMarks) || s.fullMarks <= 0)) {
      setErr(t('প্রতিটি বিষয়ের পূর্ণমান ০-এর বেশি হতে হবে।'));
      return;
    }
    setCreating(true);
    const r = await api.createExam({
      type: cType,
      className: cClass,
      label: cLabel.trim(),
      examDate: cDate || undefined,
      subjects,
    });
    setCreating(false);
    if (!r.ok) {
      setErr(r.error);
      return;
    }
    setMsg(t('পরীক্ষা তৈরি হয়েছে।'));
    setShowCreate(false);
    setCLabel('');
    setCSubjects([emptySubjectRow()]);
    load();
  };

  const startEdit = (e: Exam) => {
    setEditId(e.id);
    setEName(e.name);
    setELabel(e.label);
    setEDate(e.examDate || '');
    setESubjects(e.subjects.map((s) => ({ name: s.subject, fullMarks: String(s.fullMarks) })));
    setErr('');
    setMsg('');
  };

  const saveEdit = async () => {
    if (editId === null) return;
    setErr('');
    setMsg('');
    if (!eLabel.trim()) {
      setErr(t('পরীক্ষার লেবেল দিন।'));
      return;
    }
    const subjects = validSubjects(eSubjects);
    if (subjects.length === 0) {
      setErr(t('কমপক্ষে একটি বিষয় দিন।'));
      return;
    }
    if (subjects.some((s) => !Number.isFinite(s.fullMarks) || s.fullMarks <= 0)) {
      setErr(t('প্রতিটি বিষয়ের পূর্ণমান ০-এর বেশি হতে হবে।'));
      return;
    }
    setSavingEdit(true);
    const r = await api.updateExam(editId, {
      name: eName.trim() || undefined,
      label: eLabel.trim(),
      examDate: eDate || undefined,
      subjects,
    });
    setSavingEdit(false);
    if (!r.ok) {
      setErr(r.error);
      return;
    }
    setMsg(t('পরীক্ষা আপডেট হয়েছে।'));
    setEditId(null);
    load();
  };

  const toggle = async (e: Exam) => {
    setErr('');
    setMsg('');
    setTogglingId(e.id);
    const r = await api.toggleExam(e.id);
    setTogglingId(null);
    if (!r.ok) {
      setErr(r.error);
      return;
    }
    setMsg(
      r.data.status === 'active'
        ? t('পরীক্ষাটি চালু করা হয়েছে।')
        : t('পরীক্ষাটি বন্ধ করা হয়েছে — শিক্ষার্থীরা আর দেখতে পাবে না।'),
    );
    load();
  };

  const chip = (active: boolean, onClick: () => void, label: string) => (
    <button
      key={label}
      type="button"
      className={active ? 'btn small' : 'btn small secondary'}
      onClick={onClick}
      style={{ margin: '0 6px 6px 0' }}
    >
      {label}
    </button>
  );

  const subjectRowsEditor = (
    rows: SubjectRow[],
    setRows: (rows: SubjectRow[]) => void,
  ) => (
    <div>
      {rows.map((row, i) => (
        <div key={i} style={{ display: 'flex', gap: 8, marginBottom: 8, flexWrap: 'wrap' }}>
          <input
            type="text"
            value={row.name}
            onChange={(e) =>
              setRows(rows.map((r, j) => (j === i ? { ...r, name: e.target.value } : r)))
            }
            placeholder={t('বিষয়ের নাম')}
            style={{ flex: '1 1 160px', minWidth: 0 }}
          />
          <input
            type="number"
            min={1}
            value={row.fullMarks}
            onChange={(e) =>
              setRows(rows.map((r, j) => (j === i ? { ...r, fullMarks: e.target.value } : r)))
            }
            placeholder={t('পূর্ণমান')}
            style={{ flex: '0 0 110px', width: 110 }}
            aria-label={t('পূর্ণমান')}
          />
          {rows.length > 1 && (
            <button
              type="button"
              className="btn small secondary"
              onClick={() => setRows(rows.filter((_, j) => j !== i))}
              aria-label={t('বিষয় মুছুন')}
            >
              ✕
            </button>
          )}
        </div>
      ))}
      <button type="button" className="btn small secondary" onClick={() => setRows([...rows, emptySubjectRow()])}>
        {t('+ বিষয় যোগ করুন')}
      </button>
    </div>
  );

  return (
    <div>
      <h1 style={{ fontSize: 19 }}>{t('পরীক্ষার তালিকা')}</h1>
      <p className="muted">
        {t('সাপ্তাহিক, মাসিক ও মডেল টেস্ট — সব পরীক্ষা এখান থেকে তৈরি, সম্পাদনা ও চালু/বন্ধ করা যায়। নম্বর দেওয়া ও প্রকাশের জন্য "নম্বর দিন" চাপুন।')}
      </p>
      {err && <div className="err">{err}</div>}
      {msg && <div className="msg-ok">{msg}</div>}

      <div className="panel">
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, alignItems: 'center', marginBottom: 12 }}>
          <h2 style={{ margin: 0, marginRight: 'auto' }}>{t('পরীক্ষা তৈরি করুন')}</h2>
          <button type="button" className="btn small" onClick={() => setShowCreate((v) => !v)}>
            {showCreate ? t('বন্ধ করুন') : t('+ নতুন পরীক্ষা')}
          </button>
        </div>
        {showCreate && (
          <div>
            <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap', marginBottom: 10 }}>
              <div style={{ flex: '1 1 160px' }}>
                <label>{t('পরীক্ষার ধরন')}</label>
                <select value={cType} onChange={(e) => setCType(e.target.value as ExamType)}>
                  {EXAM_TYPES.map((ty) => (
                    <option key={ty} value={ty}>
                      {examTypeBn(ty, fmt.lang)}
                    </option>
                  ))}
                </select>
              </div>
              <div style={{ flex: '1 1 160px' }}>
                <label>{t('শ্রেণি')}</label>
                <select value={cClass} onChange={(e) => setCClass(e.target.value)}>
                  {classNames.map((c) => (
                    <option key={c} value={c}>
                      {fmt.classLabel(c, labelBn(c))}
                    </option>
                  ))}
                </select>
              </div>
              <div style={{ flex: '2 1 200px' }}>
                <label>{t('লেবেল')}</label>
                <input
                  type="text"
                  value={cLabel}
                  onChange={(e) => setCLabel(e.target.value)}
                  placeholder={t('যেমন: 2026-12 সপ্তাহ ১')}
                />
              </div>
              <div style={{ flex: '1 1 160px' }}>
                <label>{t('পরীক্ষার তারিখ')}</label>
                <input type="date" value={cDate} onChange={(e) => setCDate(e.target.value)} />
              </div>
            </div>
            <label>{t('বিষয় ও পূর্ণমান')}</label>
            {subjectRowsEditor(cSubjects, setCSubjects)}
            <div style={{ marginTop: 12 }}>
              <button type="button" className="btn" disabled={creating} onClick={createExam}>
                {creating ? t('তৈরি হচ্ছে…') : t('পরীক্ষা তৈরি করুন')}
              </button>
            </div>
          </div>
        )}
      </div>

      <div className="panel">
        <div style={{ marginBottom: 10 }}>
          <label>{t('শ্রেণি')}</label>
          <div>
            {chip(fClass === '', () => setFClass(''), t('সব শ্রেণি'))}
            {classNames.map((c) => chip(fClass === c, () => setFClass(c), fmt.classLabel(c, labelBn(c))))}
          </div>
        </div>
        <div style={{ marginBottom: 10 }}>
          <label>{t('ধরন')}</label>
          <div>
            {chip(fType === '', () => setFType(''), t('সব ধরন'))}
            {EXAM_TYPES.map((ty) => chip(fType === ty, () => setFType(ty), examTypeBn(ty, fmt.lang)))}
          </div>
        </div>
        <div>
          <label>{t('অবস্থা')}</label>
          <div>
            {chip(fStatus === '', () => setFStatus(''), t('সব'))}
            {chip(fStatus === 'active', () => setFStatus('active'), t('চালু'))}
            {chip(fStatus === 'disabled', () => setFStatus('disabled'), t('বন্ধ'))}
          </div>
        </div>
      </div>

      <div className="panel">
        {loading ? (
          <p className="muted">{t('লোড হচ্ছে…')}</p>
        ) : exams.length === 0 ? (
          <p className="muted">{t('কোনো পরীক্ষা পাওয়া যায়নি। উপরে থেকে নতুন পরীক্ষা তৈরি করুন।')}</p>
        ) : (
          <table>
            <thead>
              <tr>
                <th>{t('পরীক্ষা')}</th>
                <th>{t('তারিখ')}</th>
                <th>{t('বিষয়')}</th>
                <th>{t('অবস্থা')}</th>
                <th>{t('প্রকাশ')}</th>
                <th>{t('কাজ')}</th>
              </tr>
            </thead>
            <tbody>
              {exams.map((e) => (
                <tr key={e.id}>
                  <td>
                    <b>{examTitle(e, fmt.lang)}</b>
                    <br />
                    <span className="muted">{e.name}</span>
                  </td>
                  <td>{e.examDate ? fmt.date(e.examDate) : '—'}</td>
                  <td>
                    {e.subjects.map((s) => `${s.subject} (${fmt.num(s.fullMarks)})`).join(', ')}
                  </td>
                  <td>
                    <span className="badge">{examStatusBn(e.status, fmt.lang)}</span>
                  </td>
                  <td>
                    <span className="badge">{publishStatusBn(e.publishStatus, fmt.lang)}</span>
                    {e.publishStatus === 'scheduled' && e.publishAt && (
                      <>
                        <br />
                        <span className="muted">{fmtPublishAtBn(e.publishAt, fmt.lang)}</span>
                      </>
                    )}
                  </td>
                  <td style={{ whiteSpace: 'nowrap' }}>
                    <Link href={`/exams/marks?exam=${e.id}`} className="btn small" style={{ marginRight: 6 }}>
                      {t('নম্বর দিন')}
                    </Link>
                    <button
                      type="button"
                      className="btn small secondary"
                      onClick={() => (editId === e.id ? setEditId(null) : startEdit(e))}
                      style={{ marginRight: 6 }}
                    >
                      {editId === e.id ? t('বাতিল') : t('সম্পাদনা')}
                    </button>
                    <button
                      type="button"
                      className="btn small secondary"
                      disabled={togglingId === e.id}
                      onClick={() => toggle(e)}
                    >
                      {e.status === 'active' ? t('বন্ধ করুন') : t('চালু করুন')}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
        {editId !== null && (
          <div style={{ marginTop: 16, borderTop: '1px solid #d7dee8', paddingTop: 16 }}>
            <h2 style={{ fontSize: 16 }}>{t('পরীক্ষা সম্পাদনা')}</h2>
            <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap', marginBottom: 10 }}>
              <div style={{ flex: '2 1 200px' }}>
                <label>{t('নাম')}</label>
                <input type="text" value={eName} onChange={(e) => setEName(e.target.value)} />
              </div>
              <div style={{ flex: '2 1 200px' }}>
                <label>{t('লেবেল')}</label>
                <input type="text" value={eLabel} onChange={(e) => setELabel(e.target.value)} />
              </div>
              <div style={{ flex: '1 1 160px' }}>
                <label>{t('পরীক্ষার তারিখ')}</label>
                <input type="date" value={eDate} onChange={(e) => setEDate(e.target.value)} />
              </div>
            </div>
            <label>{t('বিষয় ও পূর্ণমান')}</label>
            <p className="muted" style={{ margin: '0 0 8px' }}>
              {t('যে বিষয়ের নম্বর ইতিমধ্যে দেওয়া হয়েছে, সেটি সরানো যাবে না।')}
            </p>
            {subjectRowsEditor(eSubjects, setESubjects)}
            <div style={{ marginTop: 12, display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              <button type="button" className="btn" disabled={savingEdit} onClick={saveEdit}>
                {savingEdit ? t('সংরক্ষণ হচ্ছে…') : t('সংরক্ষণ করুন')}
              </button>
              <button type="button" className="btn secondary" onClick={() => setEditId(null)}>
                {t('বাতিল')}
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

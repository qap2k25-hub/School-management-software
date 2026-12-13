'use client';

import { useEffect, useRef, useState } from 'react';
import { api, type Exam, type ExamMarksData } from '@/lib/api';
import { useLang, useFmt } from '@/lib/i18n';
import { fmtDateBn, toBn } from '@/lib/utils';
import { useDivisionClasses, useSelectedDivisionKey } from '@/lib/useClasses';
import { examStatusBn, examTitle, fmtPublishAtBn, isoToDatetimeLocal, publishStatusBn } from '@/lib/exams';

// Admin marks entry + review + publish (Result system Phase 2, 2026-12-09).
// Marks only — no GPA / grades / positions. Re-entering a mark corrects
// it. Admin may correct marks even after publishing. Publish is gated
// server-side on completeness — the backend's Bengali error is shown as-is.
type Edits = Record<string, string>;

const cellKey = (studentId: number, subject: string) => `${studentId}|${subject}`;

export default function ExamMarksPage() {
  const { t } = useLang();
  const fmt = useFmt();
  const divisionKey = useSelectedDivisionKey();
  const { names: classNames, labelBn } = useDivisionClasses(divisionKey);
  const [className, setClassName] = useState<string>('Nine');
  const [exams, setExams] = useState<Exam[]>([]);
  const [examId, setExamId] = useState<number | null>(null);
  const [data, setData] = useState<ExamMarksData | null>(null);
  const [edits, setEdits] = useState<Edits>({});
  const [err, setErr] = useState('');
  const [msg, setMsg] = useState('');
  const [loadingExams, setLoadingExams] = useState(false);
  const [loadingMarks, setLoadingMarks] = useState(false);
  const [saving, setSaving] = useState(false);
  const [publishing, setPublishing] = useState(false);
  const [scheduleAt, setScheduleAt] = useState('');
  const paramApplied = useRef(false);

  const exam = data?.exam ?? exams.find((e) => e.id === examId) ?? null;

  const loadExams = async (cls: string) => {
    setLoadingExams(true);
    const r = await api.listExams({ className: cls });
    setLoadingExams(false);
    if (!r.ok) {
      setErr(r.error);
      setExams([]);
      return;
    }
    setExams(r.data);
    // Preselect: ?exam= from the list page first, else the newest exam.
    if (!paramApplied.current) {
      paramApplied.current = true;
      let wanted: number | null = null;
      try {
        const p = new URLSearchParams(window.location.search).get('exam');
        wanted = p ? Number(p) : null;
      } catch {
        wanted = null;
      }
      const match = wanted !== null && r.data.some((e) => e.id === wanted) ? wanted : null;
      setExamId(match ?? (r.data.length > 0 ? r.data[0].id : null));
    } else if (r.data.length > 0 && !r.data.some((e) => e.id === examId)) {
      setExamId(r.data[0].id);
    } else if (r.data.length === 0) {
      setExamId(null);
    }
  };

  const loadMarks = async (id: number) => {
    setErr('');
    setLoadingMarks(true);
    const r = await api.getExamMarks(id);
    setLoadingMarks(false);
    if (!r.ok) {
      setErr(r.error);
      setData(null);
      return;
    }
    setData(r.data);
    setEdits({});
    setScheduleAt(isoToDatetimeLocal(r.data.exam.publishAt));
  };

  useEffect(() => {
    loadExams(className);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [className]);

  useEffect(() => {
    if (examId !== null) loadMarks(examId);
    else setData(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [examId]);

  const effective = (studentId: number, subject: string): string => {
    const key = cellKey(studentId, subject);
    if (key in edits) return edits[key];
    const row = data?.students.find((s) => s.studentId === studentId);
    const v = row?.marks[subject];
    return v === null || v === undefined ? '' : String(v);
  };

  const setCell = (studentId: number, subject: string, value: string) => {
    setEdits((prev) => ({ ...prev, [cellKey(studentId, subject)]: value }));
  };

  // Completion counts use the effective (saved + unsaved) values.
  const completion = () => {
    if (!data) return { done: 0, total: 0, missing: 0 };
    const subjects = data.exam.subjects.map((s) => s.subject);
    let done = 0;
    let missing = 0;
    for (const s of data.students) {
      const filled = subjects.filter((sub) => effective(s.studentId, sub).trim() !== '').length;
      missing += subjects.length - filled;
      if (filled === subjects.length) done += 1;
    }
    return { done, total: data.students.length, missing };
  };

  const saveMarks = async () => {
    if (!data) return;
    setErr('');
    setMsg('');
    const marks: { studentId: number; subject: string; marks: number }[] = [];
    for (const s of data.students) {
      for (const sub of data.exam.subjects) {
        const raw = effective(s.studentId, sub.subject).trim();
        if (raw === '') continue;
        const n = Number(raw);
        if (!Number.isFinite(n) || n < 0 || n > sub.fullMarks) {
          setErr(
            t('ভুল নম্বর: ') +
              `${s.name} — ${sub.subject} (${t('পূর্ণমান')} ${fmt.num(sub.fullMarks)})`,
          );
          return;
        }
        // Send only cells that changed from the saved value.
        const saved = s.marks[sub.subject];
        if (saved === n) continue;
        marks.push({ studentId: s.studentId, subject: sub.subject, marks: n });
      }
    }
    if (marks.length === 0) {
      setMsg(t('কোনো পরিবর্তন নেই — সংরক্ষণের কিছু নেই।'));
      return;
    }
    setSaving(true);
    const r = await api.saveExamMarks(data.exam.id, marks);
    setSaving(false);
    if (!r.ok) {
      setErr(r.error);
      return;
    }
    setData(r.data);
    setEdits({});
    setMsg(t('নম্বর সংরক্ষিত হয়েছে।'));
  };

  const publishNow = async () => {
    if (!data) return;
    setErr('');
    setMsg('');
    setPublishing(true);
    const r = await api.publishExamNow(data.exam.id);
    setPublishing(false);
    if (!r.ok) {
      // Completeness gate error comes from the backend in Bengali.
      setErr(r.error);
      return;
    }
    setMsg(t('ফলাফল প্রকাশিত হয়েছে — শিক্ষার্থীরা এখন দেখতে পাবে।'));
    loadMarks(data.exam.id);
  };

  const schedulePublish = async () => {
    if (!data) return;
    setErr('');
    setMsg('');
    if (!scheduleAt) {
      setErr(t('প্রকাশের তারিখ ও সময় দিন।'));
      return;
    }
    const at = new Date(scheduleAt);
    if (Number.isNaN(at.getTime()) || at.getTime() <= Date.now()) {
      setErr(t('প্রকাশের সময় ভবিষ্যতের হতে হবে।'));
      return;
    }
    setPublishing(true);
    // Draft → schedule via /publish; already-scheduled → reschedule via /schedule.
    const r =
      data.exam.publishStatus === 'scheduled'
        ? await api.scheduleExam(data.exam.id, scheduleAt)
        : await api.publishExam(data.exam.id, scheduleAt);
    setPublishing(false);
    if (!r.ok) {
      setErr(r.error);
      return;
    }
    setMsg(t('প্রকাশের সময়সূচি সংরক্ষিত হয়েছে।'));
    loadMarks(data.exam.id);
  };

  const comp = completion();
  const isDisabled = exam?.status === 'disabled';
  const isPublished = exam?.publishStatus === 'published';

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

  return (
    <div>
      <h1 style={{ fontSize: 19 }}>{t('নম্বর দেওয়া ও প্রকাশ')}</h1>
      <p className="muted">
        {t('শ্রেণি ও পরীক্ষা বেছে নম্বর দিন। সব ছাত্রের সব বিষয়ের নম্বর দেওয়া হলে ফলাফল প্রকাশ করা যাবে — এখনই প্রকাশ করুন, অথবা ভবিষ্যতের সময় ঠিক করুন। প্রকাশের পরও অ্যাডমিন নম্বর ঠিক করতে পারবেন।')}
      </p>
      {err && <div className="err">{err}</div>}
      {msg && <div className="msg-ok">{msg}</div>}

      <div className="panel">
        <div style={{ marginBottom: 10 }}>
          <label>{t('শ্রেণি')}</label>
          <div>
            {classNames.map((c) => chip(className === c, () => setClassName(c), fmt.classLabel(c, labelBn(c))))}
          </div>
        </div>
        <div>
          <label>{t('পরীক্ষা')}</label>
          {loadingExams ? (
            <p className="muted">{t('লোড হচ্ছে…')}</p>
          ) : exams.length === 0 ? (
            <p className="muted">{t('এই শ্রেণিতে কোনো পরীক্ষা নেই।')}</p>
          ) : (
            <select value={examId ?? ''} onChange={(e) => setExamId(Number(e.target.value))} style={{ maxWidth: 420 }}>
              {exams.map((e) => (
                <option key={e.id} value={e.id}>
                  {examTitle(e, fmt.lang)}
                  {e.examDate ? ` — ${fmt.date(e.examDate)}` : ''}
                </option>
              ))}
            </select>
          )}
        </div>
      </div>

      {exam && (
        <div className="panel">
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, alignItems: 'center', marginBottom: 12 }}>
            <h2 style={{ margin: 0, marginRight: 'auto', fontSize: 16 }}>{examTitle(exam, fmt.lang)}</h2>
            <span className="badge">{examStatusBn(exam.status, fmt.lang)}</span>
            <span className="badge">{publishStatusBn(exam.publishStatus, fmt.lang)}</span>
            {exam.publishStatus === 'scheduled' && exam.publishAt && (
              <span className="muted">{fmtPublishAtBn(exam.publishAt, fmt.lang)}</span>
            )}
          </div>
          {isDisabled && (
            <div className="err">{t('এই পরীক্ষাটি বন্ধ আছে — নম্বর দেওয়া যাবে না। চালু করতে পরীক্ষার তালিকা থেকে "চালু করুন" চাপুন।')}</div>
          )}
          <p className="muted" style={{ margin: '0 0 12px' }}>
            {t('সম্পূর্ণ হয়েছে: ')}
            <b>
              {fmt.num(comp.done)} / {fmt.num(comp.total)} {t('জন ছাত্র')}
            </b>
            {comp.missing > 0 && (
              <>
                {' — '}
                {fmt.num(comp.missing)} {t('টি বিষয়ের নম্বর বাকি আছে')}
              </>
            )}
          </p>
          {loadingMarks ? (
            <p className="muted">{t('লোড হচ্ছে…')}</p>
          ) : !data || data.students.length === 0 ? (
            <p className="muted">{t('এই শ্রেণিতে কোনো সক্রিয় ছাত্র নেই।')}</p>
          ) : (
            <>
              <table>
                <thead>
                  <tr>
                    <th>{t('ছাত্র')}</th>
                    <th>{t('রোল')}</th>
                    {data.exam.subjects.map((s) => (
                      <th key={s.subject}>
                        {s.subject}
                        <br />
                        <span className="muted">
                          {t('পূর্ণমান')} {fmt.num(s.fullMarks)}
                        </span>
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {data.students.map((s) => (
                    <tr key={s.studentId}>
                      <td>{s.name}</td>
                      <td>{fmt.num(s.roll)}</td>
                      {data.exam.subjects.map((sub) => (
                        <td key={sub.subject}>
                          <input
                            type="number"
                            min={0}
                            max={sub.fullMarks}
                            value={effective(s.studentId, sub.subject)}
                            disabled={isDisabled}
                            onChange={(e) => setCell(s.studentId, sub.subject, e.target.value)}
                            style={{ width: 76, minWidth: 64 }}
                            aria-label={`${s.name} — ${sub.subject}`}
                          />
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
              <div style={{ marginTop: 12, display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                <button type="button" className="btn" disabled={saving || isDisabled} onClick={saveMarks}>
                  {saving ? t('সংরক্ষণ হচ্ছে…') : t('নম্বর সংরক্ষণ করুন')}
                </button>
              </div>
            </>
          )}
        </div>
      )}

      {exam && !isPublished && (
        <div className="panel">
          <h2 style={{ fontSize: 16, marginTop: 0 }}>{t('ফলাফল প্রকাশ')}</h2>
          <p className="muted">
            {exam.publishStatus === 'scheduled'
              ? t('এই পরীক্ষার প্রকাশের সময় ঠিক করা আছে — সময় বদলাতে নিচে নতুন সময় দিন।')
              : t('সব ছাত্রের সব বিষয়ের নম্বর দেওয়া থাকলেই প্রকাশ করা যাবে।')}
          </p>
          <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap', alignItems: 'flex-end' }}>
            <div style={{ flex: '1 1 220px', maxWidth: 320 }}>
              <label>{t('প্রকাশের তারিখ ও সময়')}</label>
              <input
                type="datetime-local"
                value={scheduleAt}
                onChange={(e) => setScheduleAt(e.target.value)}
              />
            </div>
            <button type="button" className="btn secondary" disabled={publishing || isDisabled} onClick={schedulePublish}>
              {publishing
                ? t('সংরক্ষণ হচ্ছে…')
                : exam.publishStatus === 'scheduled'
                  ? t('সময় বদলান')
                  : t('সময়সূচি অনুযায়ী প্রকাশ করুন')}
            </button>
            <button type="button" className="btn" disabled={publishing || isDisabled} onClick={publishNow}>
              {publishing ? t('প্রকাশ হচ্ছে…') : t('এখনই প্রকাশ করুন')}
            </button>
          </div>
        </div>
      )}

      {exam && isPublished && (
        <div className="panel">
          <h2 style={{ fontSize: 16, marginTop: 0 }}>{t('ফলাফল প্রকাশিত')}</h2>
          <p className="muted">
            {t('এই পরীক্ষার ফলাফল শিক্ষার্থীদের কাছে প্রকাশিত হয়েছে। ভুল থাকলে উপরের নম্বর ঠিক করে আবার সংরক্ষণ করুন — সংশোধন সঙ্গে সঙ্গে দেখাবে।')}
          </p>
        </div>
      )}
    </div>
  );
}

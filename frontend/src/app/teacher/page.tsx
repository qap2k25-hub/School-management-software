'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { api, type AttendanceStatus, type ResultExam, type ResultExamMarksData, type TeacherClassInfo, type TeacherClassStudent, type TeacherLoginOut } from '@/lib/api';
import { useLang } from '@/lib/i18n';
import { classBn, fmtDateBn, toBn, todayStr } from '@/lib/utils';
import styles from './teacher.module.css';

const STATUS_LABEL: Record<AttendanceStatus, string> = {
  present: 'উপস্থিত',
  absent: 'অনুপস্থিত',
  late: 'দেরি',
};

// Result system (Phase 3) — teacher marks entry. No GPA/grades/positions.
const EXAM_TYPE_LABEL: Record<string, string> = {
  weekly: 'সাপ্তাহিক পরীক্ষা',
  monthly: 'মাসিক পরীক্ষা',
  model: 'মডেল টেস্ট',
};

// A scheduled exam whose publish time has passed counts as published:
// the teacher can no longer enter or correct marks for it.
const examIsPublished = (e: ResultExam): boolean =>
  e.publishStatus === 'published' ||
  (e.publishStatus === 'scheduled' && !!e.publishAt && new Date(e.publishAt).getTime() <= Date.now());

// Empty = the exam accepts marks; otherwise the Bengali lock reason.
const examLockReason = (e: ResultExam): string => {
  if (e.status === 'disabled') return 'এই পরীক্ষাটি বন্ধ আছে — নম্বর দেওয়া যাবে না।';
  if (examIsPublished(e)) return 'ফলাফল প্রকাশ হয়ে গেছে — আর নম্বর দেওয়া বা বদলানো যাবে না।';
  return '';
};

// Teacher dashboard — standalone, phone-first (no admin Shell; teachers
// are not admins). Shows only the teacher's own assigned classes
// (server-enforced, and the UI never offers any other class). Tapping a
// class opens the marking view for that class on the same page.
export default function TeacherDashboardPage() {
  const router = useRouter();
  const { t } = useLang();
  const today = todayStr();

  const [teacher, setTeacher] = useState<TeacherLoginOut | null>(null);
  const [classes, setClasses] = useState<TeacherClassInfo[]>([]);
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState('');

  // Marking view state (same page, per selected class).
  const [selectedClass, setSelectedClass] = useState<string | null>(null);
  const [date, setDate] = useState(today);
  const [students, setStudents] = useState<TeacherClassStudent[]>([]);
  const [studentsLoading, setStudentsLoading] = useState(false);
  const [studentsErr, setStudentsErr] = useState('');
  // Chosen status per student id. Seeded from the server's existing marks
  // for the day (null = not marked yet, not sent on save).
  const [marks, setMarks] = useState<Record<number, AttendanceStatus>>({});
  const [saving, setSaving] = useState(false);
  const [saveErr, setSaveErr] = useState('');
  const [saveMsg, setSaveMsg] = useState('');

  // Marks-entry view state ("নম্বর" tab, same page, per selected class).
  const [view, setView] = useState<'attendance' | 'marks'>('attendance');
  const [exams, setExams] = useState<ResultExam[]>([]);
  const [examsLoading, setExamsLoading] = useState(false);
  const [examsErr, setExamsErr] = useState('');
  const [selectedExamId, setSelectedExamId] = useState<number | null>(null);
  const [marksData, setMarksData] = useState<ResultExamMarksData | null>(null);
  const [marksLoading, setMarksLoading] = useState(false);
  const [marksErr, setMarksErr] = useState('');
  // Entered marks, keyed "studentId:subject". '' = not entered yet
  // (null on the server); '0' is a real mark (absent student).
  const [markValues, setMarkValues] = useState<Record<string, string>>({});
  const [marksSaving, setMarksSaving] = useState(false);
  const [marksSaveErr, setMarksSaveErr] = useState('');
  const [marksSaveMsg, setMarksSaveMsg] = useState('');

  // Change password state.
  const [currentPw, setCurrentPw] = useState('');
  const [newPw, setNewPw] = useState('');
  const [pwErr, setPwErr] = useState('');
  const [pwOk, setPwOk] = useState('');
  const [pwBusy, setPwBusy] = useState(false);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const me = await api.teacherMe();
      if (cancelled) return;
      if (!me.ok) {
        router.replace('/teacher/login');
        return;
      }
      setTeacher(me.data.teacher);
      const cls = await api.teacherClasses();
      if (cancelled) return;
      if (!cls.ok) {
        setErr(cls.error);
      } else {
        setClasses(cls.data.classes);
      }
      setLoading(false);
    })();
    return () => {
      cancelled = true;
    };
  }, [router]);

  const loadStudents = useCallback(
    async (className: string, d: string) => {
      if (d > today) {
        setStudentsErr(t('ভবিষ্যতের তারিখে হাজিরা দেওয়া যাবে না।'));
        setStudents([]);
        setMarks({});
        return;
      }
      setStudentsLoading(true);
      setStudentsErr('');
      setSaveMsg('');
      setSaveErr('');
      const r = await api.teacherClassStudents(className, d);
      setStudentsLoading(false);
      if (!r.ok) {
        setStudentsErr(r.error);
        setStudents([]);
        setMarks({});
        return;
      }
      setStudents(r.data.students);
      const seed: Record<number, AttendanceStatus> = {};
      for (const s of r.data.students) {
        if (s.status) seed[s.id] = s.status;
      }
      setMarks(seed);
    },
    [today, t],
  );

  // ---- Marks entry (Result system, Phase 3) ----
  const loadExams = useCallback(async (className: string) => {
    setExamsLoading(true);
    setExamsErr('');
    setSelectedExamId(null);
    setMarksData(null);
    setMarkValues({});
    setMarksSaveMsg('');
    setMarksSaveErr('');
    const r = await api.teacherExams(className);
    setExamsLoading(false);
    if (!r.ok) {
      setExamsErr(r.error);
      setExams([]);
      return;
    }
    setExams(r.data.exams);
  }, []);

  const loadMarks = useCallback(async (examId: number) => {
    setMarksLoading(true);
    setMarksErr('');
    setMarksSaveMsg('');
    setMarksSaveErr('');
    const r = await api.teacherExamMarks(examId);
    setMarksLoading(false);
    if (!r.ok) {
      setMarksErr(r.error);
      setMarksData(null);
      setMarkValues({});
      return;
    }
    setMarksData(r.data);
    const seed: Record<string, string> = {};
    for (const s of r.data.students) {
      for (const [subject, m] of Object.entries(s.marks)) {
        if (m !== null && m !== undefined) seed[`${s.studentId}:${subject}`] = String(m);
      }
    }
    setMarkValues(seed);
  }, []);

  const selectExam = (examId: number) => {
    setSelectedExamId(examId);
    loadMarks(examId);
  };

  const setMarkValue = (studentId: number, subject: string, value: string) => {
    // Digits only — the server validates 0 <= marks <= fullMarks on save.
    if (value !== '' && !/^\d+$/.test(value)) return;
    setMarkValues((prev) => ({ ...prev, [`${studentId}:${subject}`]: value }));
    setMarksSaveMsg('');
  };

  const marksCounts = useMemo(() => {
    if (!marksData) return { entered: 0, total: 0 };
    let total = 0;
    let entered = 0;
    for (const s of marksData.students) {
      for (const sub of marksData.exam.subjects) {
        total += 1;
        if (markValues[`${s.studentId}:${sub.subject}`] !== undefined && markValues[`${s.studentId}:${sub.subject}`] !== '') entered += 1;
      }
    }
    return { entered, total };
  }, [marksData, markValues]);

  const saveMarks = async () => {
    if (!marksData || !selectedExamId) return;
    const exam = marksData.exam;
    const fullBySubject = new Map(exam.subjects.map((s) => [s.subject, s.fullMarks]));
    const payload: { studentId: number; subject: string; marks: number }[] = [];
    for (const s of marksData.students) {
      for (const sub of exam.subjects) {
        const raw = markValues[`${s.studentId}:${sub.subject}`];
        if (raw === undefined || raw === '') continue; // not entered yet
        const n = Number(raw);
        const full = fullBySubject.get(sub.subject) ?? 0;
        if (!Number.isInteger(n) || n < 0 || n > full) {
          setMarksSaveErr(
            `${s.name} (রোল ${toBn(s.roll)}) — ${sub.subject}: ${toBn(n)} নম্বর দেওয়া যাবে না। পূর্ণমান ${toBn(full)}।`,
          );
          return;
        }
        payload.push({ studentId: s.studentId, subject: sub.subject, marks: n });
      }
    }
    if (payload.length === 0) {
      setMarksSaveErr(t('কমপক্ষে একজনের নম্বর দিন।'));
      return;
    }
    setMarksSaving(true);
    setMarksSaveErr('');
    setMarksSaveMsg('');
    const r = await api.teacherSaveExamMarks(selectedExamId, { marks: payload });
    setMarksSaving(false);
    if (!r.ok) {
      // Backend Bengali error (over full marks, disabled, published, …).
      setMarksSaveErr(r.error);
      return;
    }
    setMarksData(r.data);
    const seed: Record<string, string> = {};
    for (const s of r.data.students) {
      for (const [subject, m] of Object.entries(s.marks)) {
        if (m !== null && m !== undefined) seed[`${s.studentId}:${subject}`] = String(m);
      }
    }
    setMarkValues(seed);
    setMarksSaveMsg(t('নম্বর সংরক্ষণ হয়েছে।') + ' ' + toBn(payload.length) + ' ' + t('টি নম্বর দেওয়া হয়েছে।'));
  };

  // Load the exams whenever the marks tab is opened for a class.
  useEffect(() => {
    if (view !== 'marks' || !selectedClass) return;
    loadExams(selectedClass);
  }, [view, selectedClass, loadExams]);

  // Load the class list whenever the selected class or the date changes.
  useEffect(() => {
    if (!selectedClass) return;
    loadStudents(selectedClass, date);
  }, [selectedClass, date, loadStudents]);

  const openClass = (className: string) => {
    setSelectedClass(className);
    setDate(today);
    setSaveMsg('');
    setSaveErr('');
    setView('attendance');
    setExams([]);
    setExamsErr('');
    setSelectedExamId(null);
    setMarksData(null);
    setMarkValues({});
    setMarksSaveMsg('');
    setMarksSaveErr('');
  };

  const setMark = (studentId: number, status: AttendanceStatus) => {
    setMarks((prev) => ({ ...prev, [studentId]: status }));
    setSaveMsg('');
  };

  const markAllPresent = () => {
    const all: Record<number, AttendanceStatus> = {};
    for (const s of students) all[s.id] = 'present';
    setMarks(all);
    setSaveMsg('');
  };

  const counts = useMemo(() => {
    let present = 0;
    let absent = 0;
    let late = 0;
    for (const s of students) {
      const m = marks[s.id];
      if (m === 'present') present += 1;
      else if (m === 'absent') absent += 1;
      else if (m === 'late') late += 1;
    }
    return { present, absent, late, unmarked: students.length - present - absent - late };
  }, [students, marks]);

  const save = async () => {
    if (!selectedClass) return;
    const chosen = Object.entries(marks).map(([id, status]) => ({
      studentId: Number(id),
      status,
    }));
    if (chosen.length === 0) {
      setSaveErr(t('কমপক্ষে একজন শিক্ষার্থীর হাজিরা নির্বাচন করুন।'));
      return;
    }
    setSaving(true);
    setSaveErr('');
    setSaveMsg('');
    const r = await api.teacherMarkAttendance({ className: selectedClass, date, marks: chosen });
    setSaving(false);
    if (!r.ok) {
      setSaveErr(r.error);
      return;
    }
    // Refresh the shown marks/times from what the server saved.
    const byId = new Map(r.data.records.map((rec) => [rec.studentId, rec]));
    setStudents((prev) =>
      prev.map((s) => {
        const rec = byId.get(s.id);
        if (!rec) return s;
        return { ...s, status: rec.status, time: rec.time, markedVia: rec.markedVia };
      }),
    );
    const p = r.data.records.filter((rec) => rec.status === 'present').length;
    const a = r.data.records.filter((rec) => rec.status === 'absent').length;
    const l = r.data.records.filter((rec) => rec.status === 'late').length;
    setSaveMsg(
      t('হাজিরা সংরক্ষণ হয়েছে।') +
        ' ' +
        t('উপস্থিত') + ' ' + toBn(p) + ' • ' + t('অনুপস্থিত') + ' ' + toBn(a) + ' • ' + t('দেরি') + ' ' + toBn(l),
    );
  };

  const changePassword = async () => {
    if (!currentPw || !newPw) {
      setPwErr(t('সব ঘর পূরণ করুন।'));
      return;
    }
    if (newPw.length < 6) {
      setPwErr(t('নতুন পাসওয়ার্ড কমপক্ষে ৬ অক্ষরের হতে হবে।'));
      return;
    }
    setPwBusy(true);
    setPwErr('');
    setPwOk('');
    const r = await api.teacherChangePassword({ currentPassword: currentPw, newPassword: newPw });
    setPwBusy(false);
    if (!r.ok) {
      setPwErr(r.error);
      return;
    }
    setCurrentPw('');
    setNewPw('');
    setPwOk(t('পাসওয়ার্ড পরিবর্তন হয়েছে।'));
  };

  const handleLogout = async () => {
    try {
      await api.teacherLogout();
    } catch {
      // Even if the call fails, the local session is unusable — still
      // send the teacher to the login page.
    }
    router.replace('/teacher/login');
  };

  if (loading || !teacher) {
    return (
      <div className={styles.dashWrap}>
        <div className={styles.dashBody}>
          <p className={styles.muted}>{t('লোড হচ্ছে…')}</p>
        </div>
      </div>
    );
  }

  const selectedClassBn = selectedClass ? `${classBn(selectedClass)} শ্রেণি` : '';

  return (
    <div className={styles.dashWrap}>
      <header className={styles.dashHeader}>
        <div className={styles.dashHeaderInner}>
          <div className={styles.dashTitle}>
            <h1 className={styles.dashName}>{teacher.name}</h1>
            <p className={styles.dashSub}>
              {teacher.designation ? `${teacher.designation} • ` : ''}
              {t('শিক্ষক ড্যাশবোর্ড')}
            </p>
          </div>
          <button type="button" className={styles.logoutBtn} onClick={handleLogout} aria-label={t('লগআউট')}>
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
              <polyline points="16 17 21 12 16 7" />
              <line x1="21" y1="12" x2="9" y2="12" />
            </svg>
            <span>{t('লগআউট')}</span>
          </button>
        </div>
      </header>

      <div className={styles.dashBody}>
        {err && <div className={styles.err}>{err}</div>}

        {selectedClass ? (
          <>
            <button type="button" className={styles.backBtn} onClick={() => setSelectedClass(null)}>
              {t('← আমার শ্রেণি')}
            </button>
            <div className={styles.tabRow} role="tablist" aria-label={t('শ্রেণির কাজ')}>
              <button
                type="button"
                role="tab"
                aria-selected={view === 'attendance'}
                className={styles.tabBtn + (view === 'attendance' ? ' ' + styles.tabBtnActive : '')}
                onClick={() => setView('attendance')}
              >
                {t('হাজিরা')}
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={view === 'marks'}
                className={styles.tabBtn + (view === 'marks' ? ' ' + styles.tabBtnActive : '')}
                onClick={() => setView('marks')}
              >
                {t('নম্বর')}
              </button>
            </div>
            {view === 'attendance' ? (
            <div className={styles.panel}>
              <h2 className={styles.panelTitle}>
                {selectedClassBn} — {t('হাজিরা')}
              </h2>
              <div className={styles.dateRow}>
                <label className={styles.dateLabel} htmlFor="teacher-attendance-date">
                  {t('তারিখ')}
                </label>
                <input
                  id="teacher-attendance-date"
                  className={styles.dateInput}
                  type="date"
                  value={date}
                  max={today}
                  onChange={(e) => {
                    if (e.target.value) setDate(e.target.value);
                  }}
                />
                <span className={styles.muted} style={{ margin: 0 }}>{fmtDateBn(date)}</span>
              </div>

              {studentsErr && <div className={styles.err}>{studentsErr}</div>}
              {saveErr && <div className={styles.err}>{saveErr}</div>}
              {saveMsg && <div className={styles.success}>{saveMsg}</div>}

              {studentsLoading ? (
                <p className={styles.muted}>{t('লোড হচ্ছে…')}</p>
              ) : students.length === 0 ? (
                !studentsErr && <p className={styles.emptyMsg}>{t('এই শ্রেণিতে কোনো শিক্ষার্থী নেই।')}</p>
              ) : (
                <>
                  <button
                    type="button"
                    className={styles.allPresentBtn}
                    onClick={markAllPresent}
                    disabled={studentsLoading}
                  >
                    {t('সবাই উপস্থিত')}
                  </button>
                  {students.map((s) => {
                    const via = String(s.markedVia || '').toLowerCase();
                    const isCard = via.includes('rfid') || via.includes('card');
                    const chosen = marks[s.id];
                    return (
                      <div key={s.id} className={styles.studentRow}>
                        <div className={styles.studentInfo}>
                          <div className={styles.avatar} aria-hidden="true">
                            {s.photo ? (
                              // eslint-disable-next-line @next/next/no-img-element
                              <img src={s.photo} alt="" />
                            ) : (
                              s.name.charAt(0)
                            )}
                          </div>
                          <div style={{ minWidth: 0 }}>
                            <div className={styles.studentName}>{s.name}</div>
                            <div className={styles.studentMeta}>
                              <span>{t('রোল')} {toBn(s.roll)}</span>
                              {s.status && s.time && (
                                <span>
                                  • {STATUS_LABEL[s.status]} {toBn(s.time)}
                                </span>
                              )}
                              {isCard && <span className={styles.cardBadge}>{t('কার্ড')}</span>}
                            </div>
                          </div>
                        </div>
                        <div className={styles.seg} role="group" aria-label={`${s.name} — ${t('হাজিরা')}`}>
                          {(Object.keys(STATUS_LABEL) as AttendanceStatus[]).map((st) => (
                            <button
                              key={st}
                              type="button"
                              className={
                                styles.segBtn +
                                (chosen === st
                                  ? ' ' +
                                    (st === 'present'
                                      ? styles.segBtnPresent
                                      : st === 'absent'
                                        ? styles.segBtnAbsent
                                        : styles.segBtnLate)
                                  : '')
                              }
                              aria-pressed={chosen === st}
                              onClick={() => setMark(s.id, st)}
                            >
                              {t(STATUS_LABEL[st])}
                            </button>
                          ))}
                        </div>
                      </div>
                    );
                  })}
                  <p className={styles.summaryLine}>
                    {t('উপস্থিত')} {toBn(counts.present)} • {t('অনুপস্থিত')} {toBn(counts.absent)} • {t('দেরি')}{' '}
                    {toBn(counts.late)}
                    {counts.unmarked > 0 && ` • ${t('বাকি')} ${toBn(counts.unmarked)}`}
                  </p>
                  <button type="button" className={styles.saveBtn} disabled={saving} onClick={save}>
                    {saving ? t('সংরক্ষণ হচ্ছে…') : t('হাজিরা সংরক্ষণ করুন')}
                  </button>
                </>
              )}
            </div>
            ) : (
            <div className={styles.panel}>
              <h2 className={styles.panelTitle}>
                {selectedClassBn} — {t('নম্বর')}
              </h2>
              <p className={styles.muted}>
                {t('পরীক্ষা নির্বাচন করুন, তারপর প্রত্যেক শিক্ষার্থীর প্রত্যেক বিষয়ের নম্বর দিন। অনুপস্থিত শিক্ষার্থীর নম্বর ০ দিন।')}
              </p>

              {examsErr && <div className={styles.err}>{examsErr}</div>}
              {examsLoading ? (
                <p className={styles.muted}>{t('লোড হচ্ছে…')}</p>
              ) : exams.length === 0 ? (
                !examsErr && <p className={styles.emptyMsg}>{t('এই শ্রেণির কোনো পরীক্ষা তৈরি হয়নি।')}</p>
              ) : (
                <div className={styles.examList}>
                  {exams.map((e) => {
                    const lock = examLockReason(e);
                    const isSelected = selectedExamId === e.id;
                    return (
                      <button
                        key={e.id}
                        type="button"
                        className={styles.examCard + (isSelected ? ' ' + styles.examCardSelected : '')}
                        aria-pressed={isSelected}
                        onClick={() => selectExam(e.id)}
                      >
                        <span className={styles.examName}>{e.name || EXAM_TYPE_LABEL[e.type] || e.type}</span>
                        <span className={styles.examMeta}>
                          {EXAM_TYPE_LABEL[e.type] || e.type}
                          {e.label ? ` • ${e.label}` : ''}
                          {e.examDate ? ` • ${fmtDateBn(e.examDate)}` : ''}
                        </span>
                        <span className={styles.examBadges}>
                          {e.status === 'disabled' ? (
                            <span className={styles.badgeDisabled}>{t('বন্ধ')}</span>
                          ) : examIsPublished(e) ? (
                            <span className={styles.badgePublished}>{t('প্রকাশ হয়েছে')}</span>
                          ) : e.publishStatus === 'scheduled' ? (
                            <span className={styles.badgeScheduled}>{t('প্রকাশের সময় নির্ধারিত')}</span>
                          ) : (
                            <span className={styles.badgeDraft}>{t('খসড়া')}</span>
                          )}
                          {lock && <span className={styles.examLock}>{lock}</span>}
                        </span>
                      </button>
                    );
                  })}
                </div>
              )}

              {selectedExamId !== null && marksData && (
                <>
                  {examLockReason(marksData.exam) ? (
                    <div className={styles.err}>{examLockReason(marksData.exam)}</div>
                  ) : (
                    <p className={styles.muted}>
                      {t('ফলাফল প্রকাশের আগ পর্যন্ত নম্বর বদলানো যাবে।')}
                    </p>
                  )}
                  {marksSaveErr && <div className={styles.err}>{marksSaveErr}</div>}
                  {marksSaveMsg && <div className={styles.success}>{marksSaveMsg}</div>}
                  {marksData.students.length === 0 ? (
                    <p className={styles.emptyMsg}>{t('এই শ্রেণিতে কোনো শিক্ষার্থী নেই।')}</p>
                  ) : (
                    <>
                      {marksData.students.map((s) => {
                        const locked = examLockReason(marksData.exam) !== '';
                        return (
                          <div key={s.studentId} className={styles.studentRow}>
                            <div className={styles.studentInfo}>
                              <div className={styles.avatar} aria-hidden="true">
                                {s.name.charAt(0)}
                              </div>
                              <div style={{ minWidth: 0 }}>
                                <div className={styles.studentName}>{s.name}</div>
                                <div className={styles.studentMeta}>
                                  <span>{t('রোল')} {toBn(s.roll)}</span>
                                </div>
                              </div>
                            </div>
                            <div className={styles.marksGrid}>
                              {marksData.exam.subjects.map((sub) => (
                                <label key={sub.subject} className={styles.markField}>
                                  <span className={styles.markLabel}>
                                    {sub.subject} ({toBn(sub.fullMarks)})
                                  </span>
                                  <input
                                    type="number"
                                    inputMode="numeric"
                                    min={0}
                                    max={sub.fullMarks}
                                    className={styles.markInput}
                                    value={markValues[`${s.studentId}:${sub.subject}`] ?? ''}
                                    disabled={locked || marksSaving}
                                    aria-label={`${s.name} — ${sub.subject} (${toBn(sub.fullMarks)})`}
                                    onChange={(e) => setMarkValue(s.studentId, sub.subject, e.target.value)}
                                  />
                                </label>
                              ))}
                            </div>
                          </div>
                        );
                      })}
                      <p className={styles.summaryLine}>
                        {t('নম্বর দেওয়া হয়েছে')} {toBn(marksCounts.entered)} / {toBn(marksCounts.total)}
                      </p>
                      {!examLockReason(marksData.exam) && (
                        <button type="button" className={styles.saveBtn} disabled={marksSaving} onClick={saveMarks}>
                          {marksSaving ? t('সংরক্ষণ হচ্ছে…') : t('নম্বর সংরক্ষণ করুন')}
                        </button>
                      )}
                    </>
                  )}
                </>
              )}
              {selectedExamId !== null && marksLoading && <p className={styles.muted}>{t('লোড হচ্ছে…')}</p>}
              {selectedExamId !== null && marksErr && <div className={styles.err}>{marksErr}</div>}
            </div>
            )}
          </>
        ) : (
          <>
            <h2 className={styles.sectionTitle}>{t('আমার শ্রেণি')}</h2>
            {classes.length === 0 ? (
              <p className={styles.emptyMsg}>{t('আপনার কোনো শ্রেণি নির্ধারণ করা হয়নি।')}</p>
            ) : (
              <div className={styles.classGrid}>
                {classes.map((c) => (
                  <button key={c.className} type="button" className={styles.classCard} onClick={() => openClass(c.className)}>
                    <div className={styles.classCardName}>{classBn(c.className)} {t('শ্রেণি')}</div>
                    <div className={styles.classCardCount}>
                      {toBn(c.studentCount)} {t('জন শিক্ষার্থী')}
                    </div>
                  </button>
                ))}
              </div>
            )}

            <div className={styles.panel} style={{ marginTop: 16 }}>
              <h2 className={styles.panelTitle}>{t('পাসওয়ার্ড পরিবর্তন')}</h2>
              {pwErr && <div className={styles.err}>{pwErr}</div>}
              {pwOk && <div className={styles.success}>{pwOk}</div>}
              <label className={styles.label} htmlFor="teacher-current-password">
                {t('বর্তমান পাসওয়ার্ড')}
              </label>
              <input
                id="teacher-current-password"
                className={styles.input}
                type="password"
                value={currentPw}
                onChange={(e) => setCurrentPw(e.target.value)}
                autoComplete="current-password"
              />
              <label className={styles.label} htmlFor="teacher-new-password">
                {t('নতুন পাসওয়ার্ড (কমপক্ষে ৬ অক্ষর)')}
              </label>
              <input
                id="teacher-new-password"
                className={styles.input}
                type="password"
                value={newPw}
                onChange={(e) => setNewPw(e.target.value)}
                autoComplete="new-password"
                onKeyDown={(e) => {
                  if (e.key === 'Enter') changePassword();
                }}
              />
              <button type="button" className={styles.submit} disabled={pwBusy} onClick={changePassword}>
                {pwBusy ? t('লোড হচ্ছে…') : t('পাসওয়ার্ড পরিবর্তন করুন')}
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}

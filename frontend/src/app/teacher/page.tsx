'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { api, type AttendanceStatus, type TeacherClassInfo, type TeacherClassStudent, type TeacherLoginOut } from '@/lib/api';
import { useLang } from '@/lib/i18n';
import { classBn, fmtDateBn, toBn, todayStr } from '@/lib/utils';
import styles from './teacher.module.css';

const STATUS_LABEL: Record<AttendanceStatus, string> = {
  present: 'উপস্থিত',
  absent: 'অনুপস্থিত',
  late: 'দেরি',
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

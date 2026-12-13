'use client';

// Faculty attendance (হাজিরা) — Faculty & Staff menu (Rakibul,
// 2026-12-13). Staff: manual daily marking (present/absent/late) +
// monthly summary. Teachers have no own attendance records, so the
// summary shows distinct days each teacher marked class attendance
// in the month (from AttendanceRecord).
import { Suspense, useEffect, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { api, type Staff, type StaffAttendanceRecord, type Teacher } from '@/lib/api';
import { EmptyState } from '@/components/graphics';
import { useLang, useFmt } from '@/lib/i18n';
import { ADMIN_DIVISIONS, adminDivisionByKey } from '@/lib/divisions';
import { monthInput, todayStr } from '@/lib/utils';

const STATUS_OPTIONS = [
  { value: 'present', label: 'উপস্থিত' },
  { value: 'absent', label: 'অনুপস্থিত' },
  { value: 'late', label: 'বিলম্বে' },
];

function FacultyAttendanceInner() {
  const { t } = useLang();
  const fmt = useFmt();
  const division = adminDivisionByKey(useSearchParams().get('division'));
  const [month, setMonth] = useState(monthInput());
  const [date, setDate] = useState(todayStr());
  const [teachers, setTeachers] = useState<Teacher[]>([]);
  const [staff, setStaff] = useState<Staff[]>([]);
  const [marks, setMarks] = useState<Record<number, string>>({});
  const [monthRecords, setMonthRecords] = useState<StaffAttendanceRecord[]>([]);
  const [teacherDays, setTeacherDays] = useState<Record<number, number>>({});
  const [err, setErr] = useState('');
  const [msg, setMsg] = useState('');

  const inDivision = (divisions: string[] | undefined, department?: string) => {
    if (!division) return true;
    if (divisions && divisions.length) return divisions.includes(division.key);
    const legacy = ADMIN_DIVISIONS.find((d) => d.program === department);
    return (legacy ? legacy.key : 'coaching') === division.key;
  };

  const loadPeople = async () => {
    const div = division ? '?division=' + division.key : '';
    const [tc, st] = await Promise.all([
      api.get<Teacher[]>('/api/teachers' + div),
      api.get<Staff[]>('/api/staff' + div),
    ]);
    if (tc.ok) setTeachers(tc.data);
    if (st.ok) setStaff(st.data);
    else setErr(st.error);
  };
  const loadDay = async (d: string) => {
    const r = await api.get<StaffAttendanceRecord[]>('/api/staff-attendance?date=' + d);
    if (r.ok) {
      const next: Record<number, string> = {};
      for (const rec of r.data) next[rec.staffRow] = rec.status;
      setMarks(next);
    }
  };
  const loadMonth = async (m: string) => {
    const [sr, tr] = await Promise.all([
      api.get<StaffAttendanceRecord[]>('/api/staff-attendance?month=' + m),
      api.get<{ teacherRow: number; days: number }[]>('/api/teacher-attendance-summary?month=' + m),
    ]);
    if (sr.ok) setMonthRecords(sr.data);
    if (tr.ok) {
      const next: Record<number, number> = {};
      for (const row of tr.data) next[row.teacherRow] = row.days;
      setTeacherDays(next);
    }
  };
  useEffect(() => {
    loadPeople();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useEffect(() => {
    loadDay(date);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [date]);
  useEffect(() => {
    loadMonth(month);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [month]);

  const shownStaff = staff.filter((st) => inDivision(st.divisions) && st.status !== 'নিষ্ক্রিয়');
  const shownTeachers = teachers.filter((tc) => inDivision(tc.divisions, tc.department));

  const saveMarks = async () => {
    const payload = shownStaff
      .filter((st) => marks[st.row])
      .map((st) => ({ staffId: st.row, status: marks[st.row] }));
    if (!payload.length) {
      setErr(t('আগে হাজিরা বেছে নিন।'));
      return;
    }
    const r = await api.post<{ saved: number }>('/api/staff-attendance', { date, marks: payload });
    if (!r.ok) {
      setErr(r.error);
      return;
    }
    setMsg(t('হাজিরা সংরক্ষিত হয়েছে।'));
    loadMonth(month);
  };

  const staffSummary = (row: number) => {
    const recs = monthRecords.filter((r) => r.staffRow === row);
    return {
      present: recs.filter((r) => r.status === 'present').length,
      absent: recs.filter((r) => r.status === 'absent').length,
      late: recs.filter((r) => r.status === 'late').length,
    };
  };

  return (
    <div>
      <h1 style={{ fontSize: 19 }}>
        {t('হাজিরা')}
        {division ? ` — ${t(division.label)}` : ''}
      </h1>
      {err && <div className="err">{err}</div>}
      {msg && <div className="okmsg">{msg}</div>}

      <div className="panel">
        <h2>{t('কর্মচারীর দৈনিক হাজিরা')}</h2>
        <div className="row">
          <div>
            <label>{t('তারিখ')}</label>
            <input type="date" value={date} onChange={(e) => setDate(e.target.value)} />
          </div>
        </div>
        {shownStaff.length === 0 ? (
          <EmptyState>{t('এখনো কোনো কর্মচারী যোগ করা হয়নি।')}</EmptyState>
        ) : (
          <>
            <table>
              <thead>
                <tr>
                  <th>{t('নাম (বাংলা)')}</th>
                  <th>{t('পদবি')}</th>
                  <th>{t('হাজিরা')}</th>
                </tr>
              </thead>
              <tbody>
                {shownStaff.map((st) => (
                  <tr key={st.row}>
                    <td>{st.name}</td>
                    <td>{st.designation || '—'}</td>
                    <td>
                      <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap' }}>
                        {STATUS_OPTIONS.map((o) => (
                          <label key={o.value} style={{ display: 'flex', alignItems: 'center', gap: 5, fontWeight: 400 }}>
                            <input
                              type="radio"
                              name={'att-' + st.row}
                              checked={marks[st.row] === o.value}
                              onChange={() => setMarks({ ...marks, [st.row]: o.value })}
                            />
                            {t(o.label)}
                          </label>
                        ))}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            <button className="btn" style={{ marginTop: 12 }} onClick={saveMarks}>
              {t('সংরক্ষণ করুন')}
            </button>
          </>
        )}
      </div>

      <div className="panel">
        <h2>{t('মাসের সারসংক্ষেপ')}</h2>
        <div className="row">
          <div>
            <label>{t('মাস')}</label>
            <input type="month" value={month} onChange={(e) => setMonth(e.target.value)} />
          </div>
        </div>
        <h3>{t('কর্মচারী')}</h3>
        {shownStaff.length === 0 ? (
          <EmptyState>{t('এখনো কোনো কর্মচারী যোগ করা হয়নি।')}</EmptyState>
        ) : (
          <table>
            <thead>
              <tr>
                <th>{t('নাম (বাংলা)')}</th>
                <th>{t('উপস্থিত')}</th>
                <th>{t('অনুপস্থিত')}</th>
                <th>{t('বিলম্বে')}</th>
              </tr>
            </thead>
            <tbody>
              {shownStaff.map((st) => {
                const s = staffSummary(st.row);
                return (
                  <tr key={st.row}>
                    <td>{st.name}</td>
                    <td>{fmt.num(s.present)}</td>
                    <td>{fmt.num(s.absent)}</td>
                    <td>{fmt.num(s.late)}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
        <h3 style={{ marginTop: 18 }}>{t('শিক্ষক')}</h3>
        <p style={{ fontSize: 13, opacity: 0.75 }}>
          {t('শিক্ষক যে কয়দিন ক্লাসের হাজিরা নিয়েছেন, সেই দিনের সংখ্যা।')}
        </p>
        {shownTeachers.length === 0 ? (
          <EmptyState>{t('এই বিভাগে কোনো শিক্ষক নেই।')}</EmptyState>
        ) : (
          <table>
            <thead>
              <tr>
                <th>{t('নাম (বাংলা)')}</th>
                <th>{t('পদবি')}</th>
                <th>{t('হাজিরা নেওয়ার দিন')}</th>
              </tr>
            </thead>
            <tbody>
              {shownTeachers.map((tc) => (
                <tr key={tc.row}>
                  <td>{tc.name}</td>
                  <td>{tc.designation || t('শিক্ষক')}</td>
                  <td>{fmt.num(teacherDays[tc.row] || 0)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}

export default function FacultyAttendancePage() {
  const { t } = useLang();
  return (
    <Suspense fallback={<p>{t('লোড হচ্ছে…')}</p>}>
      <FacultyAttendanceInner />
    </Suspense>
  );
}

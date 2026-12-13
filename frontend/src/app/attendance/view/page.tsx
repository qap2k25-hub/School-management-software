'use client';

import { useEffect, useState } from 'react';
import { api, type AttendanceRecordOut, type AttendanceMonthSummary, type AttendanceStatus, type Student } from '@/lib/api';
import { useLang, useFmt } from '@/lib/i18n';
import { fmtDateBn, monthInput, monthLabelBn, toBn, todayStr } from '@/lib/utils';
import { useDivisionClasses, useSelectedDivisionKey } from '@/lib/useClasses';

// Attendance view (2026-12-09, Phase 2): day view and month summary for a
// class, plus a mark/correct mode where the admin can set Present / Absent /
// Late per student and save (same upsert rules as teacher marking).
const statusBn = (s: AttendanceStatus | null): string =>
  s === 'present' ? 'উপস্থিত' : s === 'absent' ? 'অনুপস্থিত' : s === 'late' ? 'দেরি' : '—';

const viaBn = (markedVia: string): string =>
  markedVia === 'rfid' ? 'RFID' : markedVia === 'manual' ? 'হাতে' : markedVia || '—';

const byBn = (markedByType: string): string =>
  markedByType === 'teacher' ? 'শিক্ষক' : markedByType === 'admin' ? 'অ্যাডমিন' : markedByType || '—';

export default function AttendanceViewPage() {
  const { t } = useLang();
  const fmt = useFmt();
  const divisionKey = useSelectedDivisionKey();
  const { names: classNames, labelBn } = useDivisionClasses(divisionKey);
  const [mode, setMode] = useState<'day' | 'month'>('day');
  const [className, setClassName] = useState<string>('Nine');
  const [date, setDate] = useState(todayStr());
  const [month, setMonth] = useState(monthInput());
  const [err, setErr] = useState('');
  const [msg, setMsg] = useState('');
  const [loading, setLoading] = useState(false);

  // Day view: roster merged with that day's records.
  const [roster, setRoster] = useState<Student[]>([]);
  const [records, setRecords] = useState<AttendanceRecordOut[]>([]);
  // Month view.
  const [summary, setSummary] = useState<AttendanceMonthSummary[]>([]);
  // Mark/correct mode (day view only).
  const [markMode, setMarkMode] = useState(false);
  const [marks, setMarks] = useState<Record<number, AttendanceStatus>>({});
  const [saving, setSaving] = useState(false);

  const recordByStudent = (studentId: number) => records.find((r) => r.studentId === studentId);

  const loadDay = async () => {
    setErr('');
    setLoading(true);
    const [st, rec] = await Promise.all([
      api.get<Student[]>(
        '/api/students?className=' + encodeURIComponent(className) + '&status=' + encodeURIComponent('সক্রিয়'),
      ),
      api.attendanceDay(className, date),
    ]);
    setLoading(false);
    if (!st.ok) {
      setErr(st.error);
      return;
    }
    if (!rec.ok) {
      setErr(rec.error);
      return;
    }
    setRoster(st.data);
    setRecords(rec.data.records);
    const m: Record<number, AttendanceStatus> = {};
    for (const s of st.data) {
      const r = rec.data.records.find((x) => x.studentId === s.row);
      m[s.row] = r ? r.status : 'present';
    }
    setMarks(m);
  };

  const loadMonth = async () => {
    setErr('');
    setLoading(true);
    const r = await api.attendanceMonth(className, month);
    setLoading(false);
    if (!r.ok) {
      setErr(r.error);
      return;
    }
    setSummary(r.data.summary);
  };

  useEffect(() => {
    if (mode === 'day') loadDay();
    else loadMonth();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode, className, date, month]);

  const saveMarks = async () => {
    setErr('');
    setMsg('');
    const list = roster.map((s) => ({ studentId: s.row, status: marks[s.row] ?? 'present' }));
    if (list.length === 0) {
      setErr(t('এই শ্রেণিতে কোনো সক্রিয় ছাত্র নেই।'));
      return;
    }
    setSaving(true);
    const r = await api.adminMarkAttendance({ className, date, marks: list });
    setSaving(false);
    if (!r.ok) {
      setErr(r.error);
      return;
    }
    setRecords(r.data.records);
    setMsg(t('হাজিরা সংরক্ষিত হয়েছে।'));
    setMarkMode(false);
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

  const markBtn = (studentId: number, status: AttendanceStatus, label: string) => (
    <button
      key={status}
      type="button"
      className={marks[studentId] === status ? 'btn small' : 'btn small secondary'}
      onClick={() => setMarks((prev) => ({ ...prev, [studentId]: status }))}
      style={{ margin: '0 4px 4px 0' }}
    >
      {label}
    </button>
  );

  return (
    <div>
      <h1 style={{ fontSize: 19 }}>{t('হাজিরা দেখা')}</h1>
      <p className="muted">
        {t('শ্রেণি ও তারিখ বেছে দিনের হাজিরা দেখুন, অথবা মাস বেছে মাসের সারাংশ দেখুন। দিনের হাজিরা ভুল হলে "হাজিরা ঠিক করুন" থেকে ঠিক করে সংরক্ষণ করুন।')}
      </p>
      {err && <div className="err">{err}</div>}
      {msg && <div className="msg-ok">{msg}</div>}

      <div className="panel">
        <div style={{ marginBottom: 10 }}>
          {chip(mode === 'day', () => { setMode('day'); setMarkMode(false); }, t('দিনের হাজিরা'))}
          {chip(mode === 'month', () => { setMode('month'); setMarkMode(false); }, t('মাসের সারাংশ'))}
        </div>
        <div style={{ marginBottom: 10 }}>
          <label>{t('শ্রেণি')}</label>
          <div>
            {classNames.map((c) => chip(className === c, () => setClassName(c), fmt.classLabel(c, labelBn(c))))}
          </div>
        </div>
        {mode === 'day' ? (
          <div>
            <label>{t('তারিখ')}</label>
            <input type="date" value={date} onChange={(e) => setDate(e.target.value)} style={{ maxWidth: 200 }} />
          </div>
        ) : (
          <div>
            <label>{t('মাস')}</label>
            <input type="month" value={month} onChange={(e) => setMonth(e.target.value)} style={{ maxWidth: 200 }} />
          </div>
        )}
      </div>

      {mode === 'day' ? (
        <div className="panel">
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, alignItems: 'center', marginBottom: 12 }}>
            <h2 style={{ margin: 0, marginRight: 'auto' }}>
              {fmt.classLabel(className, labelBn(className))} — {fmt.date(date)}
            </h2>
            {!markMode ? (
              <button type="button" className="btn small secondary" onClick={() => setMarkMode(true)}>
                {t('হাজিরা ঠিক করুন')}
              </button>
            ) : (
              <>
                <button type="button" className="btn small" disabled={saving} onClick={saveMarks}>
                  {saving ? t('সংরক্ষণ হচ্ছে…') : t('সংরক্ষণ করুন')}
                </button>
                <button type="button" className="btn small secondary" onClick={() => { setMarkMode(false); loadDay(); }}>
                  {t('বাতিল')}
                </button>
              </>
            )}
          </div>
          {loading ? (
            <p className="muted">{t('লোড হচ্ছে…')}</p>
          ) : roster.length === 0 ? (
            <p className="muted">{t('এই শ্রেণিতে কোনো সক্রিয় ছাত্র নেই।')}</p>
          ) : (
            <table>
              <thead>
                <tr>
                  <th>{t('ছাত্র')}</th>
                  <th>{t('রোল')}</th>
                  <th>{t('অবস্থা')}</th>
                  <th>{t('সময়')}</th>
                  <th>{t('কীভাবে')}</th>
                </tr>
              </thead>
              <tbody>
                {roster.map((s) => {
                  const r = recordByStudent(s.row);
                  return (
                    <tr key={s.row}>
                      <td>{s.name}</td>
                      <td>{s.roll}</td>
                      <td>
                        {markMode ? (
                          <span style={{ whiteSpace: 'nowrap' }}>
                            {markBtn(s.row, 'present', t('উপস্থিত'))}
                            {markBtn(s.row, 'absent', t('অনুপস্থিত'))}
                            {markBtn(s.row, 'late', t('দেরি'))}
                          </span>
                        ) : r ? (
                          <b>{t(statusBn(r.status))}</b>
                        ) : (
                          <span className="muted">{t('চিহ্নিত হয়নি')}</span>
                        )}
                      </td>
                      <td>{r?.time || '—'}</td>
                      <td>{r ? `${t(viaBn(r.markedVia))} • ${t(byBn(r.markedByType))}` : '—'}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </div>
      ) : (
        <div className="panel">
          <h2>
            {fmt.classLabel(className, labelBn(className))} — {fmt.month(month)}
          </h2>
          {loading ? (
            <p className="muted">{t('লোড হচ্ছে…')}</p>
          ) : summary.length === 0 ? (
            <p className="muted">{t('এই মাসে কোনো হাজিরার তথ্য নেই।')}</p>
          ) : (
            <table>
              <thead>
                <tr>
                  <th>{t('ছাত্র')}</th>
                  <th>{t('রোল')}</th>
                  <th>{t('উপস্থিত')}</th>
                  <th>{t('অনুপস্থিত')}</th>
                  <th>{t('দেরি')}</th>
                  <th>{t('মোট দিন')}</th>
                  <th>{t('হার')}</th>
                </tr>
              </thead>
              <tbody>
                {summary.map((s) => (
                  <tr key={s.studentId}>
                    <td>{s.name}</td>
                    <td>{s.roll}</td>
                    <td>{fmt.num(s.present)}</td>
                    <td>{fmt.num(s.absent)}</td>
                    <td>{fmt.num(s.late)}</td>
                    <td>{fmt.num(s.total)}</td>
                    <td>
                      <b>{fmt.num(s.percent)}%</b>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      )}
    </div>
  );
}

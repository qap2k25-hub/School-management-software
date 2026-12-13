'use client';

// Salary (বেতন) — Faculty & Staff menu (Rakibul, 2026-12-13).
// Teachers and staff of the selected division in one list: monthly
// salary, paid this month, due, and a pay action. Teacher payments
// keep using the existing TeacherSalary records; staff payments use
// SalaryPayment. Month picker drives paid/due.
import { Suspense, useEffect, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { api, type SalaryPaymentRecord, type SalaryRecord, type Staff, type Teacher } from '@/lib/api';
import { EmptyState } from '@/components/graphics';
import { useLang, useFmt } from '@/lib/i18n';
import { ADMIN_DIVISIONS, adminDivisionByKey } from '@/lib/divisions';
import { monthInput, todayStr } from '@/lib/utils';

interface Person {
  key: string;
  type: 'teacher' | 'staff';
  row: number;
  name: string;
  designation: string;
  monthlySalary: number;
  paid: number;
}

function SalaryPageInner() {
  const { t } = useLang();
  const fmt = useFmt();
  const division = adminDivisionByKey(useSearchParams().get('division'));
  const [month, setMonth] = useState(monthInput());
  const [teachers, setTeachers] = useState<Teacher[]>([]);
  const [staff, setStaff] = useState<Staff[]>([]);
  const [teacherPaid, setTeacherPaid] = useState<SalaryRecord[]>([]);
  const [staffPaid, setStaffPaid] = useState<SalaryPaymentRecord[]>([]);
  const [pay, setPay] = useState<Record<string, { amount?: string; date?: string; method?: string }>>({});
  const [err, setErr] = useState('');
  const [msg, setMsg] = useState('');

  const load = async (m: string) => {
    const div = division ? '?division=' + division.key : '';
    const [tc, st, tp, sp] = await Promise.all([
      api.get<Teacher[]>('/api/teachers' + div),
      api.get<Staff[]>('/api/staff' + div),
      api.get<SalaryRecord[]>('/api/teacher-salaries?month=' + m),
      api.get<SalaryPaymentRecord[]>('/api/staff-salaries?month=' + m),
    ]);
    if (tc.ok) setTeachers(tc.data);
    if (st.ok) setStaff(st.data);
    else setErr(st.error);
    if (tp.ok) setTeacherPaid(tp.data);
    if (sp.ok) setStaffPaid(sp.data);
  };
  useEffect(() => {
    load(month);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [month]);

  const inDivision = (divisions: string[] | undefined, department?: string) => {
    if (!division) return true;
    if (divisions && divisions.length) return divisions.includes(division.key);
    const legacy = ADMIN_DIVISIONS.find((d) => d.program === department);
    return (legacy ? legacy.key : 'coaching') === division.key;
  };

  const people: Person[] = [
    ...teachers
      .filter((tc) => inDivision(tc.divisions, tc.department))
      .map((tc) => ({
        key: 't' + tc.row,
        type: 'teacher' as const,
        row: tc.row,
        name: tc.name,
        designation: tc.designation || t('শিক্ষক'),
        monthlySalary: tc.monthlySalary || 0,
        paid: teacherPaid
          .filter((r) => r.teacherRow === tc.row)
          .reduce((a, r) => a + (Number(r.amount) || 0), 0),
      })),
    ...staff
      .filter((st) => inDivision(st.divisions))
      .map((st) => ({
        key: 's' + st.row,
        type: 'staff' as const,
        row: st.row,
        name: st.name,
        designation: st.designation || t('কর্মচারী'),
        monthlySalary: st.monthlySalary || 0,
        paid: staffPaid
          .filter((r) => r.staffRow === st.row)
          .reduce((a, r) => a + (Number(r.amount) || 0), 0),
      })),
  ];

  const totalSalary = people.reduce((a, p) => a + p.monthlySalary, 0);
  const totalPaid = people.reduce((a, p) => a + p.paid, 0);
  const totalDue = people.reduce((a, p) => a + Math.max(0, p.monthlySalary - p.paid), 0);

  const paySalary = async (p: Person) => {
    const s = pay[p.key] || {};
    const amount = Number(s.amount || Math.max(0, p.monthlySalary - p.paid));
    const body = {
      date: s.date || todayStr(),
      month,
      amount,
      method: s.method || 'নগদ',
      note: '',
    };
    const r =
      p.type === 'teacher'
        ? await api.post<{ row: number }>('/api/teachers/' + p.row + '/salary', body)
        : await api.post<{ row: number }>('/api/staff/' + p.row + '/salary', body);
    if (!r.ok) {
      setErr(r.error);
      return;
    }
    setMsg(t('{name}-এর বেতন সংরক্ষিত হয়েছে।', { name: p.name }));
    load(month);
  };

  return (
    <div>
      <h1 style={{ fontSize: 19 }}>
        {t('বেতন')}
        {division ? ` — ${t(division.label)}` : ''}
      </h1>
      {err && <div className="err">{err}</div>}
      {msg && <div className="okmsg">{msg}</div>}
      <div className="row">
        <div>
          <label>{t('মাস')}</label>
          <input type="month" value={month} onChange={(e) => setMonth(e.target.value)} />
        </div>
      </div>
      <div className="cards">
        <div className="card">
          <h3>{t('মোট বেতন')}</h3>
          <div className="big">{fmt.money(totalSalary)}</div>
        </div>
        <div className="card">
          <h3>{t('পরিশোধিত')}</h3>
          <div className="big">{fmt.money(totalPaid)}</div>
        </div>
        <div className="card">
          <h3>{t('বাকি')}</h3>
          <div className="big">{fmt.money(totalDue)}</div>
        </div>
      </div>
      <div className="panel">
        {people.length === 0 ? (
          <EmptyState>{t('এই বিভাগে কোনো শিক্ষক বা কর্মচারী নেই।')}</EmptyState>
        ) : (
          <table className="fit-table">
            <thead>
              <tr>
                <th>{t('নাম (বাংলা)')}</th>
                <th>{t('পদবি')}</th>
                <th>{t('মাসিক বেতন')}</th>
                <th>{t('পরিশোধিত')}</th>
                <th>{t('বাকি')}</th>
                <th>{t('বেতন দিন')}</th>
              </tr>
            </thead>
            <tbody>
              {people.map((p) => {
                const due = Math.max(0, p.monthlySalary - p.paid);
                const s = pay[p.key] || {};
                return (
                  <tr key={p.key}>
                    <td>{p.name}</td>
                    <td>{p.designation}</td>
                    <td>{fmt.money(p.monthlySalary)}</td>
                    <td>{fmt.money(p.paid)}</td>
                    <td>{due > 0 ? fmt.money(due) : t('পরিশোধিত')}</td>
                    <td>
                      <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', alignItems: 'center' }}>
                        <input
                          type="number"
                          style={{ width: 110, maxWidth: '100%' }}
                          placeholder={String(due || p.monthlySalary)}
                          value={s.amount || ''}
                          onChange={(e) => setPay({ ...pay, [p.key]: { ...s, amount: e.target.value } })}
                        />
                        <input
                          type="date"
                          style={{ width: 150, maxWidth: '100%' }}
                          value={s.date || todayStr()}
                          onChange={(e) => setPay({ ...pay, [p.key]: { ...s, date: e.target.value } })}
                        />
                        <button className="btn small" onClick={() => paySalary(p)}>
                          {t('বেতন দিন')}
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}

export default function SalaryPage() {
  const { t } = useLang();
  return (
    <Suspense fallback={<p>{t('লোড হচ্ছে…')}</p>}>
      <SalaryPageInner />
    </Suspense>
  );
}

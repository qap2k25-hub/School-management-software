'use client';

import { useEffect, useState } from 'react';
import { api, type SalaryRecord, type Teacher } from '@/lib/api';
import { money, monthInput, todayStr } from '@/lib/utils';

interface TeacherForm {
  name: string;
  mobile: string;
  monthlySalary: string;
  email: string;
  designation: string;
  department: string;
  joiningDate: string;
  gender: string;
  bloodGroup: string;
  address: string;
  photo: string;
}

const empty: TeacherForm = {
  name: '',
  mobile: '',
  monthlySalary: '',
  email: '',
  designation: '',
  department: '',
  joiningDate: todayStr(),
  gender: '',
  bloodGroup: '',
  address: '',
  photo: '',
};

export default function TeachersPage() {
  const [list, setList] = useState<Teacher[]>([]);
  const [form, setForm] = useState<TeacherForm | null>(null);
  const [editRow, setEditRow] = useState<number | null>(null);
  const [err, setErr] = useState('');
  const [msg, setMsg] = useState('');
  const [sal, setSal] = useState<Record<number, { month?: string; amount?: string; date?: string; method?: string; note?: string }>>({});
  const [hist, setHist] = useState<SalaryRecord[]>([]);
  const [hMonth, setHMonth] = useState(monthInput());

  const load = async () => {
    const r = await api.get<Teacher[]>('/api/teachers');
    if (r.ok) setList(r.data);
    else setErr(r.error);
  };
  const loadHist = async (m: string) => {
    const r = await api.get<SalaryRecord[]>('/api/teacher-salaries?month=' + m);
    if (r.ok) setHist(r.data);
  };
  useEffect(() => {
    load();
    loadHist(hMonth);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hMonth]);

  const save = async () => {
    if (!form) return;
    const body = { ...form, monthlySalary: Number(form.monthlySalary) };
    const r = editRow
      ? await api.put<{ row: number; employeeId?: string }>('/api/teachers/' + editRow, body)
      : await api.post<{ row: number; employeeId?: string }>('/api/teachers', body);
    if (!r.ok) {
      setErr(r.error);
      return;
    }
    setMsg(editRow ? 'আপডেট হয়েছে।' : 'শিক্ষক যোগ হয়েছে। Employee ID: ' + (r.data.employeeId || ''));
    setForm(null);
    setEditRow(null);
    load();
  };

  const del = async (row: number) => {
    if (!confirm('এই শিক্ষককে মুছবেন?')) return;
    const r = await api.del<{ deleted: boolean }>('/api/teachers/' + row);
    if (!r.ok) {
      setErr(r.error);
      return;
    }
    load();
  };

  const paySalary = async (t: Teacher) => {
    const s = sal[t.row] || {};
    const r = await api.post<{ row: number }>('/api/teachers/' + t.row + '/salary', {
      date: s.date || todayStr(),
      month: s.month || monthInput(),
      amount: Number(s.amount || t.monthlySalary),
      method: s.method || 'নগদ',
      note: s.note || '',
    });
    if (!r.ok) {
      setErr(r.error);
      return;
    }
    setMsg(t.name + '-এর বেতন সংরক্ষিত হয়েছে।');
    loadHist(hMonth);
  };

  return (
    <div>
      <h1 style={{ fontSize: 19 }}>শিক্ষক</h1>
      {err && <div className="err">{err}</div>}
      {msg && <div className="okmsg">{msg}</div>}
      <button
        className="btn"
        onClick={() => {
          setForm({ ...empty });
          setEditRow(null);
        }}
      >
        ＋ নতুন শিক্ষক
      </button>
      {form && (
        <div className="panel" style={{ marginTop: 14 }}>
          <h2>{editRow ? 'শিক্ষক সম্পাদনা' : 'নতুন শিক্ষক'}</h2>
          <div className="row">
            <div>
              <label>নাম *</label>
              <input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
            </div>
            <div>
              <label>পদবি</label>
              <input value={form.designation} onChange={(e) => setForm({ ...form, designation: e.target.value })} />
            </div>
            <div>
              <label>মোবাইল</label>
              <input value={form.mobile} onChange={(e) => setForm({ ...form, mobile: e.target.value })} />
            </div>
          </div>
          <div className="row">
            <div>
              <label>ইমেইল</label>
              <input value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
            </div>
            <div>
              <label>মাসিক বেতন</label>
              <input type="number" value={form.monthlySalary} onChange={(e) => setForm({ ...form, monthlySalary: e.target.value })} />
            </div>
            <div>
              <label>বিভাগ</label>
              <input value={form.department} onChange={(e) => setForm({ ...form, department: e.target.value })} />
            </div>
          </div>
          <div className="row">
            <div>
              <label>যোগদানের তারিখ</label>
              <input type="date" value={form.joiningDate} onChange={(e) => setForm({ ...form, joiningDate: e.target.value })} />
            </div>
            <div>
              <label>লিঙ্গ</label>
              <input value={form.gender} onChange={(e) => setForm({ ...form, gender: e.target.value })} />
            </div>
            <div>
              <label>রক্তের গ্রুপ</label>
              <input value={form.bloodGroup} onChange={(e) => setForm({ ...form, bloodGroup: e.target.value })} />
            </div>
          </div>
          <div>
            <label>ঠিকানা</label>
            <input value={form.address} onChange={(e) => setForm({ ...form, address: e.target.value })} />
          </div>
          <div style={{ marginTop: 12 }}>
            <button className="btn" onClick={save}>
              সংরক্ষণ
            </button>{' '}
            <button className="btn secondary" onClick={() => setForm(null)}>
              বাতিল
            </button>
          </div>
        </div>
      )}
      <div className="panel" style={{ marginTop: 14 }}>
        <table>
          <thead>
            <tr>
              <th>নাম</th>
              <th>পদবি</th>
              <th>মোবাইল</th>
              <th>ইমেইল</th>
              <th>বেতন</th>
              <th>বেতন দিন</th>
              <th></th>
            </tr>
          </thead>
          <tbody>
            {list.map((t) => {
              const s = sal[t.row] || {};
              return (
                <tr key={t.row}>
                  <td>
                    {t.name}
                    <div className="muted">{t.employeeId || ''}</div>
                  </td>
                  <td>{t.designation}</td>
                  <td>{t.mobile}</td>
                  <td>{t.email}</td>
                  <td>{money(t.monthlySalary)}</td>
                  <td>
                    <div style={{ display: 'flex', gap: 4 }}>
                      <input
                        type="month"
                        style={{ width: 130 }}
                        value={s.month || monthInput()}
                        onChange={(e) => setSal({ ...sal, [t.row]: { ...s, month: e.target.value } })}
                      />
                      <input
                        type="number"
                        style={{ width: 100 }}
                        placeholder="টাকা"
                        value={s.amount ?? t.monthlySalary}
                        onChange={(e) => setSal({ ...sal, [t.row]: { ...s, amount: e.target.value } })}
                      />
                      <button className="btn small" onClick={() => paySalary(t)}>
                        বেতন দিন
                      </button>
                    </div>
                  </td>
                  <td>
                    <button
                      className="btn small secondary"
                      onClick={() => {
                        setForm({ ...empty, ...t, monthlySalary: String(t.monthlySalary || '') });
                        setEditRow(t.row);
                      }}
                    >
                      সম্পাদনা
                    </button>{' '}
                    <button className="btn small danger" onClick={() => del(t.row)}>
                      মুছুন
                    </button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <div className="panel">
        <h2>বেতনের ইতিহাস</h2>
        <div className="row">
          <div>
            <label>মাস</label>
            <input type="month" value={hMonth} onChange={(e) => setHMonth(e.target.value)} />
          </div>
        </div>
        <table>
          <thead>
            <tr>
              <th>তারিখ</th>
              <th>শিক্ষক</th>
              <th>মাস</th>
              <th>টাকা</th>
              <th>মাধ্যম</th>
            </tr>
          </thead>
          <tbody>
            {hist.map((h) => (
              <tr key={h.row}>
                <td>{h.date}</td>
                <td>{h.teacherName}</td>
                <td>{h.month}</td>
                <td>{money(h.amount)}</td>
                <td>{h.method}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

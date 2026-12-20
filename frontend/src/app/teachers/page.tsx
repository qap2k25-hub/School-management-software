'use client';

import { Suspense, useEffect, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { api, type SalaryRecord, type Teacher } from '@/lib/api';
import { EmptyState } from '@/components/graphics';
import { useLang, useFmt } from '@/lib/i18n';
import { ADMIN_DIVISIONS, adminDivisionByKey } from '@/lib/divisions';
import { DivisionCheckboxes } from '@/components/DivisionCheckboxes';
import { useDivisionSwitches } from '@/lib/divisionSwitches';
import { money, monthInput, todayStr } from '@/lib/utils';

interface TeacherForm {
  name: string;
  nameBn: string;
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
  employeeId: string;
  biometricId: string;
  password: string;
  qualifications: string;
  divisions: string[];
}

const empty: TeacherForm = {
  name: '',
  nameBn: '',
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
  employeeId: '',
  biometricId: '',
  password: '',
  qualifications: '',
  divisions: [],
};

function fileToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('photo'));
    reader.readAsDataURL(file);
  });
}

// A teacher may belong to several divisions at once (divisions = array
// of division keys). Legacy rows from an older backend have no
// divisions field: fall back to the old department program value,
// else coaching only — same rule as the backend.
function effectiveDivisions(tc: Teacher): string[] {
  if (tc.divisions && tc.divisions.length) return tc.divisions;
  const legacy = ADMIN_DIVISIONS.find((d) => d.program === tc.department);
  return [legacy ? legacy.key : 'coaching'];
}

function TeachersPageInner() {
  const { t } = useLang();
  const fmt = useFmt();
  // Division scope: ?division=<key> shows only that division's
  // teachers (a teacher in several divisions appears in each).
  // Without the param, behaves exactly as before (all teachers).
  const division = adminDivisionByKey(useSearchParams().get('division'));
  const { switches } = useDivisionSwitches();
  const [list, setList] = useState<Teacher[]>([]);
  const [form, setForm] = useState<TeacherForm | null>(null);
  const [editRow, setEditRow] = useState<number | null>(null);
  const [loginActive, setLoginActive] = useState(false);
  const [err, setErr] = useState('');
  const [msg, setMsg] = useState('');
  const [sal, setSal] = useState<Record<number, { month?: string; amount?: string; date?: string; method?: string; note?: string }>>({});
  const [hist, setHist] = useState<SalaryRecord[]>([]);
  const [hMonth, setHMonth] = useState(monthInput());

  const load = async () => {
    const r = await api.get<Teacher[]>('/api/teachers' + (division ? '?division=' + division.key : ''));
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

  const pickPhoto = async (file: File | undefined) => {
    if (!file) return;
    if (file.size > 1024 * 1024) {
      setErr(t('ছবি ১ MB-এর বেশি হতে পারবে না।'));
      return;
    }
    try {
      const dataUrl = await fileToDataUrl(file);
      setForm((f) => (f ? { ...f, photo: dataUrl } : f));
      setErr('');
    } catch {
      setErr(t('ছবিটি পড়া যায়নি।'));
    }
  };

  const shown = division ? list.filter((tc) => effectiveDivisions(tc).includes(division.key)) : list;
  // The salary history on this page follows the same scope (by teacher name).
  const shownHist = division
    ? hist.filter((h) => shown.some((tc) => tc.name === h.teacherName))
    : hist;

  const save = async () => {
    if (!form) return;
    if (!form.divisions.length) {
      setErr(t('অন্তত একটি বিভাগ বেছে নিন।'));
      return;
    }
    const body = { ...form, monthlySalary: Number(form.monthlySalary) };
    const r = editRow
      ? await api.put<{ row: number; employeeId?: string }>('/api/teachers/' + editRow, body)
      : await api.post<{ row: number; employeeId?: string }>('/api/teachers', body);
    if (!r.ok) {
      setErr(r.error);
      return;
    }
    setMsg(editRow ? t('আপডেট হয়েছে।') : t('শিক্ষক যোগ হয়েছে। Employee ID: {id}', { id: r.data.employeeId || '' }));
    setForm(null);
    setEditRow(null);
    load();
  };

  const del = async (row: number) => {
    if (!confirm(t('এই শিক্ষককে মুছবেন?'))) return;
    const r = await api.del<{ deleted: boolean }>('/api/teachers/' + row);
    if (!r.ok) {
      setErr(r.error);
      return;
    }
    load();
  };

  const paySalary = async (tc: Teacher) => {
    const s = sal[tc.row] || {};
    const r = await api.post<{ row: number }>('/api/teachers/' + tc.row + '/salary', {
      date: s.date || todayStr(),
      month: s.month || monthInput(),
      amount: Number(s.amount || tc.monthlySalary),
      method: s.method || 'নগদ',
      note: s.note || '',
    });
    if (!r.ok) {
      setErr(r.error);
      return;
    }
    setMsg(t('{name}-এর বেতন সংরক্ষিত হয়েছে।', { name: tc.name }));
    loadHist(hMonth);
  };

  return (
    <div>
      <h1 style={{ fontSize: 19 }}>
        {t('শিক্ষক')}
        {division ? ` — ${t(division.label)}` : ''}
      </h1>
      {err && <div className="err">{err}</div>}
      {msg && <div className="okmsg">{msg}</div>}
      <button
        className="btn"
        onClick={() => {
          setForm({
            ...empty,
            // Default = first division switched ON for this institution
            // (2026-12-20; was always coaching, which hid new teachers
            // on a madrasa with coaching off).
            divisions: [division ? division.key : (ADMIN_DIVISIONS.find((d) => switches[d.key])?.key ?? 'coaching')],
          });
          setEditRow(null);
          setLoginActive(false);
        }}
      >
        {t('＋ নতুন শিক্ষক')}
      </button>
      {form && (
        <div className="panel" style={{ marginTop: 14 }}>
          <h2>{editRow ? t('শিক্ষক সম্পাদনা') : t('নতুন শিক্ষক')}</h2>
          <h3 style={{ marginTop: 14 }}>{t('লগইন অ্যাকাউন্টের তথ্য')}</h3>
          <div className="row">
            <div>
              <label>{t('নাম *')}</label>
              <input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
            </div>
            <div>
              <label>{t('বাংলা নাম (ওয়েবসাইটের শিক্ষক কার্ডে দেখাবে)')}</label>
              <input value={form.nameBn} onChange={(e) => setForm({ ...form, nameBn: e.target.value })} />
            </div>
            <div>
              <label>{t('ইমেইল')}</label>
              <input value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
            </div>
            <div>
              <label>{t('লগইন পাসওয়ার্ড (ঐচ্ছিক)')}</label>
              <input
                type="password"
                autoComplete="new-password"
                value={form.password}
                onChange={(e) => setForm({ ...form, password: e.target.value })}
              />
            </div>
          </div>
          <p className="muted">
            {editRow ? (loginActive ? t('লগইন চালু আছে') : t('লগইন তৈরি হয়নি')) + ' — ' : ''}
            {t('ইমেইল দিয়েই শিক্ষক লগইন করবেন। পাসওয়ার্ড ফাঁকা রাখলে লগইন তৈরি হবে না, আগের পাসওয়ার্ডও বদলাবে না।')}
          </p>
          <h3 style={{ marginTop: 14 }}>{t('পেশাগত ও ব্যক্তিগত তথ্য')}</h3>
          <div className="row">
            <div>
              <label>{t('Employee ID (ফাঁকা রাখলে নিজে থেকে বসবে)')}</label>
              <input
                value={form.employeeId}
                onChange={(e) => setForm({ ...form, employeeId: e.target.value })}
                placeholder="T-01"
              />
            </div>
            <div>
              <label>{t('পদবি')}</label>
              <input value={form.designation} onChange={(e) => setForm({ ...form, designation: e.target.value })} />
            </div>
            <div>
              <label>{t('বিষয়/বিভাগ')}</label>
              <input
                value={form.department}
                onChange={(e) => setForm({ ...form, department: e.target.value })}
                placeholder={t('যেমন: বিজ্ঞান, গণিত')}
              />
            </div>
          </div>
          <div className="row">
            <div>
              <label>{t('মোবাইল')}</label>
              <input value={form.mobile} onChange={(e) => setForm({ ...form, mobile: e.target.value })} />
            </div>
            <div>
              <label>{t('যোগদানের তারিখ')}</label>
              <input type="date" value={form.joiningDate} onChange={(e) => setForm({ ...form, joiningDate: e.target.value })} />
            </div>
            <div>
              <label>{t('লিঙ্গ')}</label>
              <input value={form.gender} onChange={(e) => setForm({ ...form, gender: e.target.value })} />
            </div>
          </div>
          <div className="row">
            <div>
              <label>{t('রক্তের গ্রুপ')}</label>
              <input value={form.bloodGroup} onChange={(e) => setForm({ ...form, bloodGroup: e.target.value })} />
            </div>
            <div>
              <label>{t('বায়োমেট্রিক / RFID আইডি')}</label>
              <input
                value={form.biometricId}
                onChange={(e) => setForm({ ...form, biometricId: e.target.value })}
                placeholder={t('যেমন: ১০১')}
              />
            </div>
            <div>
              <label>{t('মাসিক বেতন')}</label>
              <input type="number" value={form.monthlySalary} onChange={(e) => setForm({ ...form, monthlySalary: e.target.value })} />
            </div>
          </div>
          <div className="row">
            <div>
              <label>{t('বিভাগ')}</label>
              <DivisionCheckboxes
                value={form.divisions}
                onChange={(divisions) => setForm({ ...form, divisions })}
              />
            </div>
          </div>
          <div>
            <label>{t('বর্তমান/স্থায়ী ঠিকানা')}</label>
            <input value={form.address} onChange={(e) => setForm({ ...form, address: e.target.value })} />
          </div>
          <div>
            <label>{t('শিক্ষকের ছবি')}</label>
            <input
              type="file"
              accept="image/*"
              onChange={(e) => pickPhoto(e.target.files?.[0])}
            />
            {form.photo ? (
              <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginTop: 8 }}>
                <img
                  src={form.photo}
                  alt=""
                  style={{ width: 64, height: 64, borderRadius: '50%', objectFit: 'cover' }}
                  onError={(e) => { (e.target as HTMLImageElement).style.display = 'none'; }}
                />
                <button type="button" className="btn small secondary" onClick={() => setForm({ ...form, photo: '' })}>
                  {t('ছবি মুছুন')}
                </button>
              </div>
            ) : null}
          </div>
          <div>
            <label>{t('শিক্ষাগত যোগ্যতা')}</label>
            <textarea
              value={form.qualifications}
              onChange={(e) => setForm({ ...form, qualifications: e.target.value })}
              rows={3}
              placeholder={t('যেমন: অনার্স (অধ্যয়নরত), রাষ্ট্রবিজ্ঞান বিভাগ, সরকারি এডওয়ার্ড কলেজ, পাবনা')}
              style={{ width: '100%', boxSizing: 'border-box', fontFamily: 'inherit', fontSize: 15, padding: '10px 12px', border: '1px solid #c9d4e2', borderRadius: 10 }}
            />
          </div>
          <div style={{ marginTop: 12 }}>
            <button className="btn" onClick={save}>
              {t('সংরক্ষণ')}
            </button>{' '}
            <button className="btn secondary" onClick={() => setForm(null)}>
              {t('বাতিল')}
            </button>
          </div>
        </div>
      )}
      <div className="panel" style={{ marginTop: 14 }}>
        <table className="fit-table">
          <thead>
            <tr>
              <th>{t('নাম')}</th>
              <th>{t('পদবি')}</th>
              <th>{t('মোবাইল')}</th>
              <th>{t('ইমেইল')}</th>
              <th>{t('বেতন')}</th>
              <th>{t('বেতন দিন')}</th>
              <th></th>
            </tr>
          </thead>
          <tbody>
            {shown.map((tc) => {
              const s = sal[tc.row] || {};
              return (
                <tr key={tc.row}>
                  <td>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                      {tc.photo ? (
                        <img
                          src={tc.photo}
                          alt=""
                          style={{ width: 36, height: 36, borderRadius: '50%', objectFit: 'cover', flexShrink: 0 }}
                          onError={(e) => { (e.target as HTMLImageElement).style.display = 'none'; }}
                        />
                      ) : null}
                      <div>
                        {tc.name}
                        <div className="muted">{tc.employeeId || ''}</div>
                      </div>
                    </div>
                  </td>
                  <td>
                    {tc.designation}
                    {tc.department ? <div className="muted">{tc.department}</div> : null}
                  </td>
                  <td>{tc.mobile}</td>
                  <td>{tc.email}</td>
                  <td>{fmt.money(tc.monthlySalary)}</td>
                  <td>
                    <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap' }}>
                      <input
                        type="month"
                        style={{ width: 130, maxWidth: '100%' }}
                        value={s.month || monthInput()}
                        onChange={(e) => setSal({ ...sal, [tc.row]: { ...s, month: e.target.value } })}
                      />
                      <input
                        type="number"
                        style={{ width: 100, maxWidth: '100%' }}
                        placeholder={t('টাকা')}
                        value={s.amount ?? tc.monthlySalary}
                        onChange={(e) => setSal({ ...sal, [tc.row]: { ...s, amount: e.target.value } })}
                      />
                      <button className="btn small" onClick={() => paySalary(tc)}>
                        {t('বেতন দিন')}
                      </button>
                    </div>
                  </td>
                  <td>
                    <button
                      className="btn small secondary"
                      onClick={() => {
                        setForm({ ...empty, ...tc, password: '', monthlySalary: String(tc.monthlySalary || ''), divisions: effectiveDivisions(tc) });
                        setEditRow(tc.row);
                        setLoginActive(!!tc.hasPassword);
                      }}
                    >
                      {t('সম্পাদনা')}
                    </button>{' '}
                    <button className="btn small danger" onClick={() => del(tc.row)}>
                      {t('মুছুন')}
                    </button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
        {!shown.length && <EmptyState kind="teachers">{t('কোনো শিক্ষক পাওয়া যায়নি।')}</EmptyState>}
      </div>
      <div className="panel">
        <h2>{t('বেতনের ইতিহাস')}</h2>
        <div className="row">
          <div>
            <label>{t('মাস')}</label>
            <input type="month" value={hMonth} onChange={(e) => setHMonth(e.target.value)} />
          </div>
        </div>
        <table className="fit-table">
          <thead>
            <tr>
              <th>{t('তারিখ')}</th>
              <th>{t('শিক্ষকের নাম')}</th>
              <th>{t('মাস')}</th>
              <th>{t('টাকা')}</th>
              <th>{t('মাধ্যম')}</th>
            </tr>
          </thead>
          <tbody>
            {shownHist.map((h) => (
              <tr key={h.row}>
                <td>{fmt.date(h.date)}</td>
                <td>{h.teacherName}</td>
                <td>{fmt.month(h.month)}</td>
                <td>{fmt.money(h.amount)}</td>
                <td>{fmt.method(h.method)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export default function TeachersPage() {
  const { t } = useLang();
  const fmt = useFmt();
  return (
    <Suspense fallback={<p>{t('লোড হচ্ছে…')}</p>}>
      <TeachersPageInner />
    </Suspense>
  );
}

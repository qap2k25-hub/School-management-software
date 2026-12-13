'use client';

// Staff (কর্মচারী) list + add/edit/delete — Faculty & Staff menu
// (Rakibul, 2026-12-13). Division scope mirrors the teachers page:
// ?division=<key> shows only that division's staff; a staff member in
// several divisions appears in each.
import { Suspense, useEffect, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { api, type Staff } from '@/lib/api';
import { EmptyState } from '@/components/graphics';
import { useLang, useFmt } from '@/lib/i18n';
import { ADMIN_DIVISIONS, adminDivisionByKey } from '@/lib/divisions';
import { todayStr } from '@/lib/utils';

interface StaffForm {
  name: string;
  nameEn: string;
  designation: string;
  mobile: string;
  joiningDate: string;
  monthlySalary: string;
  divisions: string[];
  status: string;
}

const empty: StaffForm = {
  name: '',
  nameEn: '',
  designation: '',
  mobile: '',
  joiningDate: todayStr(),
  monthlySalary: '',
  divisions: [],
  status: 'সক্রিয়',
};

function StaffPageInner() {
  const { t } = useLang();
  const fmt = useFmt();
  const division = adminDivisionByKey(useSearchParams().get('division'));
  const [list, setList] = useState<Staff[]>([]);
  const [form, setForm] = useState<StaffForm | null>(null);
  const [editRow, setEditRow] = useState<number | null>(null);
  const [err, setErr] = useState('');
  const [msg, setMsg] = useState('');

  const load = async () => {
    const r = await api.get<Staff[]>('/api/staff' + (division ? '?division=' + division.key : ''));
    if (r.ok) setList(r.data);
    else setErr(r.error);
  };
  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const shown = division
    ? list.filter((st) => (st.divisions || []).includes(division.key))
    : list;

  const save = async () => {
    if (!form) return;
    if (!form.divisions.length) {
      setErr(t('অন্তত একটি বিভাগ বেছে নিন।'));
      return;
    }
    const body = { ...form, monthlySalary: Number(form.monthlySalary) || 0 };
    const r = editRow
      ? await api.put<{ row: number }>('/api/staff/' + editRow, body)
      : await api.post<{ row: number }>('/api/staff', body);
    if (!r.ok) {
      setErr(r.error);
      return;
    }
    setMsg(editRow ? t('আপডেট হয়েছে।') : t('কর্মচারী যোগ হয়েছে।'));
    setForm(null);
    setEditRow(null);
    load();
  };

  const del = async (row: number) => {
    if (!confirm(t('এই কর্মচারীকে মুছবেন?'))) return;
    const r = await api.del<{ deleted: boolean }>('/api/staff/' + row);
    if (!r.ok) {
      setErr(r.error);
      return;
    }
    load();
  };

  const startEdit = (st: Staff) => {
    setForm({
      name: st.name,
      nameEn: st.nameEn || '',
      designation: st.designation || '',
      mobile: st.mobile || '',
      joiningDate: st.joiningDate || todayStr(),
      monthlySalary: String(st.monthlySalary || ''),
      divisions: st.divisions && st.divisions.length ? st.divisions : [division ? division.key : 'madrasa'],
      status: st.status || 'সক্রিয়',
    });
    setEditRow(st.row);
  };

  return (
    <div>
      <h1 style={{ fontSize: 19 }}>
        {t('কর্মচারী')}
        {division ? ` — ${t(division.label)}` : ''}
      </h1>
      {err && <div className="err">{err}</div>}
      {msg && <div className="okmsg">{msg}</div>}
      <button
        className="btn"
        onClick={() => {
          setForm({ ...empty, divisions: [division ? division.key : 'madrasa'] });
          setEditRow(null);
        }}
      >
        {t('＋ নতুন কর্মচারী')}
      </button>
      {form && (
        <div className="panel" style={{ marginTop: 14 }}>
          <h2>{editRow ? t('কর্মচারী সম্পাদনা') : t('নতুন কর্মচারী')}</h2>
          <div className="row">
            <div>
              <label>{t('নাম (বাংলা)')} *</label>
              <input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
            </div>
            <div>
              <label>{t('নাম (ইংরেজিতে)')}</label>
              <input value={form.nameEn} onChange={(e) => setForm({ ...form, nameEn: e.target.value })} />
            </div>
            <div>
              <label>{t('পদবি')}</label>
              <input value={form.designation} onChange={(e) => setForm({ ...form, designation: e.target.value })} />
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
              <label>{t('মাসিক বেতন')}</label>
              <input type="number" value={form.monthlySalary} onChange={(e) => setForm({ ...form, monthlySalary: e.target.value })} />
            </div>
          </div>
          <div className="row">
            <div>
              <label>{t('বিভাগ')}</label>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px 14px', paddingTop: 8 }}>
                {ADMIN_DIVISIONS.map((d) => (
                  <label key={d.key} style={{ display: 'flex', alignItems: 'center', gap: 6, fontWeight: 400 }}>
                    <input
                      type="checkbox"
                      checked={form.divisions.includes(d.key)}
                      onChange={(e) =>
                        setForm({
                          ...form,
                          divisions: e.target.checked
                            ? [...form.divisions, d.key]
                            : form.divisions.filter((k) => k !== d.key),
                        })
                      }
                    />
                    {t(d.label)}
                  </label>
                ))}
              </div>
            </div>
            <div>
              <label>{t('অবস্থা')}</label>
              <select value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value })}>
                <option value="সক্রিয়">{t('সক্রিয়')}</option>
                <option value="নিষ্ক্রিয়">{t('নিষ্ক্রিয়')}</option>
              </select>
            </div>
          </div>
          <div style={{ display: 'flex', gap: 8, marginTop: 12, flexWrap: 'wrap' }}>
            <button className="btn" onClick={save}>
              {t('সংরক্ষণ করুন')}
            </button>
            <button
              className="btn secondary"
              onClick={() => {
                setForm(null);
                setEditRow(null);
              }}
            >
              {t('বাতিল')}
            </button>
          </div>
        </div>
      )}
      <div className="panel" style={{ marginTop: 14 }}>
        {shown.length === 0 ? (
          <EmptyState>{t('এখনো কোনো কর্মচারী যোগ করা হয়নি।')}</EmptyState>
        ) : (
          <table>
            <thead>
              <tr>
                <th>{t('নাম (বাংলা)')}</th>
                <th>{t('পদবি')}</th>
                <th>{t('মোবাইল')}</th>
                <th>{t('যোগদানের তারিখ')}</th>
                <th>{t('মাসিক বেতন')}</th>
                <th>{t('অবস্থা')}</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {shown.map((st) => (
                <tr key={st.row}>
                  <td>
                    {st.name}
                    {st.nameEn ? <div style={{ fontSize: 12, opacity: 0.7 }}>{st.nameEn}</div> : null}
                  </td>
                  <td>{st.designation || '—'}</td>
                  <td>{fmt.phone(st.mobile) || '—'}</td>
                  <td>{st.joiningDate ? fmt.date(st.joiningDate) : '—'}</td>
                  <td>{fmt.money(st.monthlySalary)}</td>
                  <td>{t(st.status || 'সক্রিয়')}</td>
                  <td>
                    <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                      <button className="btn small secondary" onClick={() => startEdit(st)}>
                        {t('সম্পাদনা')}
                      </button>
                      <button className="btn small secondary" onClick={() => del(st.row)}>
                        {t('মুছুন')}
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}

export default function StaffPage() {
  const { t } = useLang();
  return (
    <Suspense fallback={<p>{t('লোড হচ্ছে…')}</p>}>
      <StaffPageInner />
    </Suspense>
  );
}

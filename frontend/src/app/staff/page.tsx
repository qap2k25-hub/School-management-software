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
import { adminDivisionByKey } from '@/lib/divisions';
import { DivisionCheckboxes } from '@/components/DivisionCheckboxes';
import { todayStr } from '@/lib/utils';

interface StaffForm {
  name: string;
  nameEn: string;
  designation: string;
  mobile: string;
  joiningDate: string;
  monthlySalary: string;
  employeeId: string;
  biometricId: string;
  address: string;
  photo: string;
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
  employeeId: '',
  biometricId: '',
  address: '',
  photo: '',
  divisions: [],
  status: 'সক্রিয়',
};

function fileToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('photo'));
    reader.readAsDataURL(file);
  });
}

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
      ? await api.put<{ row: number; employeeId?: string }>('/api/staff/' + editRow, body)
      : await api.post<{ row: number; employeeId?: string }>('/api/staff', body);
    if (!r.ok) {
      setErr(r.error);
      return;
    }
    setMsg(editRow ? t('আপডেট হয়েছে।') : t('কর্মচারী যোগ হয়েছে। Employee ID: {id}', { id: (r.data as { employeeId?: string }).employeeId || '' }));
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

  const startEdit = (st: Staff) => {
    setForm({
      name: st.name,
      nameEn: st.nameEn || '',
      designation: st.designation || '',
      mobile: st.mobile || '',
      joiningDate: st.joiningDate || todayStr(),
      monthlySalary: String(st.monthlySalary || ''),
      employeeId: st.employeeId || '',
      biometricId: st.biometricId || '',
      address: st.address || '',
      photo: st.photo || '',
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
              <DivisionCheckboxes
                value={form.divisions}
                onChange={(divisions) => setForm({ ...form, divisions })}
              />
            </div>
            <div>
              <label>{t('অবস্থা')}</label>
              <select value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value })}>
                <option value="সক্রিয়">{t('সক্রিয়')}</option>
                <option value="নিষ্ক্রিয়">{t('নিষ্ক্রিয়')}</option>
              </select>
            </div>
          </div>
          <div className="row">
            <div>
              <label>{t('Employee ID (ফাঁকা রাখলে নিজে থেকে বসবে)')}</label>
              <input
                value={form.employeeId}
                onChange={(e) => setForm({ ...form, employeeId: e.target.value })}
                placeholder="QAP-S-01"
              />
            </div>
            <div>
              <label>{t('বায়োমেট্রিক / RFID আইডি')}</label>
              <input
                value={form.biometricId}
                onChange={(e) => setForm({ ...form, biometricId: e.target.value })}
                placeholder={t('যেমন: ১০১')}
              />
            </div>
          </div>
          <div>
            <label>{t('বর্তমান/স্থায়ী ঠিকানা')}</label>
            <input value={form.address} onChange={(e) => setForm({ ...form, address: e.target.value })} />
          </div>
          <div>
            <label>{t('কর্মচারীর ছবি')}</label>
            <input type="file" accept="image/*" onChange={(e) => pickPhoto(e.target.files?.[0])} />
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
          <table className="fit-table">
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
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                      {st.photo ? (
                        <img
                          src={st.photo}
                          alt=""
                          style={{ width: 36, height: 36, borderRadius: '50%', objectFit: 'cover', flexShrink: 0 }}
                          onError={(e) => { (e.target as HTMLImageElement).style.display = 'none'; }}
                        />
                      ) : null}
                      <div>
                        {st.name}
                        {st.nameEn ? <div style={{ fontSize: 12, opacity: 0.7 }}>{st.nameEn}</div> : null}
                        {st.employeeId ? <div style={{ fontSize: 12, opacity: 0.7 }}>{st.employeeId}</div> : null}
                      </div>
                    </div>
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

'use client';

import { Suspense, useEffect, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import Link from 'next/link';
import { api, type Student } from '@/lib/api';
import { useBootstrap } from '@/components/BootstrapProvider';
import { EmptyState } from '@/components/graphics';
import { useLang } from '@/lib/i18n';
import { adminDivisionByKey } from '@/lib/divisions';
import { CLASS_ORDER, classBn, toBn, todayStr } from '@/lib/utils';

interface StudentForm {
  name: string;
  className: string;
  roll: string;
  mobile: string;
  monthlyFee: number | string;
  admissionDate: string;
  status: string;
  division: string;
  program: string;
  course: string;
  institution: string;
  dob: string;
}

const empty: StudentForm = {
  name: '',
  className: 'Five',
  roll: '',
  mobile: '',
  monthlyFee: 500,
  admissionDate: todayStr(),
  status: 'সক্রিয়',
  division: 'Science',
  program: 'Adarsha Coaching',
  course: '',
  institution: 'Madrasa',
  dob: '',
};

function StudentsPageInner() {
  const { bootstrap } = useBootstrap();
  const { t } = useLang();
  // Division scope (Phase 1, 2026-12-04): ?division=<key> shows only that
  // division's students (program === the division's program value). Without
  // the param, the page behaves exactly as before (all students).
  const division = adminDivisionByKey(useSearchParams().get('division'));
  const [list, setList] = useState<Student[]>([]);
  const [q, setQ] = useState('');
  const [cls, setCls] = useState('');
  const [form, setForm] = useState<StudentForm | null>(null);
  const [editRow, setEditRow] = useState<number | null>(null);
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');

  const load = async () => {
    const r = await api.get<Student[]>(
      '/api/students?q=' + encodeURIComponent(q) + '&className=' + encodeURIComponent(cls),
    );
    if (r.ok) setList(r.data);
    else setErr(r.error);
  };
  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [q, cls]);

  const feeFor = (c: string) => (bootstrap?.feeSetup || {})[c] ?? 500;

  const shown = division ? list.filter((s) => s.program === division.program) : list;

  const save = async () => {
    if (!form) return;
    const body = { ...form, monthlyFee: Number(form.monthlyFee), roll: String(form.roll) };
    const r = editRow
      ? await api.put<{ row: number; uniqueId?: string }>('/api/students/' + editRow, body)
      : await api.post<{ row: number; uniqueId?: string }>('/api/students', body);
    if (!r.ok) {
      setErr(r.error);
      return;
    }
    setMsg(editRow ? t('আপডেট হয়েছে।') : t('ছাত্র যোগ হয়েছে। Unique ID: {id}', { id: r.data.uniqueId || '' }));
    setForm(null);
    setEditRow(null);
    load();
  };

  const del = async (row: number) => {
    if (!confirm(t('এই ছাত্রকে মুছবেন?'))) return;
    const r = await api.del<{ deleted?: boolean; madeInactive?: boolean; message?: string }>('/api/students/' + row);
    if (!r.ok) {
      setErr(r.error);
      return;
    }
    setMsg(r.data?.message || t('মোছা হয়েছে।'));
    load();
  };

  return (
    <div>
      <h1 style={{ fontSize: 19 }}>
        {t('ছাত্রছাত্রী')}
        {division ? ` — ${t(division.label)}` : ''}
      </h1>
      {err && <div className="err">{err}</div>}
      {msg && <div className="okmsg">{msg}</div>}
      <div className="row">
        <div>
          <label>{t('খুঁজুন (নাম/রোল)')}</label>
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder={t('নাম বা রোল')} />
        </div>
        <div>
          <label>{t('শ্রেণি')}</label>
          <select value={cls} onChange={(e) => setCls(e.target.value)}>
            <option value="">{t('সব শ্রেণি')}</option>
            {CLASS_ORDER.map((c) => (
              <option key={c} value={c}>
                {c} ({classBn(c)})
              </option>
            ))}
          </select>
        </div>
        <div style={{ flex: '0 0 auto' }}>
          <button
            className="btn"
            onClick={() => {
              setForm({ ...empty, monthlyFee: feeFor('Five'), program: division ? division.program : empty.program });
              setEditRow(null);
            }}
          >
            {t('＋ নতুন ছাত্র')}
          </button>
        </div>
      </div>
      {form && (
        <div className="panel">
          <h2>{editRow ? t('ছাত্র সম্পাদনা') : t('নতুন ছাত্র')}</h2>
          <div className="row">
            <div>
              <label>{t('নাম *')}</label>
              <input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
            </div>
            <div>
              <label>{t('শ্রেণি')}</label>
              <select
                value={form.className}
                onChange={(e) => setForm({ ...form, className: e.target.value, monthlyFee: feeFor(e.target.value) })}
              >
                {CLASS_ORDER.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label>{t('রোল')}</label>
              <input value={form.roll} onChange={(e) => setForm({ ...form, roll: e.target.value })} />
            </div>
          </div>
          <div className="row">
            <div>
              <label>{t('মোবাইল')}</label>
              <input value={form.mobile} onChange={(e) => setForm({ ...form, mobile: e.target.value })} />
            </div>
            <div>
              <label>{t('মাসিক ফি')}</label>
              <input type="number" value={form.monthlyFee} onChange={(e) => setForm({ ...form, monthlyFee: e.target.value })} />
            </div>
            <div>
              <label>{t('ভর্তির তারিখ')}</label>
              <input type="date" value={form.admissionDate} onChange={(e) => setForm({ ...form, admissionDate: e.target.value })} />
            </div>
          </div>
          <div className="row">
            <div>
              <label>{t('বিভাগ')}</label>
              <select value={form.division} onChange={(e) => setForm({ ...form, division: e.target.value })}>
                <option>Science</option>
                <option>Arts</option>
              </select>
            </div>
            <div>
              <label>{t('প্রতিষ্ঠানের ধরন')}</label>
              <select value={form.institution} onChange={(e) => setForm({ ...form, institution: e.target.value })}>
                <option value="Madrasa">Madrasa</option>
                <option value="School">School</option>
                <option value="College">College</option>
                <option value="অন্যান্য">{t('অন্যান্য')}</option>
              </select>
            </div>
            <div>
              <label>{t('প্রোগ্রাম')}</label>
              <select value={form.program} onChange={(e) => setForm({ ...form, program: e.target.value })}>
                <option>Adarsha Coaching</option>
                <option>Computer Training</option>
                <option>Modern Madrasa</option>
                <option>Quran Training</option>
              </select>
            </div>
          </div>
          <div className="row">
            <div>
              <label>{t('কোর্স')}</label>
              <input value={form.course} onChange={(e) => setForm({ ...form, course: e.target.value })} />
            </div>
            <div>
              <label>{t('জন্ম তারিখ')}</label>
              <input type="date" value={form.dob} onChange={(e) => setForm({ ...form, dob: e.target.value })} />
            </div>
            <div>
              <label>{t('অবস্থা')}</label>
              <select value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value })}>
                <option value="সক্রিয়">{t('সক্রিয়')}</option>
                <option value="নিষ্ক্রিয়">{t('নিষ্ক্রিয়')}</option>
              </select>
            </div>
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
      <div className="panel">
        <table>
          <thead>
            <tr>
              <th>ID</th>
              <th>{t('নাম')}</th>
              <th>{t('শ্রেণি')}</th>
              <th>{t('রোল')}</th>
              <th>{t('মোবাইল')}</th>
              <th>{t('মাসিক ফি')}</th>
              <th>{t('ভর্তি')}</th>
              <th></th>
            </tr>
          </thead>
          <tbody>
            {shown.map((s) => (
              <tr key={s.row}>
                <td>{s.uniqueId}</td>
                <td>{s.name}</td>
                <td>
                  {s.className} ({classBn(s.className)})
                </td>
                <td>{toBn(s.roll)}</td>
                <td>{s.mobile}</td>
                <td>৳{toBn(s.monthlyFee)}</td>
                <td>{s.admissionDate}</td>
                <td>
                  <Link className="btn small" href={`/students/${s.row}`}>
                    {t('বিস্তারিত')}
                  </Link>{' '}
                  <button
                    className="btn small secondary"
                    onClick={() => {
                      setForm({ ...empty, ...s, monthlyFee: s.monthlyFee });
                      setEditRow(s.row);
                    }}
                  >
                    {t('সম্পাদনা')}
                  </button>{' '}
                  <button className="btn small danger" onClick={() => del(s.row)}>
                    {t('মুছুন')}
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {!shown.length && <EmptyState kind="students">{t('কোনো ছাত্র পাওয়া যায়নি।')}</EmptyState>}
      </div>
    </div>
  );
}

export default function StudentsPage() {
  const { t } = useLang();
  return (
    <Suspense fallback={<p>{t('লোড হচ্ছে…')}</p>}>
      <StudentsPageInner />
    </Suspense>
  );
}

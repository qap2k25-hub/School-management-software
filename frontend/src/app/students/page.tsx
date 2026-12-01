'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { api, type Student } from '@/lib/api';
import { useBootstrap } from '@/components/BootstrapProvider';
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

export default function StudentsPage() {
  const { bootstrap } = useBootstrap();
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
    setMsg(editRow ? 'আপডেট হয়েছে।' : 'ছাত্র যোগ হয়েছে। Unique ID: ' + (r.data.uniqueId || ''));
    setForm(null);
    setEditRow(null);
    load();
  };

  const del = async (row: number) => {
    if (!confirm('এই ছাত্রকে মুছবেন?')) return;
    const r = await api.del<{ deleted?: boolean; madeInactive?: boolean; message?: string }>('/api/students/' + row);
    if (!r.ok) {
      setErr(r.error);
      return;
    }
    setMsg(r.data?.message || 'মোছা হয়েছে।');
    load();
  };

  return (
    <div>
      <h1 style={{ fontSize: 19 }}>ছাত্রছাত্রী</h1>
      {err && <div className="err">{err}</div>}
      {msg && <div className="okmsg">{msg}</div>}
      <div className="row">
        <div>
          <label>খুঁজুন (নাম/রোল)</label>
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="নাম বা রোল" />
        </div>
        <div>
          <label>শ্রেণি</label>
          <select value={cls} onChange={(e) => setCls(e.target.value)}>
            <option value="">সব শ্রেণি</option>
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
              setForm({ ...empty, monthlyFee: feeFor('Five') });
              setEditRow(null);
            }}
          >
            ＋ নতুন ছাত্র
          </button>
        </div>
      </div>
      {form && (
        <div className="panel">
          <h2>{editRow ? 'ছাত্র সম্পাদনা' : 'নতুন ছাত্র'}</h2>
          <div className="row">
            <div>
              <label>নাম *</label>
              <input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
            </div>
            <div>
              <label>শ্রেণি</label>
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
              <label>রোল</label>
              <input value={form.roll} onChange={(e) => setForm({ ...form, roll: e.target.value })} />
            </div>
          </div>
          <div className="row">
            <div>
              <label>মোবাইল</label>
              <input value={form.mobile} onChange={(e) => setForm({ ...form, mobile: e.target.value })} />
            </div>
            <div>
              <label>মাসিক ফি</label>
              <input type="number" value={form.monthlyFee} onChange={(e) => setForm({ ...form, monthlyFee: e.target.value })} />
            </div>
            <div>
              <label>ভর্তির তারিখ</label>
              <input type="date" value={form.admissionDate} onChange={(e) => setForm({ ...form, admissionDate: e.target.value })} />
            </div>
          </div>
          <div className="row">
            <div>
              <label>বিভাগ</label>
              <select value={form.division} onChange={(e) => setForm({ ...form, division: e.target.value })}>
                <option>Science</option>
                <option>Arts</option>
              </select>
            </div>
            <div>
              <label>প্রতিষ্ঠানের ধরন</label>
              <select value={form.institution} onChange={(e) => setForm({ ...form, institution: e.target.value })}>
                <option>Madrasa</option>
                <option>School</option>
                <option>College</option>
                <option>অন্যান্য</option>
              </select>
            </div>
            <div>
              <label>প্রোগ্রাম</label>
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
              <label>কোর্স</label>
              <input value={form.course} onChange={(e) => setForm({ ...form, course: e.target.value })} />
            </div>
            <div>
              <label>জন্ম তারিখ</label>
              <input type="date" value={form.dob} onChange={(e) => setForm({ ...form, dob: e.target.value })} />
            </div>
            <div>
              <label>অবস্থা</label>
              <select value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value })}>
                <option>সক্রিয়</option>
                <option>নিষ্ক্রিয়</option>
              </select>
            </div>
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
      <div className="panel">
        <table>
          <thead>
            <tr>
              <th>ID</th>
              <th>নাম</th>
              <th>শ্রেণি</th>
              <th>রোল</th>
              <th>মোবাইল</th>
              <th>মাসিক ফি</th>
              <th>ভর্তি</th>
              <th></th>
            </tr>
          </thead>
          <tbody>
            {list.map((s) => (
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
                    বিস্তারিত
                  </Link>{' '}
                  <button
                    className="btn small secondary"
                    onClick={() => {
                      setForm({ ...empty, ...s, monthlyFee: s.monthlyFee });
                      setEditRow(s.row);
                    }}
                  >
                    সম্পাদনা
                  </button>{' '}
                  <button className="btn small danger" onClick={() => del(s.row)}>
                    মুছুন
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {!list.length && <p className="muted">কোনো ছাত্র পাওয়া যায়নি।</p>}
      </div>
    </div>
  );
}

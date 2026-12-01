'use client';

import { useEffect, useState } from 'react';
import { api, type Subject } from '@/lib/api';
import { CLASS_ORDER, classBn, toBn } from '@/lib/utils';

interface SubjectForm {
  name: string;
  code: string;
  className: string;
  type: string;
}

const emptyForm: SubjectForm = { name: '', code: '', className: 'Five', type: 'Theory' };

export default function SubjectsPage() {
  const [list, setList] = useState<Subject[]>([]);
  const [cls, setCls] = useState('');
  const [err, setErr] = useState('');
  const [msg, setMsg] = useState('');
  const [form, setForm] = useState<SubjectForm>(emptyForm);
  const [editId, setEditId] = useState<number | null>(null);

  const load = async () => {
    const r = await api.get<Subject[]>('/api/subjects?className=' + encodeURIComponent(cls));
    if (r.ok) setList(r.data);
    else setErr(r.error);
  };
  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cls]);

  const save = async () => {
    const r = await api.post<{ id: number }>('/api/subjects', { ...(editId ? { id: editId } : {}), ...form });
    if (!r.ok) {
      setErr(r.error);
      return;
    }
    setMsg('সংরক্ষিত হয়েছে।');
    setForm(emptyForm);
    setEditId(null);
    load();
  };

  const del = async (id: number) => {
    if (!confirm('এই বিষয় মুছবেন?')) return;
    const r = await api.del<{ deleted: boolean }>('/api/subjects/' + encodeURIComponent(id));
    if (!r.ok) {
      setErr(r.error);
      return;
    }
    load();
  };

  return (
    <div>
      <h1 style={{ fontSize: 19 }}>বিষয় ও শ্রেণি</h1>
      {err && <div className="err">{err}</div>}
      {msg && <div className="okmsg">{msg}</div>}
      <div className="row">
        <div>
          <label>শ্রেণি দিয়ে ফিল্টার</label>
          <select value={cls} onChange={(e) => setCls(e.target.value)}>
            <option value="">সব শ্রেণি</option>
            {CLASS_ORDER.map((c) => (
              <option key={c} value={c}>
                {c} ({classBn(c)})
              </option>
            ))}
          </select>
        </div>
        <div>
          <label>মোট বিষয়</label>
          <div style={{ fontSize: 20, fontWeight: 800 }}>{toBn(list.length)}</div>
        </div>
      </div>
      <div className="panel">
        <h2>{editId ? 'বিষয় সম্পাদনা' : 'নতুন বিষয়'}</h2>
        <div className="row">
          <div>
            <label>বিষয়ের নাম *</label>
            <input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
          </div>
          <div>
            <label>কোড</label>
            <input value={form.code} onChange={(e) => setForm({ ...form, code: e.target.value })} />
          </div>
          <div>
            <label>শ্রেণি</label>
            <select value={form.className} onChange={(e) => setForm({ ...form, className: e.target.value })}>
              {CLASS_ORDER.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label>ধরন</label>
            <select value={form.type} onChange={(e) => setForm({ ...form, type: e.target.value })}>
              <option>Theory</option>
              <option>Practical</option>
            </select>
          </div>
        </div>
        <div style={{ marginTop: 12 }}>
          <button className="btn" onClick={save}>
            সংরক্ষণ
          </button>{' '}
          {editId && (
            <button
              className="btn secondary"
              onClick={() => {
                setEditId(null);
                setForm(emptyForm);
              }}
            >
              বাতিল
            </button>
          )}
        </div>
      </div>
      <div className="panel">
        <table>
          <thead>
            <tr>
              <th>নাম</th>
              <th>কোড</th>
              <th>শ্রেণি</th>
              <th>ধরন</th>
              <th></th>
            </tr>
          </thead>
          <tbody>
            {list.map((s) => (
              <tr key={s.id}>
                <td>{s.name}</td>
                <td>{s.code}</td>
                <td>{s.className}</td>
                <td>{s.type}</td>
                <td>
                  <button
                    className="btn small secondary"
                    onClick={() => {
                      setForm({ name: s.name, code: s.code || '', className: s.className, type: s.type || 'Theory' });
                      setEditId(s.id);
                    }}
                  >
                    সম্পাদনা
                  </button>{' '}
                  <button className="btn small danger" onClick={() => del(s.id)}>
                    মুছুন
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {!list.length && <p className="muted">কোনো বিষয় পাওয়া যায়নি।</p>}
      </div>
    </div>
  );
}

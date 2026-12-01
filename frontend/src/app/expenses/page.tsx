'use client';

import { useEffect, useState } from 'react';
import { api, type Expense } from '@/lib/api';
import { useBootstrap } from '@/components/BootstrapProvider';
import { fmtDateBn, money, monthInput, todayStr, toBn } from '@/lib/utils';

interface ExpenseForm {
  date: string;
  description: string;
  head: string;
  amount: string;
  note: string;
  vendor: string;
  method: string;
  voucherNo: string;
  refNo: string;
}

const empty: ExpenseForm = {
  date: todayStr(),
  description: '',
  head: '',
  amount: '',
  note: '',
  vendor: '',
  method: 'নগদ',
  voucherNo: '',
  refNo: '',
};

export default function ExpensesPage() {
  const { bootstrap } = useBootstrap();
  const [month, setMonth] = useState(monthInput());
  const [list, setList] = useState<Expense[]>([]);
  const [form, setForm] = useState<ExpenseForm | null>(null);
  const [editRow, setEditRow] = useState<number | null>(null);
  const [err, setErr] = useState('');
  const [msg, setMsg] = useState('');
  const [photoUrl, setPhotoUrl] = useState('');
  const [photoBusy, setPhotoBusy] = useState(false);

  const cats = (bootstrap?.expenseCategories || []).map((c) => c.name);

  const load = async () => {
    const r = await api.get<Expense[]>('/api/expenses?month=' + month);
    if (r.ok) setList(r.data);
    else setErr(r.error);
  };
  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [month]);

  const save = async () => {
    if (!form) return;
    const body: Record<string, unknown> = { ...form, amount: Number(form.amount) };
    if (photoUrl) body.photoUrl = photoUrl;
    const r = editRow
      ? await api.put<{ row: number }>('/api/expenses/' + editRow, body)
      : await api.post<{ row: number }>('/api/expenses', body);
    if (!r.ok) {
      setErr(r.error);
      return;
    }
    setMsg(editRow ? 'আপডেট হয়েছে।' : 'ব্যয় যোগ হয়েছে।');
    setForm(null);
    setEditRow(null);
    setPhotoUrl('');
    load();
  };

  const onPhoto = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files && e.target.files[0];
    if (!f) return;
    if (!['image/png', 'image/jpeg'].includes(f.type)) {
      setErr('শুধু PNG বা JPEG ছবি দেওয়া যাবে।');
      return;
    }
    setPhotoBusy(true);
    setErr('');
    const b64 = await new Promise<string>((res, rej) => {
      const rd = new FileReader();
      rd.onload = () => res(String(rd.result).split(',')[1]);
      rd.onerror = rej;
      rd.readAsDataURL(f);
    });
    const r = await api.post<{ url: string; fileName: string }>('/api/expenses/photo', {
      base64: b64,
      fileName: f.name,
      mimeType: f.type,
    });
    setPhotoBusy(false);
    if (!r.ok) {
      setErr(r.error);
      return;
    }
    setPhotoUrl(r.data.url || r.data.fileName || '');
    setMsg('ছবি আপলোড হয়েছে — পর্যালোচনা করে সংরক্ষণ করুন।');
  };

  const del = async (row: number) => {
    if (!confirm('এই ব্যয় মুছবেন?')) return;
    const r = await api.del<{ deleted: boolean }>('/api/expenses/' + row);
    if (!r.ok) {
      setErr(r.error);
      return;
    }
    load();
  };

  const grouped: Record<string, Expense[]> = {};
  list.forEach((x) => {
    (grouped[x.date] = grouped[x.date] || []).push(x);
  });
  const total = list.reduce((a, x) => a + Number(x.amount || 0), 0);

  return (
    <div>
      <h1 style={{ fontSize: 19 }}>ব্যয়ের হিসাব</h1>
      {err && <div className="err">{err}</div>}
      {msg && <div className="okmsg">{msg}</div>}
      <div className="row">
        <div>
          <label>মাস</label>
          <input type="month" value={month} onChange={(e) => setMonth(e.target.value)} />
        </div>
        <div>
          <label>মোট ব্যয়</label>
          <div style={{ fontSize: 20, fontWeight: 800 }}>{money(total)}</div>
        </div>
        <div style={{ flex: '0 0 auto' }}>
          <button
            className="btn"
            onClick={() => {
              setForm({ ...empty, head: cats[0] || '' });
              setEditRow(null);
              setPhotoUrl('');
            }}
          >
            ＋ নতুন ব্যয়
          </button>
        </div>
      </div>
      {form && (
        <div className="panel">
          <h2>{editRow ? 'ব্যয় সম্পাদনা' : 'নতুন ব্যয়'}</h2>
          <div className="row">
            <div>
              <label>তারিখ</label>
              <input type="date" value={form.date} onChange={(e) => setForm({ ...form, date: e.target.value })} />
            </div>
            <div>
              <label>বিবরণ *</label>
              <input value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />
            </div>
            <div>
              <label>খাত</label>
              <select value={form.head} onChange={(e) => setForm({ ...form, head: e.target.value })}>
                {cats.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>
          </div>
          <div className="row">
            <div>
              <label>টাকা</label>
              <input type="number" value={form.amount} onChange={(e) => setForm({ ...form, amount: e.target.value })} />
            </div>
            <div>
              <label>ভেন্ডর</label>
              <input value={form.vendor} onChange={(e) => setForm({ ...form, vendor: e.target.value })} />
            </div>
            <div>
              <label>মাধ্যম</label>
              <select value={form.method} onChange={(e) => setForm({ ...form, method: e.target.value })}>
                <option>নগদ</option>
                <option>বিকাশ</option>
                <option>Nagad</option>
                <option>ব্যাংক</option>
              </select>
            </div>
            <div>
              <label>ভাউচার নং</label>
              <input value={form.voucherNo} onChange={(e) => setForm({ ...form, voucherNo: e.target.value })} />
            </div>
          </div>
          <div>
            <label>মন্তব্য</label>
            <input value={form.note} onChange={(e) => setForm({ ...form, note: e.target.value })} />
          </div>
          <div>
            <label>রশিদের ছবি (PNG/JPEG)</label>
            <input type="file" accept="image/png,image/jpeg" onChange={onPhoto} />
            {photoBusy && <span className="muted">আপলোড হচ্ছে…</span>}
            {photoUrl && (
              <div>
                <img src={photoUrl} alt="receipt" style={{ maxWidth: 220, marginTop: 8, border: '1px solid #d7dee8' }} />
                <div className="muted">ছবি পর্যালোচনা করুন — সংরক্ষণ করলে ব্যয়ের সাথে যুক্ত হবে।</div>
              </div>
            )}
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
      {Object.keys(grouped)
        .sort()
        .reverse()
        .map((d) => (
          <div className="panel" key={d}>
            <h2>{fmtDateBn(d)}</h2>
            <table>
              <thead>
                <tr>
                  <th>বিবরণ</th>
                  <th>খাত</th>
                  <th>ভেন্ডর</th>
                  <th>টাকা</th>
                  <th>মাধ্যম</th>
                  <th>ভাউচার</th>
                  <th></th>
                </tr>
              </thead>
              <tbody>
                {grouped[d].map((x) => (
                  <tr key={x.row}>
                    <td>
                      {x.description}
                      <div className="muted">{x.note || ''}</div>
                    </td>
                    <td>{x.head}</td>
                    <td>{x.vendor || '-'}</td>
                    <td>{money(x.amount)}</td>
                    <td>{x.method}</td>
                    <td>{x.voucherNo || '-'}</td>
                    <td>
                      <button
                        className="btn small secondary"
                        onClick={() => {
                          setForm({ ...empty, ...x, amount: String(x.amount) });
                          setEditRow(x.row);
                          setPhotoUrl(x.photoUrl || x.dataUrl || '');
                        }}
                      >
                        সম্পাদনা
                      </button>{' '}
                      <button className="btn small danger" onClick={() => del(x.row)}>
                        মুছুন
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ))}
      {!list.length && <p className="muted">এই মাসে কোনো ব্যয় নেই।</p>}
      <p className="muted">মোট {toBn(list.length)}টি ব্যয় — {money(total)}</p>
    </div>
  );
}

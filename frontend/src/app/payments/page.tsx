'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { api, type PaymentRow } from '@/lib/api';
import { useBootstrap } from '@/components/BootstrapProvider';
import { money } from '@/lib/utils';

export default function PaymentsPage() {
  const { bootstrap } = useBootstrap();
  const [month, setMonth] = useState('');
  const [cls, setCls] = useState('');
  const [head, setHead] = useState('');
  const [list, setList] = useState<PaymentRow[]>([]);
  const [err, setErr] = useState('');
  const [msg, setMsg] = useState('');

  const load = async () => {
    const r = await api.get<PaymentRow[]>(
      '/api/payments?month=' + encodeURIComponent(month) + '&className=' + encodeURIComponent(cls) + '&head=' + encodeURIComponent(head),
    );
    if (r.ok) setList(r.data);
    else setErr(r.error);
  };
  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [month, cls, head]);

  const voidPay = async (no: string) => {
    if (!confirm('রশিদ ' + no + ' বাতিল করবেন?')) return;
    const r = await api.post<{ receiptNo: string; voidedRows: number }>('/api/payments/' + encodeURIComponent(no) + '/void', {});
    if (!r.ok) {
      setErr(r.error);
      return;
    }
    setMsg('রশিদ বাতিল হয়েছে।');
    load();
  };

  return (
    <div>
      <h1 style={{ fontSize: 19 }}>আদায়ের ইতিহাস</h1>
      {err && <div className="err">{err}</div>}
      {msg && <div className="okmsg">{msg}</div>}
      <div className="row">
        <div>
          <label>মাস</label>
          <input type="month" value={month} onChange={(e) => setMonth(e.target.value)} />
        </div>
        <div>
          <label>শ্রেণি</label>
          <select value={cls} onChange={(e) => setCls(e.target.value)}>
            <option value="">সব</option>
            {(bootstrap?.classes || []).map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label>খাত</label>
          <select value={head} onChange={(e) => setHead(e.target.value)}>
            <option value="">সব</option>
            {(bootstrap?.feeCategories || []).map((c) => (
              <option key={c.name} value={c.name}>
                {c.name}
              </option>
            ))}
          </select>
        </div>
      </div>
      <div className="panel">
        <table>
          <thead>
            <tr>
              <th>রশিদ</th>
              <th>তারিখ</th>
              <th>ছাত্র</th>
              <th>শ্রেণি</th>
              <th>মাস</th>
              <th>খাত</th>
              <th>টাকা</th>
              <th>মাধ্যম</th>
              <th>অবস্থা</th>
              <th></th>
            </tr>
          </thead>
          <tbody>
            {list.map((p) => (
              <tr key={p.row}>
                <td>{p.receiptNo}</td>
                <td>{p.date}</td>
                <td>{p.studentName}</td>
                <td>{p.className}</td>
                <td>{p.month}</td>
                <td>{p.head}</td>
                <td>{money(p.amount)}</td>
                <td>{p.method}</td>
                <td>{p.status || 'সক্রিয়'}</td>
                <td>
                  <Link className="btn small secondary" href={`/receipt/${p.receiptNo}`}>
                    রশিদ
                  </Link>{' '}
                  {p.status !== 'বাতিল' && (
                    <button className="btn small danger" onClick={() => voidPay(p.receiptNo)}>
                      বাতিল
                    </button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

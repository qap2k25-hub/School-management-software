'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { api, type PendingFee } from '@/lib/api';
import { monthInput, money, toBn } from '@/lib/utils';

export default function DuesPage() {
  const [month, setMonth] = useState(monthInput());
  const [list, setList] = useState<PendingFee[]>([]);
  const [err, setErr] = useState('');

  useEffect(() => {
    api.dues(month).then((r) => {
      if (r.ok) setList(r.data);
      else setErr(r.error);
    });
  }, [month]);

  return (
    <div>
      <h1 style={{ fontSize: 19 }}>বকেয়া তালিকা</h1>
      {err && <div className="err">{err}</div>}
      <div className="row">
        <div>
          <label>মাস</label>
          <input type="month" value={month} onChange={(e) => setMonth(e.target.value)} />
        </div>
      </div>
      <div className="panel">
        <table>
          <thead>
            <tr>
              <th>নাম</th>
              <th>শ্রেণি</th>
              <th>রোল</th>
              <th>মোবাইল</th>
              <th>মাসিক ফি</th>
              <th>বকেয়া</th>
              <th>পরিশোধিত পর্যন্ত</th>
              <th></th>
            </tr>
          </thead>
          <tbody>
            {list.map((p) => (
              <tr key={p.row}>
                <td>{p.name}</td>
                <td>{p.className}</td>
                <td>{toBn(p.roll)}</td>
                <td>{p.mobile}</td>
                <td>{money(p.monthlyFee)}</td>
                <td>{money(p.due)}</td>
                <td>{p.paidThrough || '-'}</td>
                <td>
                  <Link className="btn small" href={`/collect?studentRow=${p.row}`}>
                    আদায়
                  </Link>{' '}
                  <Link className="btn small secondary" href={`/students/${p.row}`}>
                    লেজার
                  </Link>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {!list.length && <p className="muted">এই মাসে কোনো বকেয়া নেই।</p>}
      </div>
    </div>
  );
}

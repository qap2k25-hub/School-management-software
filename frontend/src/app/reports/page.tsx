'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { api, type ReportData } from '@/lib/api';
import { money, monthInput, toBn } from '@/lib/utils';

export default function ReportsPage() {
  const [month, setMonth] = useState(monthInput());
  const [d, setD] = useState<ReportData | null>(null);
  const [err, setErr] = useState('');

  useEffect(() => {
    api.reports(month).then((r) => {
      if (r.ok) setD(r.data);
      else setErr(r.error);
    });
  }, [month]);

  if (!d) return <p>লোড হচ্ছে…</p>;
  const inc = d.dayBook.filter((x) => x.type === 'আয়').reduce((a, x) => a + Number(x.amount || 0), 0);
  const exp = d.dayBook.filter((x) => x.type === 'ব্যয়').reduce((a, x) => a + Math.abs(Number(x.amount || 0)), 0);

  return (
    <div>
      <h1 style={{ fontSize: 19 }}>রিপোর্ট</h1>
      {err && <div className="err">{err}</div>}
      <div className="row">
        <div>
          <label>মাস</label>
          <input type="month" value={month} onChange={(e) => setMonth(e.target.value)} />
        </div>
      </div>
      <div className="cards">
        <div className="card">
          <h3>মোট আয়</h3>
          <div className="big">{money(inc)}</div>
        </div>
        <div className="card">
          <h3>মোট ব্যয়</h3>
          <div className="big">{money(exp)}</div>
        </div>
        <div className="card">
          <h3>নিট</h3>
          <div className="big">{money(inc - exp)}</div>
        </div>
      </div>
      <div className="panel">
        <h2>দৈনিক হিসাব (Day Book)</h2>
        <table>
          <thead>
            <tr>
              <th>তারিখ</th>
              <th>ধরন</th>
              <th>বিবরণ</th>
              <th>টাকা</th>
            </tr>
          </thead>
          <tbody>
            {d.dayBook.map((x, i) => (
              <tr key={i}>
                <td>{x.date}</td>
                <td>{x.type}</td>
                <td>{x.description}</td>
                <td>{money(x.amount)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="panel">
        <h2>শ্রেণিভিত্তিক আদায় বনাম প্রত্যাশিত</h2>
        <table>
          <thead>
            <tr>
              <th>শ্রেণি</th>
              <th>ছাত্র</th>
              <th>প্রত্যাশিত</th>
              <th>আদায়</th>
              <th>বকেয়া</th>
            </tr>
          </thead>
          <tbody>
            {d.classReport.map((c) => (
              <tr key={c.className}>
                <td>{c.className}</td>
                <td>{toBn(c.students)}</td>
                <td>{money(c.expected)}</td>
                <td>{money(c.collected)}</td>
                <td>{money(c.due)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="panel">
        <h2>বকেয়া ছাত্র (Defaulters)</h2>
        <table>
          <thead>
            <tr>
              <th>নাম</th>
              <th>শ্রেণি</th>
              <th>রোল</th>
              <th>মোবাইল</th>
              <th>বকেয়া</th>
              <th>পরিশোধিত পর্যন্ত</th>
              <th></th>
            </tr>
          </thead>
          <tbody>
            {d.defaulters.map((p) => (
              <tr key={p.row}>
                <td>{p.name}</td>
                <td>{p.className}</td>
                <td>{toBn(p.roll)}</td>
                <td>{p.mobile}</td>
                <td>{money(p.due)}</td>
                <td>{p.paidThrough || '-'}</td>
                <td>
                  <Link className="btn small" href={`/collect?studentRow=${p.row}`}>
                    আদায়
                  </Link>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

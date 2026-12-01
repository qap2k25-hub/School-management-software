'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { api, type DashboardData } from '@/lib/api';
import { monthInput, money, toBn } from '@/lib/utils';

export default function DashboardPage() {
  const [month, setMonth] = useState(monthInput());
  const [d, setD] = useState<DashboardData | null>(null);
  const [err, setErr] = useState('');

  useEffect(() => {
    api.dashboard(month).then((r) => {
      if (r.ok) setD(r.data);
      else setErr(r.error);
    });
  }, [month]);

  if (!d) return <p>লোড হচ্ছে…</p>;
  const max = Math.max(1, ...(d.feeByMonth || []).map((x) => Math.max(x.collected, x.pending)));

  return (
    <div>
      {err && <div className="err">{err}</div>}
      <div className="row" style={{ marginBottom: 12 }}>
        <div>
          <label>মাস</label>
          <input type="month" value={month} onChange={(e) => setMonth(e.target.value)} />
        </div>
      </div>
      <div className="cards">
        <div className="card">
          <h3>মোট ছাত্র</h3>
          <div className="big">{toBn(d.activeStudents)}</div>
          <div className="muted">সক্রিয় / মোট {toBn(d.totalStudents)}</div>
        </div>
        <div className="card">
          <h3>মোট শিক্ষক</h3>
          <div className="big">{toBn(d.totalTeachers)}</div>
        </div>
        <div className="card">
          <h3>এই মাসের আদায়</h3>
          <div className="big">{money(d.collected)}</div>
          <div className="muted">প্রত্যাশিত {money(d.expected)}</div>
        </div>
        <div className="card">
          <h3>মোট বকেয়া</h3>
          <div className="big">{money(d.totalDueAmount)}</div>
          <div className="muted">বকেয়া ছাত্র {toBn(d.dueCount)} জন</div>
        </div>
      </div>
      <div className="panel">
        <h2>মাসিক ফি আদায় (১২ মাস)</h2>
        <div className="bar-chart">
          {(d.feeByMonth || []).map((x) => (
            <div className="bar" key={x.month} title={'আদায় ' + x.collected + ' / বকেয়া ' + x.pending}>
              <div className="fill" style={{ height: Math.max(3, (x.collected / max) * 110) + 'px' }}></div>
              <div className="lbl">{x.labelBn}</div>
              <div className="lbl">{toBn(x.collected)}</div>
            </div>
          ))}
        </div>
      </div>
      <div className="grid2">
        <div className="panel">
          <h2>শ্রেণিভিত্তিক আদায়</h2>
          <table>
            <thead>
              <tr>
                <th>শ্রেণি</th>
                <th>ছাত্র</th>
                <th>আদায়</th>
              </tr>
            </thead>
            <tbody>
              {(d.classPerformance || []).map((c) => (
                <tr key={c.className}>
                  <td>{c.className}</td>
                  <td>{toBn(c.students)}</td>
                  <td>{money(c.collected)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="panel">
          <h2>বকেয়া ফি</h2>
          <table>
            <thead>
              <tr>
                <th>নাম</th>
                <th>শ্রেণি</th>
                <th>বকেয়া</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {(d.pendingFees || []).map((p) => (
                <tr key={p.row}>
                  <td>{p.name}</td>
                  <td>{p.className}</td>
                  <td>{money(p.due)}</td>
                  <td>
                    <Link className="btn small" href={`/collect?studentRow=${p.row}`}>
                      আদায়
                    </Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {!(d.pendingFees || []).length && <p className="muted">কোনো বকেয়া নেই।</p>}
        </div>
      </div>
      <div className="panel">
        <h2>সাম্প্রতিক আদায়</h2>
        <table>
          <thead>
            <tr>
              <th>রশিদ</th>
              <th>তারিখ</th>
              <th>ছাত্র</th>
              <th>মাস</th>
              <th>টাকা</th>
              <th>মাধ্যম</th>
            </tr>
          </thead>
          <tbody>
            {(d.recentPayments || []).map((p) => (
              <tr key={p.receiptNo}>
                <td>
                  <Link className="btn small secondary" href={`/receipt/${p.receiptNo}`}>
                    {p.receiptNo}
                  </Link>
                </td>
                <td>{p.date}</td>
                <td>
                  {p.studentName} ({p.className})
                </td>
                <td>{p.month}</td>
                <td>{money(p.amount)}</td>
                <td>{p.method}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { api, type DashboardData } from '@/lib/api';
import { useLang } from '@/lib/i18n';
import { monthInput, money, toBn } from '@/lib/utils';

export default function DashboardPage() {
  const { t } = useLang();
  const [month, setMonth] = useState(monthInput());
  const [d, setD] = useState<DashboardData | null>(null);
  const [err, setErr] = useState('');

  useEffect(() => {
    api.dashboard(month).then((r) => {
      if (r.ok) setD(r.data);
      else setErr(r.error);
    });
  }, [month]);

  if (!d) return <p>{t('লোড হচ্ছে…')}</p>;
  const max = Math.max(1, ...(d.feeByMonth || []).map((x) => Math.max(x.collected, x.pending)));

  return (
    <div>
      {err && <div className="err">{err}</div>}
      <div className="row" style={{ marginBottom: 12 }}>
        <div>
          <label>{t('মাস')}</label>
          <input type="month" value={month} onChange={(e) => setMonth(e.target.value)} />
        </div>
      </div>
      <div className="cards">
        <div className="card">
          <h3>{t('মোট ছাত্র')}</h3>
          <div className="big">{toBn(d.activeStudents)}</div>
          <div className="muted">{t('সক্রিয় / মোট {n}', { n: toBn(d.totalStudents) })}</div>
        </div>
        <div className="card">
          <h3>{t('মোট শিক্ষক')}</h3>
          <div className="big">{toBn(d.totalTeachers)}</div>
        </div>
        <div className="card">
          <h3>{t('এই মাসের আদায়')}</h3>
          <div className="big">{money(d.collected)}</div>
          <div className="muted">{t('প্রত্যাশিত {n}', { n: money(d.expected) })}</div>
        </div>
        <div className="card">
          <h3>{t('মোট বকেয়া')}</h3>
          <div className="big">{money(d.totalDueAmount)}</div>
          <div className="muted">{t('বকেয়া ছাত্র {n} জন', { n: toBn(d.dueCount) })}</div>
        </div>
      </div>
      <div className="panel">
        <h2>{t('মাসিক ফি আদায় (১২ মাস)')}</h2>
        <div className="bar-chart">
          {(d.feeByMonth || []).map((x) => (
            <div className="bar" key={x.month} title={t('আদায় {c} / বকেয়া {p}', { c: x.collected, p: x.pending })}>
              <div className="fill" style={{ height: Math.max(3, (x.collected / max) * 110) + 'px' }}></div>
              <div className="lbl">{x.labelBn}</div>
              <div className="lbl">{toBn(x.collected)}</div>
            </div>
          ))}
        </div>
      </div>
      <div className="grid2">
        <div className="panel">
          <h2>{t('শ্রেণিভিত্তিক আদায়')}</h2>
          <table>
            <thead>
              <tr>
                <th>{t('শ্রেণি')}</th>
                <th>{t('ছাত্র')}</th>
                <th>{t('আদায়')}</th>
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
          <h2>{t('বকেয়া ফি')}</h2>
          <table>
            <thead>
              <tr>
                <th>{t('নাম')}</th>
                <th>{t('শ্রেণি')}</th>
                <th>{t('বকেয়া')}</th>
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
                      {t('আদায়')}
                    </Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {!(d.pendingFees || []).length && <p className="muted">{t('কোনো বকেয়া নেই।')}</p>}
        </div>
      </div>
      <div className="panel">
        <h2>{t('সাম্প্রতিক আদায়')}</h2>
        <table>
          <thead>
            <tr>
              <th>{t('রশিদ')}</th>
              <th>{t('তারিখ')}</th>
              <th>{t('ছাত্র')}</th>
              <th>{t('মাস')}</th>
              <th>{t('টাকা')}</th>
              <th>{t('মাধ্যম')}</th>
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

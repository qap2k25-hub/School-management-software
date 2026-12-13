'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { api, type ReportData } from '@/lib/api';
import { useLang, useFmt } from '@/lib/i18n';
import { money, monthInput, toBn } from '@/lib/utils';

export default function ReportsPage() {
  const { t } = useLang();
  const fmt = useFmt();
  const [month, setMonth] = useState(monthInput());
  const [d, setD] = useState<ReportData | null>(null);
  const [err, setErr] = useState('');

  useEffect(() => {
    api.reports(month).then((r) => {
      if (r.ok) setD(r.data);
      else setErr(r.error);
    });
  }, [month]);

  if (!d) return err ? <div className="err">{err}</div> : <p>{t('লোড হচ্ছে…')}</p>;
  const inc = d.dayBook.filter((x) => x.type === 'আয়').reduce((a, x) => a + Number(x.amount || 0), 0);
  const exp = d.dayBook.filter((x) => x.type === 'ব্যয়').reduce((a, x) => a + Math.abs(Number(x.amount || 0)), 0);

  return (
    <div>
      <h1 style={{ fontSize: 19 }}>{t('রিপোর্ট')}</h1>
      {err && <div className="err">{err}</div>}
      <div className="row">
        <div>
          <label>{t('মাস')}</label>
          <input type="month" value={month} onChange={(e) => setMonth(e.target.value)} />
        </div>
      </div>
      <div className="cards">
        <div className="card">
          <h3>{t('মোট আয়')}</h3>
          <div className="big">{fmt.money(inc)}</div>
        </div>
        <div className="card">
          <h3>{t('মোট ব্যয়')}</h3>
          <div className="big">{fmt.money(exp)}</div>
        </div>
        <div className="card">
          <h3>{t('নিট')}</h3>
          <div className="big">{fmt.money(inc - exp)}</div>
        </div>
      </div>
      <div className="panel">
        <h2>{t('দৈনিক হিসাব (Day Book)')}</h2>
        <table>
          <thead>
            <tr>
              <th>{t('তারিখ')}</th>
              <th>{t('ধরন')}</th>
              <th>{t('বিবরণ')}</th>
              <th>{t('টাকা')}</th>
            </tr>
          </thead>
          <tbody>
            {d.dayBook.map((x, i) => (
              <tr key={i}>
                <td>{fmt.date(x.date)}</td>
                <td>{t(x.type)}</td>
                <td>{x.description}</td>
                <td>{fmt.money(x.amount)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="panel">
        <h2>{t('শ্রেণিভিত্তিক আদায় বনাম প্রত্যাশিত')}</h2>
        <table>
          <thead>
            <tr>
              <th>{t('শ্রেণি')}</th>
              <th>{t('ছাত্র')}</th>
              <th>{t('প্রত্যাশিত')}</th>
              <th>{t('আদায়')}</th>
              <th>{t('বকেয়া')}</th>
            </tr>
          </thead>
          <tbody>
            {d.classReport.map((c) => (
              <tr key={c.className}>
                <td>{fmt.className(c.className)}</td>
                <td>{fmt.num(c.students)}</td>
                <td>{fmt.money(c.expected)}</td>
                <td>{fmt.money(c.collected)}</td>
                <td>{fmt.money(c.due)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="panel">
        <h2>{t('বকেয়া ছাত্র (Defaulters)')}</h2>
        <table>
          <thead>
            <tr>
              <th>{t('নাম')}</th>
              <th>{t('শ্রেণি')}</th>
              <th>{t('রোল')}</th>
              <th>{t('মোবাইল')}</th>
              <th>{t('বকেয়া')}</th>
              <th>{t('পরিশোধিত পর্যন্ত')}</th>
              <th></th>
            </tr>
          </thead>
          <tbody>
            {d.defaulters.map((p) => (
              <tr key={p.row}>
                <td>{p.name}</td>
                <td>{fmt.className(p.className)}</td>
                <td>{fmt.num(p.roll)}</td>
                <td>{p.mobile}</td>
                <td>{fmt.money(p.due)}</td>
                <td>{p.paidThrough || '-'}</td>
                <td>
                  <Link className="btn small" href={`/collect?studentRow=${p.row}`}>
                    {t('আদায়')}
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

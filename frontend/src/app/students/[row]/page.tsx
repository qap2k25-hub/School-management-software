'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { api, type ReceiptData, type StudentDetailData } from '@/lib/api';
import { useBootstrap } from '@/components/BootstrapProvider';
import Ledger from '@/components/Ledger';
import CollectForm from '@/components/CollectForm';
import Receipt from '@/components/Receipt';
import { classBn, money, toBn } from '@/lib/utils';

export default function StudentDetailPage({ params }: { params: { row: string } }) {
  const row = params.row;
  const { bootstrap } = useBootstrap();
  const [d, setD] = useState<StudentDetailData | null>(null);
  const [err, setErr] = useState('');
  const [collectMonth, setCollectMonth] = useState<string | null>(null);
  const [receipt, setReceipt] = useState<ReceiptData | null>(null);

  const load = async () => {
    const r = await api.get<StudentDetailData>('/api/students/' + row);
    if (r.ok) setD(r.data);
    else setErr(r.error);
  };
  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [row]);

  if (err) return <div className="err">{err}</div>;
  if (!d) return <p>লোড হচ্ছে…</p>;
  const s = d.student;

  return (
    <div>
      <Link className="btn secondary small" href="/students">
        ← ছাত্র তালিকা
      </Link>
      <h1 style={{ fontSize: 19 }}>
        {s.name} — {s.className} ({classBn(s.className)}), রোল {toBn(s.roll)}
      </h1>
      <div className="panel">
        <div className="rc-grid">
          <div>
            <b>Unique ID:</b> {s.uniqueId}
          </div>
          <div>
            <b>মোবাইল:</b> {s.mobile}
          </div>
          <div>
            <b>ভর্তি:</b> {s.admissionDate}
          </div>
          <div>
            <b>মাসিক ফি:</b> {money(s.monthlyFee)}
          </div>
          <div>
            <b>বিভাগ:</b> {s.division}
          </div>
          <div>
            <b>প্রতিষ্ঠান:</b> {s.institution}
          </div>
          <div>
            <b>প্রোগ্রাম:</b> {s.program}
          </div>
          <div>
            <b>মোট পরিশোধ:</b> {money(d.totalPaid)} • <b>মোট বকেয়া:</b> {money(d.totalDue)}
          </div>
        </div>
      </div>
      <div className="panel">
        <h2>১২ মাসের লেজার</h2>
        <Ledger
          ledger={d.ledger}
          onCollect={(m) => {
            setCollectMonth(m);
            setReceipt(null);
          }}
        />
      </div>
      {collectMonth && (
        <CollectForm
          student={s}
          ledger={d.ledger}
          presetMonth={collectMonth}
          feeCategories={(bootstrap?.feeCategories || []).map((c) => c.name)}
          onDone={(data) => {
            setReceipt(data.receipt);
            setCollectMonth(null);
            load();
          }}
        />
      )}
      {receipt && (
        <div className="panel">
          <h2>রশিদ — {receipt.receiptNo}</h2>
          <Receipt receipt={receipt} />
          <div style={{ marginTop: 10 }}>
            <button className="btn" onClick={() => window.print()}>
              প্রিন্ট
            </button>{' '}
            <Link className="btn secondary" href={`/receipt/${receipt.receiptNo}`}>
              রশিদ পাতা
            </Link>
          </div>
        </div>
      )}
      <div className="panel">
        <h2>আদায়ের ইতিহাস</h2>
        <table>
          <thead>
            <tr>
              <th>রশিদ</th>
              <th>তারিখ</th>
              <th>মাস</th>
              <th>খাত</th>
              <th>টাকা</th>
            </tr>
          </thead>
          <tbody>
            {(d.payments || []).map((p) => (
              <tr key={p.receiptNo + '-' + p.month}>
                <td>{p.receiptNo}</td>
                <td>{p.date}</td>
                <td>{p.month}</td>
                <td>{p.head}</td>
                <td>{money(p.amount)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

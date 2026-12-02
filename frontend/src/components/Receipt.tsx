'use client';

import type { ReceiptData } from '@/lib/api';
import { useLang } from '@/lib/i18n';

function Copy({ r, label }: { r: ReceiptData; label: string }) {
  return (
    <div className="receipt-copy">
      <div style={{ textAlign: 'center', fontWeight: 800 }}>
        {label} &nbsp;•&nbsp; ফি রশিদ
      </div>
      <div className="rc-head">
        <div className="l">
          <b>{r.instituteNameBn}</b>
          <br />
          {r.instituteDeptBn}
          <br />
          {r.addressBn}
          <br />
          ফোনঃ {r.phone}
          <br />
          {r.sessionBn}
        </div>
        <img src="/qap-logo.webp" alt="QAP logo" />
        <div className="r">
          <b>{r.instituteNameEn}</b>
          <br />
          {r.addressEn}
          <br />
          {r.email}
          <br />
          {r.sessionEn}
        </div>
      </div>
      <div className="rc-grid">
        <div>
          <b>Receipt No:</b> {r.receiptNo}
        </div>
        <div>
          <b>Date:</b> {r.date}
        </div>
        <div>
          <b>Student:</b> {r.studentNameEn}
        </div>
        <div>
          <b>Student (Bn):</b> {r.studentNameBn}
        </div>
        <div>
          <b>Student Unique ID:</b> {r.uniqueId}
        </div>
        <div>
          <b>Roll:</b> {r.roll}
        </div>
        <div>
          <b>Class:</b> {r.className}
        </div>
        <div>
          <b>Division:</b> {r.division || '-'} &nbsp; <b>Institution:</b> {r.institution || '-'}
        </div>
        <div>
          <b>Program:</b> {r.program || '-'}
        </div>
        <div>
          <b>Guardian Mobile:</b> {r.guardianMobile || '-'}
        </div>
        <div>
          <b>Paid Through:</b> {r.paidThroughMonth || '-'}
        </div>
        <div>
          <b>Paid Through (Bn):</b> {r.paidThroughMonthBn || '-'}
        </div>
      </div>
      <table className="rc-table">
        <thead>
          <tr>
            <th>Month</th>
            <th>Description</th>
            <th style={{ textAlign: 'right' }}>Amount (৳)</th>
          </tr>
        </thead>
        <tbody>
          {(r.lines || []).map((l, i) => (
            <tr key={i}>
              <td>{l.monthEn || l.month}</td>
              <td>{l.description || l.head}</td>
              <td style={{ textAlign: 'right' }}>{Number(l.amount || 0).toLocaleString('en-US')}</td>
            </tr>
          ))}
          <tr className="total">
            <td colSpan={2}>Total</td>
            <td style={{ textAlign: 'right' }}>{Number(r.total || 0).toLocaleString('en-US')}</td>
          </tr>
        </tbody>
      </table>
      <p style={{ fontSize: 12.5, margin: '8px 0' }}>
        Amount in words: <b>{r.totalInWords}</b>
      </p>
      <div className="rc-foot">
        <div>
          <b>Payment Medium:</b> {r.method} ({r.methodBn || ''})
          <br />
          <span style={{ fontSize: 11 }}>Note: {r.note || '-'}</span>
          <br />
          <br />
          <span className="sig" style={{ display: 'inline-block' }}>
            Collector&apos;s Signature
          </span>
        </div>
        <div style={{ textAlign: 'right' }}>
          <b>Total Due After:</b> ৳{Number(r.totalDueAfter || 0).toLocaleString('en-US')}
          <br />
          <b>Total Received:</b> ৳{Number(r.total || 0).toLocaleString('en-US')}
        </div>
      </div>
    </div>
  );
}

export default function Receipt({ receipt }: { receipt: ReceiptData | null }) {
  const { t } = useLang();
  if (!receipt) return <p className="muted">{t('রশিদ পাওয়া যায়নি।')}</p>;
  return (
    <div className="receipt-area print-area">
      <div className="receipt-copies">
        <Copy r={receipt} label="Office Copy" />
        <Copy r={receipt} label="Student Copy" />
      </div>
    </div>
  );
}

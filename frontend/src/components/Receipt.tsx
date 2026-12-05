'use client';

import type { ReceiptData } from '@/lib/api';
import { useLang } from '@/lib/i18n';

function Copy({ r, label }: { r: ReceiptData; label: string }) {
  return (
    <div className="receipt-copy">
      <div className="rc-title">
        <div>{label}</div>
        <div>Fee Receipt</div>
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
      <table className="rc-details">
        <tbody>
          <tr>
            <td className="lbl">Receipt No</td>
            <td>{r.receiptNo}</td>
            <td className="lbl">Date</td>
            <td>{r.date}</td>
          </tr>
          <tr>
            <td className="lbl">Student Name</td>
            <td colSpan={3}>{r.studentNameEn}</td>
          </tr>
          <tr>
            <td className="lbl">Student Name (Bn)</td>
            <td colSpan={3}>{r.studentNameBn}</td>
          </tr>
          <tr>
            <td className="lbl">Student Unique ID Number</td>
            <td colSpan={3}>{r.uniqueId}</td>
          </tr>
          <tr>
            <td className="lbl">Roll</td>
            <td>{r.roll}</td>
            <td className="lbl">Class</td>
            <td>{r.className}</td>
          </tr>
          <tr>
            <td className="lbl">Division</td>
            <td>{r.division || '-'}</td>
            <td className="lbl">Institution</td>
            <td>{r.institution || '-'}</td>
          </tr>
          <tr>
            <td className="lbl">Program</td>
            <td colSpan={3}>{r.program || '-'}</td>
          </tr>
          <tr>
            <td className="lbl">Guardian Mobile</td>
            <td colSpan={3}>{r.guardianMobile || '-'}</td>
          </tr>
          <tr>
            <td className="lbl">Paid Through</td>
            <td>{r.paidThroughMonth || '-'}</td>
            <td className="lbl">Paid Through (Bn)</td>
            <td>{r.paidThroughMonthBn || '-'}</td>
          </tr>
        </tbody>
      </table>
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
          <table className="rc-pay">
            <thead>
              <tr>
                <th>Payment Method</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td>
                  {r.method} ({r.methodBn || ''})
                </td>
              </tr>
            </tbody>
          </table>
          <div style={{ fontSize: 11, marginTop: 6 }}>Note: {r.note || '-'}</div>
          <div style={{ marginTop: 14 }}>
            <span className="sig" style={{ display: 'inline-block' }}>
              Collector&apos;s Signature
            </span>
          </div>
        </div>
        <table className="rc-totals">
          <tbody>
            <tr>
              <td className="lbl">Total Due</td>
              <td className="val">৳{Number(r.totalDueAfter || 0).toLocaleString('en-US')}</td>
            </tr>
            <tr>
              <td className="lbl">Received</td>
              <td className="val">৳{Number(r.total || 0).toLocaleString('en-US')}</td>
            </tr>
          </tbody>
        </table>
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
        <div className="receipt-cut" aria-hidden="true">
          <span>✂</span>
        </div>
        <Copy r={receipt} label="Student Copy" />
      </div>
    </div>
  );
}

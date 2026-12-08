'use client';

import type { ReceiptData } from '@/lib/api';
import { useLang } from '@/lib/i18n';

function Copy({ r, label }: { r: ReceiptData; label: string }) {
  return (
    <div className="receipt-copy">
      <div className="rc-head">
        <div className="l">
          <b>{r.instituteNameBn}</b>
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
      <div className="rc-title">
        <div>{label}</div>
        <div>Fee Receipt</div>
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
            <td colSpan={3}>
              <b>{r.studentNameEn}</b>
            </td>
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
            <td colSpan={3}>{r.paidThroughMonth || '-'}</td>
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
        </tbody>
      </table>
      <div className="rc-total">
        <span>Total</span>
        <span>{Number(r.total || 0).toLocaleString('en-US')}</span>
      </div>
      <p style={{ fontSize: 12, margin: '5px 0' }}>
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
          <div style={{ fontSize: 11, marginTop: 4 }}>Note: {r.note || '-'}</div>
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
      {/* Flexible blank space: grows to fill the page when there are few fee
          lines, shrinks to zero when there are many — only the signature
          stays anchored at the bottom of the copy; the Total, amount in
          words and payment/totals sit directly after the fee lines. */}
      <div className="rc-spacer" aria-hidden="true" />
      <div className="rc-sig">
        <span className="sig" style={{ display: 'inline-block' }}>
          Collector&apos;s Signature
        </span>
      </div>
    </div>
  );
}

export default function Receipt({ receipt }: { receipt: ReceiptData | null }) {
  const { t } = useLang();
  if (!receipt) return <p className="muted">{t('রশিদ পাওয়া যায়নি।')}</p>;
  // Students see ONLY the Student Copy — the Office Copy must not render at
  // all, so neither the view nor the print/PDF contains it. Admins (and any
  // receipt without a viewer flag, e.g. from admin payment approval) keep
  // both copies exactly as before.
  if (receipt.viewer === 'student') {
    return (
      <div className="receipt-area print-area">
        <div className="receipt-copies receipt-single">
          <Copy r={receipt} label="Student Copy" />
        </div>
      </div>
    );
  }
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

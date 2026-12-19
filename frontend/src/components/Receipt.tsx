'use client';

import { Fragment } from 'react';
import InstitutionLogo from '@/components/InstitutionLogo';
import type { ReceiptData, ReceiptLine } from '@/lib/api';
import { useLang } from '@/lib/i18n';
import { toBn } from '@/lib/utils';

function Copy({ r, label }: { r: ReceiptData; label: string }) {
  // Combined receipt (2026-12-08, approved mockup): when one receipt
  // covers several months, group the fee lines by month with a Subtotal
  // row per month, and show the grey band "N মাসের ফি একসাথে
  // পরিশোধিত – …" under the title. A single-month receipt renders
  // exactly as before (flat lines + Total).
  const monthGroups = (() => {
    const order: string[] = [];
    const map = new Map<string, { month: string; monthEn: string; lines: ReceiptLine[]; subtotal: number }>();
    (r.lines || []).forEach((l) => {
      let g = map.get(l.month);
      if (!g) {
        g = { month: l.month, monthEn: l.monthEn || l.month, lines: [], subtotal: 0 };
        map.set(l.month, g);
        order.push(l.month);
      }
      g.lines.push(l);
      g.subtotal += Number(l.amount || 0);
    });
    return order.map((m) => map.get(m)!);
  })();
  const isMulti = monthGroups.length > 1;
  // Admission one-time fee (2026-12-13, mockup 03): snapshot heads +
  // মোট/পরিশোধিত/বকেয়া under the fee table when the receipt carries
  // an admission line and the backend sent the snapshot. Defensive
  // about the exact field shape; no snapshot → the single admission
  // line in the table above is the fallback.
  const isAdmissionLine = (l: ReceiptLine) =>
    l.head === 'ভর্তির এককালীন ফি' || l.description === 'ভর্তির এককালীন ফি';
  const hasAdmissionLine = (r.lines || []).some(isAdmissionLine);
  const admHeads = r.admission?.heads?.length ? r.admission.heads : r.admissionHeads || [];
  const admTotal =
    r.admission?.total ?? r.admissionTotal ?? admHeads.reduce((a, h) => a + (Number(h.amount) || 0), 0);
  const admPaid = r.admission?.paid ?? r.admissionPaid;
  const admDue =
    r.admission?.due ?? r.admissionDue ?? (admPaid !== undefined ? Math.max(0, admTotal - admPaid) : undefined);
  const showAdmission = hasAdmissionLine && admHeads.length > 0;
  const bandText = (() => {
    // The band counts monthly-fee months only — an admission line in
    // another month must not turn it into "২ মাসের ফি".
    const monthlyGroups = monthGroups.filter((g) => g.lines.some((l) => !isAdmissionLine(l)));
    if (monthlyGroups.length <= 1) return '';
    const labels = monthlyGroups.map((g) => {
      const l = g.lines[0];
      return l.monthBn || l.monthEn || l.month;
    });
    const parts = labels.map((lb) => {
      const sp = lb.split(' ');
      return { name: sp.slice(0, -1).join(' ') || lb, year: sp[sp.length - 1] };
    });
    const sameYear = parts.every((p) => p.year === parts[0].year);
    const names = parts.map((p) => p.name);
    const joined = names.length > 1 ? names.slice(0, -1).join(', ') + ' ও ' + names[names.length - 1] : names[0];
    const monthsText = sameYear ? joined + ' ' + parts[0].year : labels.slice(0, -1).join(', ') + ' ও ' + labels[labels.length - 1];
    return `${toBn(labels.length)} মাসের ফি একসাথে পরিশোধিত – ${monthsText}`;
  })();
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
        <InstitutionLogo />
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
      {bandText && <div className="rc-band">{bandText}</div>}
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
          {isMulti
            ? monthGroups.map((g) => (
                <Fragment key={g.month}>
                  {g.lines.map((l, i) => (
                    <tr key={g.month + '-' + i}>
                      <td>{i === 0 ? l.monthEn || l.month : ''}</td>
                      <td>{l.description || l.head}</td>
                      <td style={{ textAlign: 'right' }}>{Number(l.amount || 0).toLocaleString('en-US')}</td>
                    </tr>
                  ))}
                  <tr className="rc-subtotal">
                    <td>{g.monthEn}</td>
                    <td>Subtotal</td>
                    <td style={{ textAlign: 'right' }}>{g.subtotal.toLocaleString('en-US')}</td>
                  </tr>
                </Fragment>
              ))
            : (r.lines || []).map((l, i) => (
                <tr key={i}>
                  <td>{l.monthEn || l.month}</td>
                  <td>{l.description || l.head}</td>
                  <td style={{ textAlign: 'right' }}>{Number(l.amount || 0).toLocaleString('en-US')}</td>
                </tr>
              ))}
        </tbody>
      </table>
      {showAdmission && (
        <table className="rc-table" style={{ marginTop: 8 }}>
          <thead>
            <tr>
              <th colSpan={2}>ভর্তির এককালীন ফি (Admission Fee — One-time)</th>
              <th style={{ textAlign: 'right' }}>Amount (৳)</th>
            </tr>
          </thead>
          <tbody>
            {admHeads.map((h, i) => (
              <tr key={i}>
                <td colSpan={2}>
                  {h.nameBn || h.nameEn}
                  {h.nameBn && h.nameEn && h.nameEn !== h.nameBn ? ` (${h.nameEn})` : ''}
                </td>
                <td style={{ textAlign: 'right' }}>{Number(h.amount || 0).toLocaleString('en-US')}</td>
              </tr>
            ))}
            <tr>
              <td colSpan={2}>
                <b>মোট (Total)</b>
              </td>
              <td style={{ textAlign: 'right' }}>
                <b>{Number(admTotal || 0).toLocaleString('en-US')}</b>
              </td>
            </tr>
            {admPaid !== undefined && (
              <tr>
                <td colSpan={2} style={{ color: '#149353', fontWeight: 700 }}>
                  পরিশোধিত (Paid)
                </td>
                <td style={{ textAlign: 'right', color: '#149353', fontWeight: 700 }}>
                  {Number(admPaid || 0).toLocaleString('en-US')}
                </td>
              </tr>
            )}
            {admDue !== undefined && (
              <tr>
                <td colSpan={2} style={{ color: '#d32f2f', fontWeight: 700 }}>
                  বকেয়া (Due)
                </td>
                <td style={{ textAlign: 'right', color: '#d32f2f', fontWeight: 700 }}>
                  {Number(admDue || 0).toLocaleString('en-US')}
                </td>
              </tr>
            )}
          </tbody>
        </table>
      )}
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

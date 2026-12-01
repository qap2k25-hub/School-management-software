'use client';

import type { LedgerData } from '@/lib/api';
import { STATUS_BN, toBn } from '@/lib/utils';

export default function Ledger({ ledger, onCollect }: { ledger: LedgerData | null; onCollect?: (month: string) => void }) {
  if (!ledger) return null;
  return (
    <div>
      <p>
        ভর্তির মাস: <b>{ledger.admissionMonth}</b> &nbsp;•&nbsp; মাসিক ফি: <b>৳{toBn(ledger.monthlyFee || 0)}</b> &nbsp;•&nbsp;
        পরিশোধিত পর্যন্ত: <b>{ledger.paidThrough || '-'}</b> &nbsp;•&nbsp; মোট বকেয়া: <b>৳{toBn(ledger.totalDue || 0)}</b>
      </p>
      <div className="ledger">
        {(ledger.months || []).map((m) => (
          <div key={m.month} className={'m ' + m.status}>
            <b>{m.labelBn}</b>
            <br />
            <span className={'tag ' + m.status}>{STATUS_BN[m.status] || m.status}</span>
            <div className="muted">
              পরিশোধ: ৳{toBn(m.paid || 0)} • বকেয়া: ৳{toBn(m.due || 0)}
            </div>
            {m.status === 'not-admitted' && <div className="muted">Not admitted yet</div>}
            {m.hasCollect && (
              <button className="btn small" style={{ marginTop: 6 }} onClick={() => onCollect && onCollect(m.month)}>
                Collect for this month
              </button>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}

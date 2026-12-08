'use client';

import type { LedgerData } from '@/lib/api';
import { useLang } from '@/lib/i18n';
import { STATUS_BN, toBn } from '@/lib/utils';

export default function Ledger({ ledger, onCollect, collectLabel }: { ledger: LedgerData | null; onCollect?: (month: string) => void; collectLabel?: string }) {
  const { t } = useLang();
  if (!ledger) return null;
  return (
    <div>
      <p>
        {t('ভর্তির মাস:')} <b>{ledger.admissionMonth}</b> &nbsp;•&nbsp; {t('মাসিক ফি:')} <b>৳{toBn(ledger.monthlyFee || 0)}</b> &nbsp;•&nbsp;
        {t('পরিশোধিত পর্যন্ত:')} <b>{ledger.paidThrough || '-'}</b> &nbsp;•&nbsp; {t('মোট বকেয়া:')} <b>৳{toBn(ledger.totalDue || 0)}</b>
      </p>
      <div className="ledger">
        {(ledger.months || []).map((m) => (
          <div key={m.month} className={'m ' + m.status}>
            <b>{m.labelBn}</b>
            <br />
            <span className={'tag ' + m.status}>{t(STATUS_BN[m.status] || m.status)}</span>
            <div className="muted">
              {t('পরিশোধ:')} ৳{toBn(m.paid || 0)} • {t('বকেয়া:')} ৳{toBn(m.due || 0)}
            </div>
            {m.status === 'not-admitted' && <div className="muted">{t('ভর্তি হয়নি')}</div>}
            {m.hasCollect && (
              <button className="btn small" style={{ marginTop: 6 }} onClick={() => onCollect && onCollect(m.month)}>
                {t(collectLabel || 'এই মাসের ফি নিন')}
              </button>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}

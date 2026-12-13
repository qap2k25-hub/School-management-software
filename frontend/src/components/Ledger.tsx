'use client';

import type { LedgerData } from '@/lib/api';
import { useLang, useFmt } from '@/lib/i18n';
import { STATUS_BN, toBn } from '@/lib/utils';

export default function Ledger({ ledger, onCollect, collectLabel }: { ledger: LedgerData | null; onCollect?: (month: string) => void; collectLabel?: string }) {
  const { t } = useLang();
  const fmt = useFmt();
  if (!ledger) return null;
  return (
    <div>
      <p>
        {t('ভর্তির মাস:')} <b>{ledger.admissionMonth}</b> &nbsp;•&nbsp; {t('মাসিক ফি:')} <b>৳{fmt.num(ledger.monthlyFee || 0)}</b> &nbsp;•&nbsp;
        {t('পরিশোধিত পর্যন্ত:')} <b>{ledger.paidThrough || '-'}</b> &nbsp;•&nbsp; {t('মোট বকেয়া:')} <b>৳{fmt.num(ledger.totalDue || 0)}</b>
      </p>
      <div className="ledger">
        {(ledger.months || []).map((m) => (
          <div key={m.month} className={'m ' + m.status}>
            <b>{fmt.month(m.month)}</b>
            <br />
            <span className={'tag ' + m.status}>{t(STATUS_BN[m.status] || m.status)}</span>
            <div className="muted">
              {t('পরিশোধ:')} ৳{fmt.num(m.paid || 0)} • {t('বকেয়া:')} ৳{fmt.num(m.due || 0)}
            </div>
            {/* Three-component breakdown (2026-12-08): expected amounts
                after discounts; ✓ = that component fully paid. Only when
                the backend sends the breakdown (older backends omit it). */}
            {m.tuition !== undefined && (() => {
              const parts: string[] = [];
              const pct = m.discountPct || { tuition: 0, exam: 0, sheet: 0 };
              const tag = (p: number) => (p > 0 ? ' (' + fmt.num(p) + '% ' + t('ছাড়') + ')' : '');
              const done = (exp: number, paid: number) => (exp > 0 && paid >= exp ? ' ✓' : '');
              if ((m.tuition || 0) > 0) parts.push(t('মাসিক ফি') + ' ৳' + fmt.num(m.tuition || 0) + tag(pct.tuition) + done(m.tuition || 0, m.paidTuition || 0));
              if ((m.exam || 0) > 0) parts.push(t('পরীক্ষার ফি') + ' ৳' + fmt.num(m.exam || 0) + tag(pct.exam) + done(m.exam || 0, m.paidExam || 0));
              if ((m.sheet || 0) > 0) parts.push(t('শীট ফি') + ' ৳' + fmt.num(m.sheet || 0) + tag(pct.sheet) + done(m.sheet || 0, m.paidSheet || 0));
              if (!parts.length) return null;
              return <div className="muted" style={{ fontSize: 13, lineHeight: 1.6 }}>{parts.join(' • ')}</div>;
            })()}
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

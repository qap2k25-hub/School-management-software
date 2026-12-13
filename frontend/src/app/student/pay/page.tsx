'use client';

// Student fee-payment page (2026-12-09, approved mockup design 2 —
// step-by-step wizard). A separate page from the fee-selection screen:
// the dashboard saves the selection to sessionStorage and navigates
// here; this page re-validates it against a fresh ledger (amounts are
// never trusted from the handoff) and submits through the SAME endpoint
// and rules as the old inline pay form (same body, same duplicate-TrxID
// blocking, same one-pending-payment-per-month/component rule, same
// admin approval). A direct load / refresh with no (or no longer valid)
// selection shows the empty state with a way back — never a crash or
// an empty submit.
import { useCallback, useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { api, type FeeComponentKey, type LedgerData, type LedgerMonth, type StudentLedgerData } from '@/lib/api';
import { useLang } from '@/lib/i18n';
import { monthLabelBn, phoneDigits, phoneDisplayBn, telHref, toBn } from '@/lib/utils';
import { usePublicInfo } from '@/lib/usePublicInfo';
import {
  COMP_ORDER, compLabel, compRem, clearPaySelection, PAY_RETURN_KEY,
  readPaySelection, type PaySelection,
} from '@/lib/feeComponents';
import { NAGAD_LOGO_DATA_URI } from '@/lib/paymentLogos';
import styles from './pay.module.css';

// Send-money numbers come from DB settings (publicInfo).

export default function StudentPayPage() {
  const router = useRouter();
  const { t } = useLang();
  const info = usePublicInfo();
  const [data, setData] = useState<StudentLedgerData | null>(null);
  const [loading, setLoading] = useState(true);
  const [stored, setStored] = useState<PaySelection | null>(null);
  const [payMethod, setPayMethod] = useState('বিকাশ');
  const [payTrx, setPayTrx] = useState('');
  const [payBusy, setPayBusy] = useState(false);
  const [payErr, setPayErr] = useState('');
  const [copiedNum, setCopiedNum] = useState(false);
  const [done, setDone] = useState(false);

  useEffect(() => {
    setStored(readPaySelection());
    let alive = true;
    api.studentLedger().then((r) => {
      if (!alive) return;
      if (!r.ok) {
        router.replace('/student/login');
        return;
      }
      setData(r.data);
      setLoading(false);
    });
    return () => {
      alive = false;
    };
  }, [router]);

  const ledger: LedgerData | null = data ? data.ledger : null;

  // (month, component) pairs already covered by a pending online payment
  // — same rule as the dashboard: they can never be selected again
  // until the request is approved or rejected.
  const pendingPairs = new Set<string>();
  (data?.pendingPayments || []).forEach((p) => {
    const months = p.months && p.months.length ? p.months : [p.month];
    months.forEach((ym) => {
      const keys = p.components && p.components[ym] ? p.components[ym] : COMP_ORDER;
      keys.forEach((c) => pendingPairs.add(ym + '|' + c));
    });
  });
  const isPending = (ym: string, c: FeeComponentKey) => pendingPairs.has(ym + '|' + c);
  const monthOf = (ym: string): LedgerMonth | undefined =>
    (ledger?.months || []).find((m) => m.month === ym);
  const selectableComps = (m: LedgerMonth): FeeComponentKey[] =>
    COMP_ORDER.filter((c) => compRem(m, c) > 0 && !isPending(m.month, c));

  // Re-validate the stored selection against the fresh ledger: drop
  // components that are now paid / pending / free, drop empty months.
  const validMonths: string[] = [];
  const validComps: Record<string, FeeComponentKey[]> = {};
  (stored?.months || []).forEach((ym) => {
    const m = monthOf(ym);
    if (!m) return;
    const avail = selectableComps(m);
    const kept = (stored?.components[ym] || []).filter((c) => avail.includes(c));
    if (kept.length > 0) {
      validMonths.push(ym);
      validComps[ym] = kept;
    }
  });
  validMonths.sort();
  const selectedCount = validMonths.reduce((a, ym) => a + (validComps[ym] || []).length, 0);
  const monthTotal = (ym: string): number => {
    const m = monthOf(ym);
    if (!m) return 0;
    return (validComps[ym] || []).reduce((a, c) => a + compRem(m, c), 0);
  };
  const selectedTotal = validMonths.reduce((sum, ym) => sum + monthTotal(ym), 0);

  const goBack = useCallback(() => {
    // Going back re-opens the dashboard's pay section (selection is
    // still in sessionStorage, so the ticks are kept).
    try {
      sessionStorage.setItem(PAY_RETURN_KEY, '1');
    } catch {
      // Ignore — the dashboard simply opens on its default section.
    }
    router.push('/student');
  }, [router]);

  const sendNumber = payMethod === 'নগদ' ? info?.nagadNumber || '' : info?.bkashNumber || '';

  const copyPayNumber = async () => {
    try {
      await navigator.clipboard.writeText(phoneDigits(sendNumber));
      setCopiedNum(true);
      setTimeout(() => setCopiedNum(false), 2000);
    } catch {
      setCopiedNum(false);
    }
  };

  const submitPay = async () => {
    if (!validMonths.length || selectedTotal <= 0) return;
    if (!payTrx.trim()) {
      setPayErr(t('ট্রানজেকশন আইডি (TrxID) দিন।'));
      return;
    }
    setPayBusy(true);
    setPayErr('');
    // Identical request to the old inline pay form.
    const r = await api.studentPay({
      month: validMonths[0],
      months: validMonths,
      components: validComps,
      amount: selectedTotal,
      method: payMethod,
      trxId: payTrx.trim(),
    });
    setPayBusy(false);
    if (!r.ok) {
      setPayErr(r.error);
      return;
    }
    clearPaySelection();
    setDone(true);
  };

  if (loading || !data) {
    return (
      <div className={styles.wrap}>
        <div className={styles.inner}>
          <p className="muted">{t('লোড হচ্ছে…')}</p>
        </div>
      </div>
    );
  }

  // No (or no longer valid) selection — direct load, refresh after the
  // dashboard cleared it, or everything selected is now paid/pending.
  if (!done && validMonths.length === 0) {
    return (
      <div className={styles.wrap}>
        <div className={styles.inner}>
          <button type="button" className={styles.back} onClick={goBack}>
            ‹ {t('ফি নির্বাচনে ফিরুন')}
          </button>
          <div className={styles.stateCard}>
            <h2>{t('কোনো ফি নির্বাচন করা হয়নি')}</h2>
            <p>{t('পেমেন্ট করতে প্রথমে ড্যাশবোর্ড থেকে মাস ও ফি বেছে নিন।')}</p>
            <button type="button" className={styles.submitBtn} onClick={goBack}>
              {t('ফি নির্বাচন করুন')}
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (done) {
    return (
      <div className={styles.wrap}>
        <div className={styles.inner}>
          <div className={styles.stateCard}>
            <div className={styles.stateIcon}>✓</div>
            <h2>{t('পেমেন্ট জমা হয়েছে')}</h2>
            <p>{t('অ্যাডমিন অনুমোদন করলে নির্বাচিত ফি পরিশোধিত দেখাবে।')}</p>
            <button type="button" className={styles.submitBtn} onClick={goBack}>
              {t('ড্যাশবোর্ডে ফিরুন')}
            </button>
          </div>
        </div>
      </div>
    );
  }

  const progressDone = (n: number) => (n === 1 ? true : n === 2 ? payTrx.trim().length > 0 : false);

  return (
    <div className={styles.wrap}>
      <div className={styles.inner}>
        <div className={styles.headRow}>
          <button type="button" className={styles.back} onClick={goBack}>
            ‹ {t('ফি নির্বাচনে ফিরুন')}
          </button>
          <h1 className={styles.title}>{t('ফি পেমেন্ট')}</h1>
        </div>
        <p className={styles.sub}>{t('Send Money-তে পাঠিয়ে ট্রানজেকশন আইডি দিন')}</p>

        <div className={styles.summary}>
          <div className={styles.summaryHead}>
            <b>{t('নির্বাচিত ফি')}</b>
            <span>
              {toBn(selectedCount)} {t('টি ফি নির্বাচিত')}
            </span>
          </div>
          {validMonths.map((ym) => (
            <div key={ym} className={styles.summaryRow}>
              <span>
                <b>{monthLabelBn(ym)}</b> • {(validComps[ym] || []).map((c) => t(compLabel(c))).join(' + ')}
              </span>
              <span className={styles.amt}>৳{toBn(monthTotal(ym))}</span>
            </div>
          ))}
          <div className={styles.summaryTotal}>
            <span>{t('মোট')}</span>
            <span className={styles.total}>৳{toBn(selectedTotal)}</span>
          </div>
        </div>

        <div className={styles.progress}>
          <div className={styles.progressLine} />
          {[
            { n: 1, label: 'মাধ্যম' },
            { n: 2, label: 'পাঠান' },
            { n: 3, label: 'জমা দিন' },
          ].map((s) => (
            <div key={s.n} className={`${styles.progressStep}${progressDone(s.n) ? ` ${styles.done}` : ''}`}>
              <div className={styles.progressDot}>{toBn(s.n)}</div>
              <div className={styles.progressLabel}>{t(s.label)}</div>
            </div>
          ))}
        </div>

        <div className={styles.card}>
          <div className={styles.steps}>
            <div className={styles.step}>
              <div className={styles.stepDot}>{toBn(1)}</div>
              <div className={styles.stepBody}>
                <h2 className={styles.stepTitle}>{t('মাধ্যম বেছে নিন')}</h2>
                <div className={styles.methods}>
                  <button
                    type="button"
                    className={`${styles.method} ${styles.methodBkash}${payMethod === 'বিকাশ' ? ` ${styles.on}` : ''}`}
                    onClick={() => setPayMethod('বিকাশ')}
                    aria-pressed={payMethod === 'বিকাশ'}
                  >
                    <span className={styles.methodTop}>
                      <img src="/bkash-logo.svg" alt="" className={styles.methodLogo} />
                      {t('বিকাশ')}
                    </span>
                    <small>Send Money</small>
                  </button>
                  <button
                    type="button"
                    className={`${styles.method} ${styles.methodNagad}${payMethod === 'নগদ' ? ` ${styles.on}` : ''}`}
                    onClick={() => setPayMethod('নগদ')}
                    aria-pressed={payMethod === 'নগদ'}
                  >
                    <span className={styles.methodTop}>
                      <img src={NAGAD_LOGO_DATA_URI} alt="" className={styles.methodLogo} />
                      {t('নগদ')}
                    </span>
                    <small>Send Money</small>
                  </button>
                </div>
              </div>
            </div>

            <div className={styles.step}>
              <div className={styles.stepDot}>{toBn(2)}</div>
              <div className={styles.stepBody}>
                <h2 className={styles.stepTitle}>{t('টাকা পাঠান')}</h2>
                <p className={styles.hint}>
                  {payMethod === 'বিকাশ'
                    ? t('বিকাশ অ্যাপ খুলে Send Money-তে যান')
                    : t('নগদ অ্যাপ খুলে Send Money-তে যান')}
                </p>
                <div className={styles.numRow}>
                  <a href={telHref(sendNumber)}>{phoneDisplayBn(sendNumber) || '—'}</a>
                  <button type="button" className="student-copy-chip" onClick={copyPayNumber}>
                    {copiedNum ? t('কপি হয়েছে') : t('কপি করুন')}
                  </button>
                </div>
              </div>
            </div>

            <div className={styles.step}>
              <div className={styles.stepDot}>{toBn(3)}</div>
              <div className={styles.stepBody}>
                <h2 className={styles.stepTitle}>{t('ট্রানজেকশন আইডি দিন')}</h2>
                <input
                  className={styles.trxInput}
                  value={payTrx}
                  onChange={(e) => setPayTrx(e.target.value)}
                  placeholder={t('ট্রানজেকশন আইডি লিখুন')}
                  autoComplete="off"
                />
              </div>
            </div>

            <div className={styles.step}>
              <div className={styles.stepDot}>{toBn(4)}</div>
              <div className={styles.stepBody}>
                <h2 className={styles.stepTitle}>{t('জমা দিন')}</h2>
                {payErr && <div className="err">{payErr}</div>}
                <button type="button" className={styles.submitBtn} disabled={payBusy} onClick={submitPay}>
                  {payBusy ? t('জমা হচ্ছে…') : t('পেমেন্ট জমা দিন')}
                </button>
                <p className={styles.note}>{t('অ্যাডমিন যাচাই করে অনুমোদন করবেন')}</p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

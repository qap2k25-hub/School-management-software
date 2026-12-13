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
import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { api, type FeeComponentKey, type LedgerData, type LedgerMonth, type StudentLedgerData } from '@/lib/api';
import { useLang } from '@/lib/i18n';
import { monthLabelBn, phoneDigits, phoneDisplayBn, telHref, toBn } from '@/lib/utils';
import { usePublicInfo } from '@/lib/usePublicInfo';
import {
  COMP_ORDER, compLabel, compRem, clearPaySelection, PAY_RETURN_KEY,
  readPaySelection, savePaySelection, type PaySelection,
} from '@/lib/feeComponents';
import { NAGAD_LOGO_DATA_URI } from '@/lib/paymentLogos';
import { AdmissionPaySelect, admissionSummaryOf, parseAdmissionPayAmount, pendingAdmissionPayment } from '@/components/AdmissionFee';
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
  // Admission one-time fee in this payment (2026-12-13): tick + amount
  // from the dashboard handoff, still editable here before sending.
  const [admChecked, setAdmChecked] = useState(false);
  const [admAmountStr, setAdmAmountStr] = useState('');

  useEffect(() => {
    const sel = readPaySelection();
    setStored(sel);
    if (sel?.admissionAmount) {
      setAdmChecked(true);
      setAdmAmountStr(String(sel.admissionAmount));
    }
    let alive = true;
    api.studentLedger().then((r) => {
      if (!alive) return;
      if (!r.ok) {
        router.replace('/student/login');
        return;
      }
      // Clamp a handed-over admission amount to the fresh due (part of
      // it may have been paid at the office in the meantime).
      const adm = admissionSummaryOf(r.data.ledger, r.data);
      if (adm && adm.due > 0 && (!sel?.admissionAmount || sel.admissionAmount > adm.due)) {
        // Prefill with the full due (unticked unless handed over).
        setAdmAmountStr(String(adm.due));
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
    // Admission-only request: covers no monthly components, whatever
    // month value the backend stored on it.
    if (Number(p.admissionAmount) > 0 && !p.components && !(p.months && p.months.length)) return;
    const months = (p.months && p.months.length ? p.months : [p.month]).filter(Boolean);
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
  const monthTotal = (ym: string): number => {
    const m = monthOf(ym);
    if (!m) return 0;
    return (validComps[ym] || []).reduce((a, c) => a + compRem(m, c), 0);
  };
  const monthlyTotal = validMonths.reduce((sum, ym) => sum + monthTotal(ym), 0);
  // Admission one-time fee (2026-12-13), re-validated against the
  // fresh ledger like the monthly selection: no due (older backend /
  // already paid) or a payment already pending → not payable here.
  const admission = admissionSummaryOf(ledger, data);
  const admDue = admission && admission.due > 0 ? admission.due : 0;
  const admPending = admDue > 0 ? pendingAdmissionPayment(data?.pendingPayments) : null;
  const admPayAmount =
    admDue > 0 && admChecked && !admPending ? parseAdmissionPayAmount(admAmountStr, admDue) : null;
  const admInvalid = admDue > 0 && admChecked && !admPending && admPayAmount === null;
  const selectedTotal = monthlyTotal + (admPayAmount || 0);
  const selectedCount =
    validMonths.reduce((a, ym) => a + (validComps[ym] || []).length, 0) + (admPayAmount ? 1 : 0);
  // A handed-over admission selection keeps the wizard open even while
  // unticked/invalid/pending, so the student can fix it here instead
  // of being bounced to the empty state mid-edit.
  const hasSelection = validMonths.length > 0 || (admDue > 0 && (!!stored?.admissionAmount || admChecked));

  const goBack = () => {
    // Going back re-opens the dashboard's pay section with the ticks
    // kept — including an admission amount edited on this page.
    if (!done) {
      savePaySelection({
        months: validMonths,
        components: validComps,
        ...(admPayAmount
          ? { admissionAmount: admPayAmount }
          : admInvalid && stored?.admissionAmount
            ? { admissionAmount: stored.admissionAmount }
            : {}),
      });
    }
    try {
      sessionStorage.setItem(PAY_RETURN_KEY, '1');
    } catch {
      // Ignore — the dashboard simply opens on its default section.
    }
    router.push('/student');
  };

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
    if (admInvalid) {
      setPayErr(t('ভর্তি ফির পরিমাণ ১ থেকে বকেয়া {amount} টাকার মধ্যে হতে হবে।', { amount: toBn(admDue) }));
      return;
    }
    if (selectedTotal <= 0) {
      setPayErr(t('অন্তত একটি ফি নির্বাচন করুন।'));
      return;
    }
    if (!payTrx.trim()) {
      setPayErr(t('ট্রানজেকশন আইডি (TrxID) দিন।'));
      return;
    }
    setPayBusy(true);
    setPayErr('');
    // Monthly components and/or the admission fee in one request, one
    // TrxID; amount = component due + admissionAmount. An
    // admission-only payment sends no month/months/components.
    const r = await api.studentPay({
      ...(validMonths.length
        ? { month: validMonths[0], months: validMonths, components: validComps }
        : {}),
      ...(admPayAmount ? { admissionAmount: admPayAmount } : {}),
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
  if (!done && !hasSelection) {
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
          {admDue > 0 && (
            <AdmissionPaySelect
              compact
              due={admDue}
              checked={admChecked}
              amount={admAmountStr}
              pendingAmount={admPending ? Number(admPending.admissionAmount) : undefined}
              onToggle={setAdmChecked}
              onAmount={setAdmAmountStr}
            />
          )}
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

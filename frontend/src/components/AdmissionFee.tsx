'use client';

// Admission one-time fee heads (2026-12-13, approved mockups 01–03):
// shared pieces for the setup page, the student add/edit form, the
// admin profile and the student panel. Head names are DB data — shown
// in the current admin language (nameBn / nameEn, falling back to
// whichever is set); the student panel is always Bengali.
import type { AdmissionChargeHead, AdmissionSummary, StudentPayment } from '@/lib/api';
import { useLang, useFmt } from '@/lib/i18n';

export interface AdmHeadRow {
  nameBn: string;
  nameEn: string;
  amount: number | string;
  active?: boolean;
}

export const admHeadName = (h: { nameBn?: string; nameEn?: string }, lang: string): string =>
  lang === 'en' ? h.nameEn || h.nameBn || '' : h.nameBn || h.nameEn || '';

export const admTotal = (heads: AdmHeadRow[]): number =>
  heads.reduce((a, h) => a + (h.active === false ? 0 : Number(h.amount) || 0), 0);

// Defensive read of the admission summary: the contract puts it on the
// ledger response, but accept a top-level field too, and tolerate
// missing heads/total (derive from what is present). Null = no charge.
export function admissionSummaryOf(
  ...sources: ({ admission?: AdmissionSummary | null } | null | undefined)[]
): AdmissionSummary | null {
  for (const s of sources) {
    const a = s?.admission;
    if (!a) continue;
    const heads = Array.isArray(a.heads) ? a.heads : [];
    const total = Number(a.total) || heads.reduce((x, h) => x + (Number(h.amount) || 0), 0);
    const paid = Number(a.paid) || 0;
    const due = a.due !== undefined && a.due !== null ? Number(a.due) || 0 : Math.max(0, total - paid);
    if (total > 0 || heads.length) return { total, paid, due, heads };
  }
  return null;
}

// Editable amount rows (student form, mockup 02): head name label +
// amount box per head. Names are not edited here — they come from Fee
// Setup / the student's snapshot; only the amount (discount) changes.
export function AdmissionHeadAmountRows({
  heads,
  onAmount,
}: {
  heads: AdmHeadRow[];
  onAmount: (index: number, amount: string) => void;
}) {
  const { t, lang } = useLang();
  return (
    <div className="adm-heads">
      {heads.map((h, i) => (
        <div className="adm-head-row" key={i}>
          <span className="adm-head-name">{admHeadName(h, lang)}</span>
          <input
            type="number"
            min={0}
            value={h.amount}
            aria-label={`${admHeadName(h, lang)} — ${t('অঙ্ক (টাকা)')}`}
            onChange={(e) => onAmount(i, e.target.value)}
          />
        </div>
      ))}
    </div>
  );
}

// Read-only breakdown + total/paid/due (admin profile, student panel,
// edit-form charge state). Green paid / red due per mockup 03; the
// labels carry the meaning too (B&W print safe).
export function AdmissionSummaryRows({
  summary,
  showHeads = true,
}: {
  summary: AdmissionSummary;
  showHeads?: boolean;
}) {
  const { t, lang } = useLang();
  const fmt = useFmt();
  return (
    <div className="adm-summary-rows">
      {showHeads &&
        (summary.heads || []).map((h: AdmissionChargeHead, i: number) => (
          <div className="adm-summary-row" key={i}>
            <span className="adm-head-name">{admHeadName(h, lang)}</span>
            <span>{fmt.money(h.amount)}</span>
          </div>
        ))}
      <div className="adm-summary-row">
        <b>{t('মোট')}</b>
        <b>{fmt.money(summary.total)}</b>
      </div>
      <div className="adm-summary-row adm-paid">
        <span>{t('পরিশোধিত')}</span>
        <span>{fmt.money(summary.paid)}</span>
      </div>
      <div className="adm-summary-row adm-due">
        <span>{t('বকেয়া')}</span>
        <span>{fmt.money(summary.due)}</span>
      </div>
    </div>
  );
}

// ---- Online admission-fee payment (2026-12-13) ----
// The student may pay the one-time admission fee online (partial
// allowed) alone or together with monthly components in one request.
// Parse the typed amount: a whole number of taka, 0 < amount ≤ due.
// Null = invalid (empty, non-numeric, fractional, or out of range).
export function parseAdmissionPayAmount(raw: string, due: number): number | null {
  if (!raw.trim()) return null;
  const n = Number(raw);
  if (!Number.isFinite(n) || !Number.isInteger(n) || n <= 0 || n > due) return null;
  return n;
}

// A pending online payment that already includes an admission amount
// blocks selecting it again (the backend rejects a duplicate pending
// admission payment) — same rule as pending monthly components.
// Defensive: older backends send no admissionAmount, so none matches.
export function pendingAdmissionPayment(
  pending: StudentPayment[] | null | undefined,
): StudentPayment | null {
  return (pending || []).find((p) => Number(p.admissionAmount) > 0) || null;
}

// Selectable admission-fee card for the student pay UI (dashboard
// selection + /student/pay summary): checkbox like the month ticks,
// amount box prefilled with the full due and editable for a partial
// payment. Typing an amount ticks the box. When a payment covering
// the admission fee is already pending, the card shows that instead
// of the controls. Render only when due > 0 (caller's job).
export function AdmissionPaySelect({
  due,
  checked,
  amount,
  pendingAmount,
  onToggle,
  onAmount,
  compact,
}: {
  due: number;
  checked: boolean;
  amount: string;
  pendingAmount?: number;
  onToggle: (checked: boolean) => void;
  onAmount: (amount: string) => void;
  compact?: boolean;
}) {
  const { t } = useLang();
  const fmt = useFmt();
  const invalid = checked && parseAdmissionPayAmount(amount, due) === null;
  return (
    <div className={`adm-pay${checked && !pendingAmount ? ' selected' : ''}${compact ? ' compact' : ''}`}>
      <div className="adm-pay-head">
        {pendingAmount ? (
          <span className="adm-pay-check-spacer" aria-hidden="true" />
        ) : (
          <input
            type="checkbox"
            className="adm-pay-check"
            checked={checked}
            onChange={(e) => onToggle(e.target.checked)}
            aria-label={t('ভর্তির এককালীন ফি')}
          />
        )}
        <b>{t('ভর্তির এককালীন ফি')}</b>
        <span className="adm-pay-due">
          {t('বকেয়া')} ৳{fmt.num(due)}
        </span>
      </div>
      {pendingAmount ? (
        <p className="adm-pay-note">
          <span className="student-comp-chip pending">
            {t('ভর্তির এককালীন ফি')} ৳{fmt.num(pendingAmount)} • {t('অপেক্ষমাণ')}
          </span>{' '}
          {t('ভর্তির ফি অপেক্ষমাণ — অ্যাডমিন অনুমোদন করলে পরিশোধিত দেখাবে।')}
        </p>
      ) : (
        <>
          <div className="adm-pay-amount">
            <label htmlFor="adm-pay-amount-input">{t('অঙ্ক (টাকা)')}</label>
            <input
              id="adm-pay-amount-input"
              type="number"
              min={1}
              max={due}
              step={1}
              inputMode="numeric"
              value={amount}
              aria-label={`${t('ভর্তির এককালীন ফি')} — ${t('অঙ্ক (টাকা)')}`}
              aria-invalid={invalid}
              onChange={(e) => {
                onAmount(e.target.value);
                if (!checked) onToggle(true);
              }}
            />
          </div>
          {invalid ? (
            <p className="adm-pay-error">
              {t('ভর্তি ফির পরিমাণ ১ থেকে বকেয়া {amount} টাকার মধ্যে হতে হবে।', { amount: fmt.num(due) })}
            </p>
          ) : (
            <p className="adm-pay-note">
              {t('আংশিকও দেওয়া যাবে। সর্বোচ্চ {amount} টাকা।', { amount: fmt.num(due) })}
            </p>
          )}
        </>
      )}
    </div>
  );
}

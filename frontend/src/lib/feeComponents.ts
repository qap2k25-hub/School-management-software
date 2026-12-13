// ---- Fee components (extracted from the student dashboard 2026-12-09) ----
// The three monthly fee components, in ledger order. A month is fully
// paid only when ALL its components are paid; a component already paid
// (or waiting in a pending request) can never be selected again.
// Shared by the dashboard (selection) and the separate payment page
// (/student/pay), so both derive amounts from the same rules — the
// payment page never trusts a total carried over from the dashboard.
import type { FeeComponentKey, LedgerMonth } from '@/lib/api';

export const COMP_ORDER: FeeComponentKey[] = ['tuition', 'exam', 'sheet'];

export const compLabel = (c: FeeComponentKey): string =>
  c === 'tuition' ? 'মাসিক ফি' : c === 'exam' ? 'পরীক্ষার ফি' : 'শীট ফি';

// Remaining due of one component of one ledger month. Older backends send
// no component breakdown — then tuition falls back to the month's due
// and exam/sheet are 0 (not offered).
export const compRem = (m: LedgerMonth, c: FeeComponentKey): number => {
  if (c === 'tuition' && m.tuition === undefined) {
    return m.status === 'due' || m.status === 'partly' ? m.due : 0;
  }
  const exp = c === 'tuition' ? m.tuition || 0 : c === 'exam' ? m.exam || 0 : m.sheet || 0;
  const paid = c === 'tuition' ? m.paidTuition || 0 : c === 'exam' ? m.paidExam || 0 : m.paidSheet || 0;
  return Math.max(0, exp - paid);
};

export const compExpected = (m: LedgerMonth, c: FeeComponentKey): number => {
  if (c === 'tuition') return m.tuition === undefined ? compRem(m, 'tuition') : m.tuition || 0;
  if (c === 'exam') return m.exam || 0;
  return m.sheet || 0;
};

export const compPct = (m: LedgerMonth, c: FeeComponentKey): number =>
  m.discountPct ? m.discountPct[c] || 0 : 0;

// "YYYY-MM" + n months.
export const addMonth = (ym: string, n: number): string => {
  const p = ym.split('-').map(Number);
  const d = new Date(p[0] || 2000, (p[1] || 1) - 1 + n, 1);
  return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0');
};

// ---- Payment-page handoff (2026-12-09) ----
// The dashboard saves the student's selection here before navigating to
// /student/pay; the payment page reads it back and re-validates it
// against a fresh ledger. sessionStorage (per tab) survives a refresh
// of the payment page; a direct load with no selection shows the empty
// state instead of crashing. Cleared once the payment is submitted.
// admissionAmount: the one-time admission fee chosen for this payment
// (2026-12-13) — present only when ticked; may be the ONLY selection
// (months empty). The payment page re-validates it against the fresh
// admission due before submitting.
export type PaySelection = { months: string[]; components: Record<string, FeeComponentKey[]>; admissionAmount?: number };
export const PAY_SELECTION_KEY = 'qap-pay-selection';
export const PAY_RETURN_KEY = 'qap-pay-return';

export function savePaySelection(sel: PaySelection): void {
  try {
    sessionStorage.setItem(PAY_SELECTION_KEY, JSON.stringify(sel));
  } catch {
    // Private mode / storage blocked — the payment page then shows its
    // empty state with a way back instead of a broken submit.
  }
}

export function readPaySelection(): PaySelection | null {
  try {
    const raw = sessionStorage.getItem(PAY_SELECTION_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<PaySelection>;
    if (!Array.isArray(parsed.months)) return null;
    const components: Record<string, FeeComponentKey[]> = {};
    const src = (parsed.components || {}) as Record<string, unknown>;
    parsed.months.forEach((ym) => {
      const list = src[ym];
      if (Array.isArray(list)) {
        components[ym] = list.filter((c): c is FeeComponentKey => COMP_ORDER.includes(c as FeeComponentKey));
      }
    });
    const admissionAmount = Number(parsed.admissionAmount);
    return {
      months: parsed.months.filter((ym) => typeof ym === 'string'),
      components,
      ...(Number.isFinite(admissionAmount) && admissionAmount > 0 ? { admissionAmount } : {}),
    };
  } catch {
    return null;
  }
}

export function clearPaySelection(): void {
  try {
    sessionStorage.removeItem(PAY_SELECTION_KEY);
  } catch {
    // Ignore — the key is best-effort.
  }
}

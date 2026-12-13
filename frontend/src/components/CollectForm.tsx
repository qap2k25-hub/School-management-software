'use client';

import { useEffect, useState } from 'react';
import { api, type FeeComponentKey, type LedgerData, type LedgerMonth, type PaymentResult, type Student } from '@/lib/api';
import { useLang, useFmt } from '@/lib/i18n';
import { monthInput, monthLabelBn, toBn } from '@/lib/utils';
import { admissionSummaryOf } from '@/components/AdmissionFee';

// Collect line head for the admission one-time fee (backend contract).
export const ADMISSION_HEAD = 'ভর্তির এককালীন ফি';

interface Line {
  month: string;
  head: string;
  amount: number;
  // Added via "Add fee": the month is picked from a dropdown instead of
  // coming from a month button.
  feeOnly?: boolean;
}

// The three monthly fee components, in ledger order.
const COMPONENTS: { key: FeeComponentKey; head: string; label: string }[] = [
  { key: 'tuition', head: 'Tuition Fee', label: 'মাসিক ফি' },
  { key: 'exam', head: 'পরীক্ষার ফি', label: 'পরীক্ষার ফি' },
  { key: 'sheet', head: 'শীট ফি', label: 'শীট ফি' },
];

// Remaining due of one component of one ledger month. Older backends send
// no component breakdown — then tuition falls back to the month's due
// (or the student's monthly fee for an upcoming month) and exam/sheet
// are 0 (not offered).
const compRem = (m: LedgerMonth, c: FeeComponentKey, student: Student): number => {
  if (c === 'tuition') {
    if (m.tuition !== undefined) return Math.max(0, (m.tuition || 0) - (m.paidTuition || 0));
    return m.status === 'upcoming' ? student.monthlyFee || 0 : m.due || 0;
  }
  if (c === 'exam') return m.exam !== undefined ? Math.max(0, (m.exam || 0) - (m.paidExam || 0)) : 0;
  return m.sheet !== undefined ? Math.max(0, (m.sheet || 0) - (m.paidSheet || 0)) : 0;
};

export default function CollectForm({
  student,
  ledger,
  presetMonth,
  feeCategories,
  onDone,
}: {
  student: Student;
  ledger: LedgerData | null;
  presetMonth?: string | null;
  feeCategories: string[];
  onDone?: (data: PaymentResult) => void;
}) {
  const { t } = useLang();
  const fmt = useFmt();
  const [lines, setLines] = useState<Line[]>(() => {
    if (!presetMonth) return [];
    const m = ledger?.months?.find((x) => x.month === presetMonth);
    const amt = m ? compRem(m, 'tuition', student) : student?.monthlyFee || 0;
    return amt > 0 ? [{ month: presetMonth, head: 'Tuition Fee', amount: amt }] : [];
  });
  const [method, setMethod] = useState('নগদ');
  const [note, setNote] = useState('');
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  // Admission one-time fee due (2026-12-13): selectable line, amount
  // defaults to the full due and may be partial. Combined with the
  // monthly lines in ONE receipt. Absent on older backends / no charge.
  const admission = admissionSummaryOf(ledger);
  const admissionDue = admission && admission.due > 0 ? admission.due : 0;
  const [admOn, setAdmOn] = useState(false);
  const [admAmt, setAdmAmt] = useState<number | string>('');
  useEffect(() => {
    setAdmOn(false);
    setAdmAmt(admissionDue || '');
    // Reset per student and whenever the due itself changes (e.g.
    // after a payment refreshes the ledger).
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [student.row, admissionDue]);

  const collectable = (ledger?.months || []).filter((m) => m.hasCollect);
  // Two-level selection (2026-12-08, same as the student dues view): a
  // month tick selects the whole month's unpaid components at once; the
  // component chips select parts. The `lines` array is the source of
  // truth — a chip is on when its (month, head) line exists. Already-paid
  // components (remaining 0) never get a chip.
  const hasLine = (month: string, head: string) => lines.some((l) => l.month === month && l.head === head);
  const addComponentLine = (m: LedgerMonth, c: (typeof COMPONENTS)[number]) => {
    if (hasLine(m.month, c.head)) return;
    const rem = compRem(m, c.key, student);
    if (rem <= 0) return;
    setLines([...lines, { month: m.month, head: c.head, amount: rem }]);
  };
  const removeComponentLine = (month: string, head: string) =>
    setLines(lines.filter((l) => !(l.month === month && l.head === head)));
  const toggleComponent = (m: LedgerMonth, c: (typeof COMPONENTS)[number]) => {
    if (hasLine(m.month, c.head)) removeComponentLine(m.month, c.head);
    else addComponentLine(m, c);
  };
  const monthComponents = (m: LedgerMonth) => COMPONENTS.filter((c) => compRem(m, c.key, student) > 0);
  const toggleMonth = (m: LedgerMonth) => {
    const comps = monthComponents(m);
    const allOn = comps.length > 0 && comps.every((c) => hasLine(m.month, c.head));
    if (allOn) {
      setLines(lines.filter((l) => !(l.month === m.month && COMPONENTS.some((c) => c.head === l.head))));
    } else {
      const next = [...lines];
      comps.forEach((c) => {
        if (!next.some((l) => l.month === m.month && l.head === c.head)) {
          next.push({ month: m.month, head: c.head, amount: compRem(m, c.key, student) });
        }
      });
      setLines(next);
    }
  };
  // "Add fee": a non-tuition fee (Admission, Examination, Session, ...)
  // as an extra line in the same receipt. Month defaults to the first
  // existing line's month, else the first collectable month.
  const heads = feeCategories.length ? feeCategories : ['Tuition Fee'];
  const defaultFeeHead = heads.find((h) => h !== 'Tuition Fee') || 'Tuition Fee';
  const addFeeLine = () => {
    const month = lines[0]?.month || collectable[0]?.month || '';
    if (!month) return;
    setLines([...lines, { month, head: defaultFeeHead, amount: 0, feeOnly: true }]);
  };
  const canAddFee = Boolean(lines[0]?.month || collectable[0]?.month);
  // Month options for a fee-only line: the collectable months, plus the
  // line's current month if it is not among them.
  const monthOptions = (current: string) => {
    const opts = collectable.map((m) => ({ month: m.month, labelBn: fmt.month(m.month) }));
    if (current && !opts.some((o) => o.month === current)) {
      opts.unshift({ month: current, labelBn: fmt.month(current) });
    }
    return opts;
  };
  const admAmount = admOn ? Number(admAmt) || 0 : 0;
  const total = lines.reduce((a, l) => a + Number(l.amount || 0), 0) + admAmount;

  const submit = async () => {
    if (!lines.length && !admOn) {
      setErr(t('অন্তত একটি ফি নির্বাচন করুন।'));
      return;
    }
    if (admOn && !(admAmount > 0)) {
      setErr(t('সঠিক অঙ্ক দিন।'));
      return;
    }
    if (admOn && admAmount > admissionDue) {
      setErr(t('ভর্তির ফির অঙ্ক বকেয়ার বেশি হতে পারবে না।'));
      return;
    }
    const allLines = admOn
      ? [...lines, { month: monthInput(), head: ADMISSION_HEAD, amount: admAmount }]
      : lines;
    setBusy(true);
    setErr('');
    const r = await api.post<PaymentResult>('/api/payments', { studentRow: student.row, lines: allLines, method, note });
    setBusy(false);
    if (!r.ok) {
      setErr(r.error);
      return;
    }
    onDone && onDone(r.data);
  };

  return (
    <div className="panel">
      <h2>
        {t('ফি আদায়')} — {student.name} ({fmt.className(student.className)}, {t('রোল')} {fmt.num(student.roll)})
      </h2>
      {err && <div className="err">{err}</div>}
      <p className="muted">{t('মাস ও ফির অংশ নির্বাচন করুন (এক রশিদে একাধিক মাস নেওয়া যাবে):')}</p>
      <div className="student-due-months">
        {collectable.map((m) => {
          const comps = monthComponents(m);
          const onCount = comps.filter((c) => hasLine(m.month, c.head)).length;
          const allOn = comps.length > 0 && onCount === comps.length;
          return (
            <div key={m.month} className={`student-due-month${onCount > 0 ? ' selected' : ''}`}>
              <div className="student-due-month-label" style={{ flex: 1, minWidth: 0 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  <input
                    type="checkbox"
                    checked={allOn}
                    ref={(el) => {
                      if (el) el.indeterminate = onCount > 0 && !allOn;
                    }}
                    onChange={() => toggleMonth(m)}
                    aria-label={m.labelBn}
                    style={{ width: 20, height: 20, flex: 'none', accentColor: '#087868' }}
                  />
                  <b>{m.labelBn}</b>
                  <span style={{ color: m.status === 'partly' ? '#8a6d00' : '#d32f2f' }}>
                    {m.status === 'partly' ? t('আংশিক') : m.status === 'upcoming' ? t('আসন্ন') : t('বকেয়া')}
                  </span>
                </div>
                <div className="student-comp-chips">
                  {comps.map((c) => {
                    const on = hasLine(m.month, c.head);
                    return (
                      <button
                        key={c.key}
                        type="button"
                        className={`student-comp-chip${on ? ' on' : ''}`}
                        onClick={() => toggleComponent(m, c)}
                        aria-pressed={on}
                      >
                        {on ? '☑' : '☐'} {t(c.label)} ৳{fmt.num(compRem(m, c.key, student))}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          );
        })}
      </div>
      {admissionDue > 0 && (
        <div className="student-due-months">
          <div className={`student-due-month${admOn ? ' selected' : ''}`}>
            <div className="student-due-month-label" style={{ flex: 1, minWidth: 0 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                <input
                  type="checkbox"
                  checked={admOn}
                  onChange={(e) => setAdmOn(e.target.checked)}
                  aria-label={t('ভর্তির এককালীন ফি')}
                  style={{ width: 20, height: 20, flex: 'none', accentColor: '#087868' }}
                />
                <b>{t('ভর্তির এককালীন ফি')}</b>
                <span style={{ color: '#d32f2f' }}>
                  {t('বকেয়া')} ৳{fmt.num(admissionDue)}
                </span>
              </div>
            </div>
            <div style={{ flex: 'none', width: 130, maxWidth: '40vw' }}>
              <label>{t('টাকা')}</label>
              <input
                type="number"
                min={0}
                max={admissionDue}
                value={admAmt}
                disabled={!admOn}
                onChange={(e) => setAdmAmt(e.target.value)}
                aria-label={t('ভর্তির এককালীন ফি')}
              />
            </div>
          </div>
        </div>
      )}
      {lines.map((l, i) => (
        <div className="row" key={i}>
          <div>
            <label>{t('মাস')}</label>
            {l.feeOnly ? (
              <select
                value={l.month}
                onChange={(e) => {
                  const c = [...lines];
                  c[i].month = e.target.value;
                  setLines(c);
                }}
              >
                {monthOptions(l.month).map((m) => (
                  <option key={m.month} value={m.month}>
                    {m.labelBn}
                  </option>
                ))}
              </select>
            ) : (
              <input value={fmt.month(l.month)} readOnly />
            )}
          </div>
          <div>
            <label>{t('ফির খাত')}</label>
            <select
              value={l.head}
              onChange={(e) => {
                const c = [...lines];
                c[i].head = e.target.value;
                setLines(c);
              }}
            >
              {[...new Set([...(feeCategories.length ? feeCategories : ['Tuition Fee']), l.head])].map((h) => (
                <option key={h} value={h}>
                  {h}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label>{t('টাকা')}</label>
            <input
              type="number"
              value={l.amount}
              onChange={(e) => {
                const c = [...lines];
                c[i].amount = Number(e.target.value);
                setLines(c);
              }}
            />
          </div>
          <div style={{ flex: '0 0 auto' }}>
            <button className="btn small danger" onClick={() => setLines(lines.filter((_, j) => j !== i))}>
              {t('বাদ')}
            </button>
          </div>
        </div>
      ))}
      <div style={{ marginTop: 8 }}>
        <button className="btn small secondary" disabled={!canAddFee} onClick={addFeeLine}>
          {t('＋ আরও ফি যোগ করুন')}
        </button>
      </div>
      <div className="row">
        <div>
          <label>{t('মাধ্যম')}</label>
          <select value={method} onChange={(e) => setMethod(e.target.value)}>
            <option value="নগদ">{t('নগদ')}</option>
            <option value="বিকাশ">{t('বিকাশ')}</option>
            <option value="Nagad">{fmt.method('Nagad')}</option>
            <option value="ব্যাংক">{t('ব্যাংক')}</option>
          </select>
        </div>
        <div>
          <label>{t('মন্তব্য')}</label>
          <input value={note} onChange={(e) => setNote(e.target.value)} />
        </div>
      </div>
      <p>
        <b>
          {t('মোট:')} ৳{fmt.num(total.toLocaleString('en-US'))}
        </b>
      </p>
      <button className="btn" disabled={busy || (!lines.length && !admOn)} onClick={submit}>
        {busy ? t('সংরক্ষণ হচ্ছে…') : t('আদায় করুন ও রশিদ দেখুন')}
      </button>
    </div>
  );
}

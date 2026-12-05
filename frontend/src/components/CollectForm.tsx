'use client';

import { useState } from 'react';
import { api, type LedgerData, type PaymentResult, type Student } from '@/lib/api';
import { useLang } from '@/lib/i18n';
import { monthLabelBn, toBn } from '@/lib/utils';

interface Line {
  month: string;
  head: string;
  amount: number;
  // Added via "Add fee": the month is picked from a dropdown instead of
  // coming from a month button.
  feeOnly?: boolean;
}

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
  const [lines, setLines] = useState<Line[]>(() =>
    presetMonth ? [{ month: presetMonth, head: 'Tuition Fee', amount: student?.monthlyFee || 0 }] : [],
  );
  const [method, setMethod] = useState('নগদ');
  const [note, setNote] = useState('');
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);

  const collectable = (ledger?.months || []).filter((m) => m.hasCollect);
  // Month buttons add a Tuition line. The guard is tuition-only: a month
  // that already has a Tuition line cannot be added again, but a
  // non-tuition fee line for the same month must not block it (a tuition
  // line and an Admission/Examination/etc. line may share a month).
  const addLine = (m: { month: string }) => {
    if (lines.find((l) => l.month === m.month && l.head === 'Tuition Fee')) return;
    setLines([...lines, { month: m.month, head: 'Tuition Fee', amount: student.monthlyFee || 0 }]);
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
    const opts = collectable.map((m) => ({ month: m.month, labelBn: m.labelBn }));
    if (current && !opts.some((o) => o.month === current)) {
      opts.unshift({ month: current, labelBn: monthLabelBn(current) });
    }
    return opts;
  };
  const total = lines.reduce((a, l) => a + Number(l.amount || 0), 0);

  const submit = async () => {
    if (!lines.length) {
      setErr(t('অন্তত একটি মাস নির্বাচন করুন।'));
      return;
    }
    setBusy(true);
    setErr('');
    const r = await api.post<PaymentResult>('/api/payments', { studentRow: student.row, lines, method, note });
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
        {t('ফি আদায়')} — {student.name} ({student.className}, {t('রোল')} {toBn(student.roll)})
      </h2>
      {err && <div className="err">{err}</div>}
      <p className="muted">{t('মাস নির্বাচন করুন (এক রশিদে একাধিক মাস নেওয়া যাবে):')}</p>
      <div className="row" style={{ alignItems: 'flex-start' }}>
        {collectable.map((m) => (
          <button
            key={m.month}
            className="btn small secondary"
            disabled={lines.some((l) => l.month === m.month && l.head === 'Tuition Fee')}
            onClick={() => addLine(m)}
          >
            {m.labelBn} — {m.status === 'partly' ? t('আংশিক') : t('বকেয়া/আসন্ন')}
          </button>
        ))}
      </div>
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
              <input value={monthLabelBn(l.month)} readOnly />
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
              {(feeCategories.length ? feeCategories : ['Tuition Fee']).map((h) => (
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
            <option value="Nagad">Nagad</option>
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
          {t('মোট:')} ৳{toBn(total.toLocaleString('en-US'))}
        </b>
      </p>
      <button className="btn" disabled={busy || !lines.length} onClick={submit}>
        {busy ? t('সংরক্ষণ হচ্ছে…') : t('আদায় করুন ও রশিদ দেখুন')}
      </button>
    </div>
  );
}

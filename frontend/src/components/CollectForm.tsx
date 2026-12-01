'use client';

import { useState } from 'react';
import { api, type LedgerData, type PaymentResult, type Student } from '@/lib/api';
import { monthLabelBn, toBn } from '@/lib/utils';

interface Line {
  month: string;
  head: string;
  amount: number;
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
  const [lines, setLines] = useState<Line[]>(() =>
    presetMonth ? [{ month: presetMonth, head: 'Tuition Fee', amount: student?.monthlyFee || 0 }] : [],
  );
  const [method, setMethod] = useState('নগদ');
  const [note, setNote] = useState('');
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);

  const collectable = (ledger?.months || []).filter((m) => m.hasCollect);
  const addLine = (m: { month: string }) => {
    if (lines.find((l) => l.month === m.month)) return;
    setLines([...lines, { month: m.month, head: 'Tuition Fee', amount: student.monthlyFee || 0 }]);
  };
  const total = lines.reduce((a, l) => a + Number(l.amount || 0), 0);

  const submit = async () => {
    if (!lines.length) {
      setErr('অন্তত একটি মাস নির্বাচন করুন।');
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
        ফি আদায় — {student.name} ({student.className}, রোল {toBn(student.roll)})
      </h2>
      {err && <div className="err">{err}</div>}
      <p className="muted">মাস নির্বাচন করুন (এক রশিদে একাধিক মাস নেওয়া যাবে):</p>
      <div className="row" style={{ alignItems: 'flex-start' }}>
        {collectable.map((m) => (
          <button
            key={m.month}
            className="btn small secondary"
            disabled={lines.some((l) => l.month === m.month)}
            onClick={() => addLine(m)}
          >
            {m.labelBn} — {m.status === 'partly' ? 'আংশিক' : 'বকেয়া/আসন্ন'}
          </button>
        ))}
      </div>
      {lines.map((l, i) => (
        <div className="row" key={i}>
          <div>
            <label>মাস</label>
            <input value={monthLabelBn(l.month)} readOnly />
          </div>
          <div>
            <label>ফির খাত</label>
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
            <label>টাকা</label>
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
              বাদ
            </button>
          </div>
        </div>
      ))}
      <div className="row">
        <div>
          <label>মাধ্যম</label>
          <select value={method} onChange={(e) => setMethod(e.target.value)}>
            <option>নগদ</option>
            <option>বিকাশ</option>
            <option>Nagad</option>
            <option>ব্যাংক</option>
          </select>
        </div>
        <div>
          <label>মন্তব্য</label>
          <input value={note} onChange={(e) => setNote(e.target.value)} />
        </div>
      </div>
      <p>
        <b>মোট: ৳{toBn(total.toLocaleString('en-US'))}</b>
      </p>
      <button className="btn" disabled={busy || !lines.length} onClick={submit}>
        {busy ? 'সংরক্ষণ হচ্ছে…' : 'আদায় করুন ও রশিদ দেখুন'}
      </button>
    </div>
  );
}

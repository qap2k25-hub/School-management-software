'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { api, type FeeComponentKey, type StudentPaymentAdmin } from '@/lib/api';
import { useLang, useFmt } from '@/lib/i18n';
import { classBn, monthLabelBn, toBn } from '@/lib/utils';

const compLabel = (c: string) =>
  c === 'tuition' ? 'মাসিক ফি' : c === 'exam' ? 'পরীক্ষার ফি' : 'শীট ফি';

// Admin inbox for online student fee payments (from the student
// dashboard): bKash/Nagad send-money + TrxID. The admin FIRST checks
// their own bKash/Nagad app that the money arrived (a TrxID cannot be
// auto-verified), then approves — approving creates the real Payment rows
// (same receipt-number generation, one combined receipt for the whole
// request) so the covered months/components show as paid in the ledger.
// A request may cover several months and only some components of each
// month — the breakdown below shows exactly which. Rejecting only marks
// it rejected.
export default function StudentPaymentsPage() {
  const { t } = useLang();
  const fmt = useFmt();
  const [list, setList] = useState<StudentPaymentAdmin[]>([]);
  const [filter, setFilter] = useState('PENDING');
  const [err, setErr] = useState('');
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);

  const load = async () => {
    const r = await api.listStudentPayments(filter || undefined);
    if (r.ok) setList(r.data);
    else setErr(r.error);
  };

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [filter]);

  const pending = list.filter((p) => p.status === 'PENDING').length;

  const decide = async (p: StudentPaymentAdmin, action: 'approve' | 'reject') => {
    if (action === 'approve') {
      const months = p.months && p.months.length ? p.months : [p.month];
      if (!confirm(t('অনুমোদনের আগে আপনার বিকাশ/নগদ অ্যাপে দেখে নিন টাকাটা সত্যিই এসেছে কিনা। অনুমোদন করলে {months} মাসের নির্বাচিত ফি পরিশোধিত হিসেবে ধরা হবে এবং একটাই রশিদ তৈরি হবে। নিশ্চিত?', { months: months.map((ym) => fmt.month(ym)).join(', ') }))) return;
    } else if (!confirm(t('এই পেমেন্টটি বাতিল করবেন?'))) {
      return;
    }
    setBusy(true);
    setErr('');
    setMsg('');
    if (action === 'approve') {
      const r = await api.approveStudentPayment(p.id);
      setBusy(false);
      if (!r.ok) {
        setErr(r.error);
        return;
      }
      setMsg(t('অনুমোদিত হয়েছে — রশিদ নং {receipt}। নির্বাচিত ফি পরিশোধিত।', { receipt: r.data.receiptNo }));
    } else {
      const r = await api.rejectStudentPayment(p.id);
      setBusy(false);
      if (!r.ok) {
        setErr(r.error);
        return;
      }
      setMsg(t('পেমেন্টটি বাতিল হয়েছে।'));
    }
    load();
  };

  const statusBn = (s: string) =>
    s === 'PENDING' ? t('অপেক্ষমাণ') : s === 'APPROVED' ? t('অনুমোদিত') : s === 'REJECTED' ? t('বাতিল হয়েছে') : s;

  return (
    <div>
      <h1 style={{ fontSize: 20, margin: '0 0 4px' }}>{t('ছাত্র পেমেন্ট')}</h1>
      <p className="muted">
        {t('ছাত্রদের অনলাইন ফি পেমেন্ট (বিকাশ/নগদ + TrxID) — অনুমোদনের আগে আপনার বিকাশ/নগদ অ্যাপে টাকা পৌঁছেছে যাচাই করুন।')}
        {pending > 0 && (
          <>
            {' '}
            <b>
              {t('অপেক্ষমাণ:')} {fmt.num(pending)}
            </b>
          </>
        )}
      </p>
      {err && <div className="err">{err}</div>}
      {msg && <div className="msg-ok">{msg}</div>}
      <div style={{ display: 'flex', gap: 8, marginBottom: 14, flexWrap: 'wrap' }}>
        {(['PENDING', 'APPROVED', 'REJECTED', ''] as const).map((f) => (
          <button
            key={f || 'ALL'}
            type="button"
            className={filter === f ? 'btn small' : 'btn small secondary'}
            onClick={() => setFilter(f)}
          >
            {f === '' ? t('সবগুলো') : statusBn(f)}
          </button>
        ))}
      </div>
      {list.length === 0 ? (
        <p className="muted">{t('কোনো পেমেন্ট পাওয়া যায়নি।')}</p>
      ) : (
        <div className="panel">
          <table>
            <thead>
              <tr>
                <th>{t('ছাত্র')}</th>
                <th>{t('শ্রেণি')}</th>
                <th>{t('মাস')}</th>
                <th>{t('টাকা')}</th>
                <th>{t('মাধ্যম')}</th>
                <th>TrxID</th>
                <th>{t('অবস্থা')}</th>
                <th>{t('তারিখ')}</th>
                <th>{t('কাজ')}</th>
              </tr>
            </thead>
            <tbody>
              {list.map((p) => (
                <tr key={p.id}>
                  <td>
                    {p.studentName} ({p.uniqueId})
                    <br />
                    <span className="muted">
                      {t('রোল:')} {p.roll || '—'} • {p.mobile || '—'}
                    </span>
                  </td>
                  <td>{fmt.className(p.className)}</td>
                  <td>
                    {(p.monthBreakdown && p.monthBreakdown.length
                      ? p.monthBreakdown
                      : [{ month: p.month, due: 0, status: '', tuitionDue: 0, examDue: 0, sheetDue: 0, selected: null }]
                    ).map((b) => {
                      const keys: FeeComponentKey[] =
                        b.selected && b.selected.length ? b.selected : (['tuition', 'exam', 'sheet'] as FeeComponentKey[]);
                      const dues = { tuition: b.tuitionDue, exam: b.examDue, sheet: b.sheetDue };
                      const parts = keys
                        .filter((k) => (dues[k] || 0) > 0)
                        .map((k) => `${t(compLabel(k))} ৳${fmt.num(dues[k])}`);
                      return (
                        <div key={b.month} style={{ marginBottom: 4 }}>
                          <b>{fmt.month(b.month)}</b>
                          {parts.length ? (
                            <> — {parts.join(', ')}</>
                          ) : (
                            <span className="muted"> ({t('বাকি নেই')})</span>
                          )}
                        </div>
                      );
                    })}
                  </td>
                  <td>৳{fmt.num(p.amount)}</td>
                  <td>{fmt.method(p.method)}</td>
                  <td>{p.trxId}</td>
                  <td>{statusBn(p.status)}</td>
                  <td>{p.createdAt ? p.createdAt.slice(0, 10) : ''}</td>
                  <td>
                    {p.status === 'PENDING' ? (
                      <span style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                        <button type="button" className="btn small" disabled={busy} onClick={() => decide(p, 'approve')}>
                          {t('অনুমোদন')}
                        </button>
                        <button type="button" className="btn small secondary" disabled={busy} onClick={() => decide(p, 'reject')}>
                          {t('প্রত্যাখ্যান করুন')}
                        </button>
                      </span>
                    ) : p.status === 'APPROVED' ? (
                      <Link href="/payments">{t('পেমেন্টের ইতিহাস')}</Link>
                    ) : (
                      <span className="muted">—</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

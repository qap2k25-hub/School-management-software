'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { api, type StudentPaymentAdmin } from '@/lib/api';
import { useLang } from '@/lib/i18n';
import { classBn, monthLabelBn, toBn } from '@/lib/utils';

// Admin inbox for online student fee payments (from the student
// dashboard): bKash/Nagad send-money + TrxID. The admin FIRST checks
// their own bKash/Nagad app that the money arrived (a TrxID cannot be
// auto-verified), then approves — approving creates the real Payment row
// (same receipt-number generation, head "Tuition Fee") so the month shows
// as paid in the ledger. Rejecting only marks it rejected.
export default function StudentPaymentsPage() {
  const { t } = useLang();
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
      if (!confirm(t('অনুমোদনের আগে আপনার বিকাশ/নগদ অ্যাপে দেখে নিন টাকাটা সত্যিই এসেছে কিনা। অনুমোদন করলে এই মাসের ফি পরিশোধিত হিসেবে ধরা হবে এবং রসিদ তৈরি হবে। নিশ্চিত?'))) return;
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
      setMsg(t('অনুমোদিত হয়েছে — রসিদ নং {receipt}। এই মাসের ফি পরিশোধিত।', { receipt: r.data.receiptNo }));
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
    s === 'PENDING' ? t('অপেক্ষমাণ') : s === 'APPROVED' ? t('অনুমোদিত') : s === 'REJECTED' ? t('বাতিল') : s;

  return (
    <div>
      <h1 style={{ fontSize: 20, margin: '0 0 4px' }}>{t('ছাত্র পেমেন্ট')}</h1>
      <p className="muted">
        {t('ছাত্রদের অনলাইন ফি পেমেন্ট (বিকাশ/নগদ + TrxID) — অনুমোদনের আগে আপনার বিকাশ/নগদ অ্যাপে টাকা পৌঁছেছে যাচাই করুন।')}
        {pending > 0 && (
          <>
            {' '}
            <b>
              {t('অপেক্ষমাণ:')} {toBn(pending)}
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
                  <td>{classBn(p.className)}</td>
                  <td>{monthLabelBn(p.month)}</td>
                  <td>৳{toBn(p.amount)}</td>
                  <td>{p.method}</td>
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
                          {t('বাতিল')}
                        </button>
                      </span>
                    ) : p.status === 'APPROVED' ? (
                      <Link href="/payments">{t('আদায়ের ইতিহাস')}</Link>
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

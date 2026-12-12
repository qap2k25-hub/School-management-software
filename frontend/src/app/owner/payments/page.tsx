'use client';

// পেমেন্ট — month-wise rent status for customer institutions.
import { useCallback, useEffect, useState } from 'react';
import { ownerApi, type OwnerPayments } from '@/lib/ownerApi';
import { money, monthLabelBn, monthInput } from '@/lib/utils';
import { OwnerHeader, OwnerTopNav, PaymentBadge, OwnerError, initialOf } from '@/components/owner/ui';

export default function OwnerPaymentsPage() {
  const [month, setMonth] = useState(monthInput());
  const [data, setData] = useState<OwnerPayments | null>(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<number | null>(null);

  const load = useCallback(async (m: string) => {
    setLoading(true);
    const r = await ownerApi.payments(m);
    setLoading(false);
    if (!r.ok) {
      setError(r.error);
      setData(null);
      return;
    }
    setError('');
    setData(r.data);
  }, []);

  useEffect(() => { load(month); }, [load, month]);

  async function toggle(id: number, paid: boolean) {
    setBusyId(id);
    const r = await ownerApi.markPayment(id, month, paid);
    setBusyId(null);
    if (!r.ok) {
      setError(r.error);
      return;
    }
    load(month);
  }

  return (
    <>
      <OwnerHeader title="পেমেন্ট" nav={<OwnerTopNav />} />

      <div className="own-card own-mb">
        <label className="own-label" htmlFor="pay-month" style={{ marginTop: 0 }}>মাস বেছে নিন</label>
        <input
          id="pay-month"
          type="month"
          className="own-input"
          style={{ maxWidth: 260 }}
          value={month}
          onChange={(e) => e.target.value && setMonth(e.target.value)}
        />
        {data ? (
          <div className="own-strip" style={{ marginTop: 16, gridTemplateColumns: '1fr 1fr' }}>
            <div>
              <div className="own-strip-label">আদায় হয়েছে</div>
              <div className="own-strip-value gold">{money(data.collected)}</div>
            </div>
            <div>
              <div className="own-strip-label">বাকি আছে</div>
              <div className="own-strip-value">{money(data.dues)}</div>
            </div>
          </div>
        ) : null}
      </div>

      {loading ? <p className="own-loading">লোড হচ্ছে…</p> : null}
      {!loading && error ? <OwnerError error={error} onRetry={() => load(month)} /> : null}

      {data ? (
        <div className="own-card">
          <h2 className="own-section-title">{monthLabelBn(data.month)}</h2>
          {data.institutions.length === 0 ? (
            <p className="own-note">এখনো কোনো ক্রেতা প্রতিষ্ঠান যোগ হয়নি।</p>
          ) : (
            data.institutions.map((inst) => (
              <div className="own-row" key={inst.id}>
                <span className="own-avatar">{initialOf(inst.name)}</span>
                <div className="own-row-main">
                  <div className="own-row-name">{inst.name}</div>
                  <div className="own-row-sub">ভাড়া {money(inst.monthlyRent)}/মাস</div>
                </div>
                <PaymentBadge inst={inst} />
                <button
                  type="button"
                  className="own-btn small ghost"
                  disabled={busyId === inst.id}
                  onClick={() => toggle(inst.id, !inst.payment?.paid)}
                >
                  {inst.payment?.paid ? 'বাকি করুন' : 'পরিশোধিত করুন'}
                </button>
              </div>
            ))
          )}
        </div>
      ) : null}
    </>
  );
}

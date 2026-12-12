'use client';

// Owner summary (সারসংক্ষেপ) — mockup owner-panel-special-01.
import { useCallback, useEffect, useState } from 'react';
import { ownerApi, type OwnerSummary } from '@/lib/ownerApi';
import { toBn, money, monthLabelBn, MONTHS_BN, DAY_NAMES } from '@/lib/utils';
import { OwnerHeader, OwnerTopNav, PaymentBadge, OwnerError, initialOf } from '@/components/owner/ui';

function todayBn(): string {
  const now = new Date(new Date().toLocaleString('en-US', { timeZone: 'Asia/Dhaka' }));
  const day = DAY_NAMES[(now.getDay() + 1) % 7]; // DAY_NAMES: 0 = Saturday
  return `${day}, ${toBn(now.getDate())} ${MONTHS_BN[now.getMonth()]} ${toBn(now.getFullYear())}`;
}

export default function OwnerSummaryPage() {
  const [data, setData] = useState<OwnerSummary | null>(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    const r = await ownerApi.summary();
    setLoading(false);
    if (!r.ok) {
      setError(r.error);
      setData(null);
      return;
    }
    setError('');
    setData(r.data);
  }, []);

  useEffect(() => { load(); }, [load]);

  const maxIncome = data ? Math.max(1, ...data.last6Months.map((m) => m.income)) : 1;
  const customers = data ? data.paymentStatus.filter((i) => !i.isOwn) : [];

  return (
    <>
      <OwnerHeader title="মালিকের প্যানেল" nav={<OwnerTopNav />} />
      <p className="own-greet">আসসালামু আলাইকুম, রাকিবুল</p>
      <p className="own-date">{todayBn()} · সব প্রতিষ্ঠানের সারসংক্ষেপ</p>

      {loading ? <p className="own-loading">লোড হচ্ছে…</p> : null}
      {!loading && error ? <OwnerError error={error} onRetry={load} /> : null}

      {data ? (
        <>
          <div className="own-stats">
            <div className="own-card">
              <div className="own-stat-label"><span className="own-stat-icon">প্র</span> মোট প্রতিষ্ঠান</div>
              <div className="own-stat-value">{toBn(data.totalInstitutions)}</div>
              <div className="own-stat-sub">
                {data.suspendedInstitutions > 0
                  ? `${toBn(data.activeInstitutions)}টি সক্রিয়, ${toBn(data.suspendedInstitutions)}টি বন্ধ`
                  : 'সবগুলো সক্রিয়'}
              </div>
            </div>
            <div className="own-card">
              <div className="own-stat-label"><span className="own-stat-icon">স</span> সক্রিয় প্রতিষ্ঠান</div>
              <div className="own-stat-value">{toBn(data.activeInstitutions)}</div>
              <div className="own-stat-sub">নিজের প্রতিষ্ঠানসহ</div>
            </div>
            <div className="own-card gold-edge">
              <div className="own-stat-label"><span className="own-stat-icon">৳</span> এই মাসের আয়</div>
              <div className="own-stat-value gold">{money(data.incomeThisMonth)}</div>
              <div className="own-stat-sub">{monthLabelBn(data.month)}</div>
            </div>
            <div className="own-card">
              <div className="own-stat-label"><span className="own-stat-icon">!</span> বাকি</div>
              <div className="own-stat-value gold">{money(data.duesThisMonth)}</div>
              <div className="own-stat-sub">{toBn(data.duesCount)}টি প্রতিষ্ঠান</div>
            </div>
          </div>

          <div className="own-card own-mb">
            <h2 className="own-section-title">
              মাসিক আয় <span className="own-chip">শেষ ৬ মাস</span>
            </h2>
            <div className="own-chart">
              {data.last6Months.map((m) => (
                <div className="own-bar-col" key={m.month}>
                  <span className="own-bar-val">{m.income > 0 ? money(m.income) : ''}</span>
                  <div
                    className={`own-bar${m.income > 0 ? '' : ' empty'}`}
                    style={{ height: `${Math.max(3, Math.round((m.income / maxIncome) * 100))}%` }}
                  />
                </div>
              ))}
            </div>
            <div className="own-chart-labels">
              {data.last6Months.map((m) => (
                <span key={m.month}>{MONTHS_BN[parseInt(m.month.slice(5, 7), 10) - 1]}</span>
              ))}
            </div>
          </div>

          <div className="own-card">
            <h2 className="own-section-title">
              পেমেন্টের অবস্থা <span className="hint">{MONTHS_BN[parseInt(data.month.slice(5, 7), 10) - 1]}</span>
            </h2>
            {customers.length === 0 ? (
              <p className="own-note">এখনো কোনো ক্রেতা প্রতিষ্ঠান যোগ হয়নি। প্রতিষ্ঠান পেজ থেকে নতুন প্রতিষ্ঠান যোগ করুন।</p>
            ) : (
              customers.map((inst) => (
                <div className="own-row" key={inst.id}>
                  <span className="own-avatar">{initialOf(inst.name)}</span>
                  <div className="own-row-main">
                    <div className="own-row-name">{inst.name}</div>
                    <div className="own-row-sub">ভাড়া {money(inst.monthlyRent)}/মাস</div>
                  </div>
                  <PaymentBadge inst={inst} />
                </div>
              ))
            )}
          </div>
        </>
      ) : null}
    </>
  );
}

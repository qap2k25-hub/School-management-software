'use client';

// সেটিংস — owner account info, password change, logout.
// More settings come later per Rakibul's customization directions.
import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { ownerApi, type OwnerUser } from '@/lib/ownerApi';
import { OwnerHeader, OwnerTopNav, CrownIcon } from '@/components/owner/ui';

export default function OwnerSettingsPage() {
  const router = useRouter();
  const [owner, setOwner] = useState<OwnerUser | null>(null);
  const [current, setCurrent] = useState('');
  const [next, setNext] = useState('');
  const [confirm, setConfirm] = useState('');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    ownerApi.me().then((r) => {
      if (r.ok) setOwner(r.data.owner);
    });
  }, []);

  async function changePassword() {
    setError('');
    setNotice('');
    if (!current || !next) {
      setError('বর্তমান ও নতুন পাসওয়ার্ড দিন।');
      return;
    }
    if (next !== confirm) {
      setError('দুইবার দেওয়া নতুন পাসওয়ার্ড মিলছে না।');
      return;
    }
    setBusy(true);
    const r = await ownerApi.changePassword(current, next);
    setBusy(false);
    if (!r.ok) {
      setError(r.error);
      return;
    }
    setCurrent('');
    setNext('');
    setConfirm('');
    setNotice('পাসওয়ার্ড বদলানো হয়েছে। অন্য সব ডিভাইসের লগইন বন্ধ করে দেওয়া হয়েছে।');
  }

  async function logout() {
    setBusy(true);
    await ownerApi.logout();
    router.replace('/owner/login');
  }

  return (
    <>
      <OwnerHeader title="সেটিংস" nav={<OwnerTopNav />} />

      <div className="own-card own-mb">
        <div className="own-row">
          <span className="own-crown" style={{ width: 50, height: 50 }}><CrownIcon size={24} /></span>
          <div className="own-row-main">
            <div className="own-row-name">মালিক অ্যাকাউন্ট</div>
            <div className="own-row-sub">
              {owner ? `ইউজারনেম: ${owner.username}` : 'লোড হচ্ছে…'}
            </div>
          </div>
          <span className="own-pill own">মালিক</span>
        </div>
        <p className="own-note" style={{ textAlign: 'left', marginBottom: 0 }}>
          এই প্যানেলের লগইন অ্যাডমিন প্যানেল থেকে সম্পূর্ণ আলাদা। আরও সেটিংস পরে আপনার নির্দেশমতো যোগ হবে।
        </p>
      </div>

      <form className="own-card own-mb" onSubmit={(e) => { e.preventDefault(); changePassword(); }}>
        <h2 className="own-section-title">পাসওয়ার্ড বদলান</h2>
        {error ? <div className="own-error" role="alert">{error}</div> : null}
        {notice ? <div className="own-success" role="status">{notice}</div> : null}
        <label className="own-label" htmlFor="set-current" style={{ marginTop: 0 }}>বর্তমান পাসওয়ার্ড</label>
        <input id="set-current" type="password" className="own-input" value={current}
          onChange={(e) => setCurrent(e.target.value)} autoComplete="current-password" />
        <label className="own-label" htmlFor="set-next">নতুন পাসওয়ার্ড</label>
        <input id="set-next" type="password" className="own-input" value={next}
          onChange={(e) => setNext(e.target.value)} autoComplete="new-password" />
        <label className="own-label" htmlFor="set-confirm">নতুন পাসওয়ার্ড আবার দিন</label>
        <input id="set-confirm" type="password" className="own-input" value={confirm}
          onChange={(e) => setConfirm(e.target.value)} autoComplete="new-password" />
        <button type="submit" className="own-btn" disabled={busy} style={{ marginTop: 18 }}>
          {busy ? 'অপেক্ষা করুন…' : 'পাসওয়ার্ড বদলান'}
        </button>
      </form>

      <div className="own-card">
        <h2 className="own-section-title">অন্যান্য</h2>
        <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
          <a className="own-btn ghost" href="/dashboard">অ্যাডমিন প্যানেলে যান</a>
          <button type="button" className="own-btn danger" disabled={busy} onClick={logout}>
            লগআউট করুন
          </button>
        </div>
      </div>
    </>
  );
}

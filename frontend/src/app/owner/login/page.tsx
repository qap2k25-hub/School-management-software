'use client';

// Owner login — separate from the admin login. First run (no owner
// account yet) shows the one-time setup form so Rakibul sets his own
// username + password; after that, normal login.
import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { ownerApi } from '@/lib/ownerApi';
import { CrownIcon } from '@/components/owner/ui';

export default function OwnerLoginPage() {
  const router = useRouter();
  const [mode, setMode] = useState<'checking' | 'setup' | 'login' | 'error'>('checking');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let alive = true;
    ownerApi.status().then((r) => {
      if (!alive) return;
      if (!r.ok) {
        setError(r.error);
        setMode('error');
        return;
      }
      if (r.data.owner) {
        router.replace('/owner');
        return;
      }
      setMode(r.data.setupNeeded ? 'setup' : 'login');
    });
    return () => { alive = false; };
  }, [router]);

  async function submit() {
    setError('');
    if (!username.trim() || !password) {
      setError('ইউজারনেম ও পাসওয়ার্ড দিন।');
      return;
    }
    if (mode === 'setup' && password !== confirm) {
      setError('দুইবার দেওয়া পাসওয়ার্ড মিলছে না।');
      return;
    }
    setBusy(true);
    const r = mode === 'setup'
      ? await ownerApi.setup(username.trim(), password)
      : await ownerApi.login(username.trim(), password);
    setBusy(false);
    if (!r.ok) {
      setError(r.error);
      return;
    }
    router.replace('/owner');
  }

  return (
    <div className="own-login-wrap">
      <div className="own-login-head">
        <span className="own-crown"><CrownIcon size={36} /></span>
        <h1 className="own-login-title">মালিকের প্যানেল</h1>
        <p className="own-login-sub">
          {mode === 'setup'
            ? 'প্রথমবারের সেটআপ — নিজের ইউজারনেম ও পাসওয়ার্ড ঠিক করে নিন। এরপর থেকে এই পাসওয়ার্ড দিয়েই ঢুকবেন।'
            : 'শুধু মালিকের জন্য। নিজের ইউজারনেম ও পাসওয়ার্ড দিয়ে লগইন করুন।'}
        </p>
      </div>

      {mode === 'checking' ? <p className="own-loading">লোড হচ্ছে…</p> : null}

      {mode === 'error' ? (
        <div className="own-card" role="alert">
          <div className="own-error" style={{ marginBottom: 0 }}>
            মালিক প্যানেলের সার্ভার এখনো চালু হয়নি বা সংযোগ পাওয়া যাচ্ছে না। {error}
          </div>
        </div>
      ) : null}

      {mode === 'setup' || mode === 'login' ? (
        <form
          className="own-card gold-edge"
          onSubmit={(e) => { e.preventDefault(); submit(); }}
        >
          <h2 className="own-section-title" style={{ marginBottom: 4 }}>
            {mode === 'setup' ? 'মালিক অ্যাকাউন্ট তৈরি করুন' : 'লগইন করুন'}
          </h2>
          {error ? <div className="own-error" role="alert">{error}</div> : null}
          <label className="own-label" htmlFor="own-username">ইউজারনেম</label>
          <input
            id="own-username"
            className="own-input"
            value={username}
            onChange={(e) => setUsername(e.target.value)}
            autoComplete="username"
            autoCapitalize="none"
          />
          <label className="own-label" htmlFor="own-password">পাসওয়ার্ড</label>
          <input
            id="own-password"
            className="own-input"
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            autoComplete={mode === 'setup' ? 'new-password' : 'current-password'}
          />
          {mode === 'setup' ? (
            <>
              <label className="own-label" htmlFor="own-confirm">পাসওয়ার্ড আবার দিন</label>
              <input
                id="own-confirm"
                className="own-input"
                type="password"
                value={confirm}
                onChange={(e) => setConfirm(e.target.value)}
                autoComplete="new-password"
              />
              <p className="own-note" style={{ textAlign: 'left' }}>
                পাসওয়ার্ড কমপক্ষে ৮ অক্ষরের হতে হবে। পাসওয়ার্ডটি মনে রাখুন — এটি কোথাও পাঠানো বা দেখানো হবে না।
              </p>
            </>
          ) : null}
          <button type="submit" className="own-btn block" disabled={busy} style={{ marginTop: 18 }}>
            {busy ? 'অপেক্ষা করুন…' : mode === 'setup' ? 'অ্যাকাউন্ট তৈরি করে ঢুকুন' : 'লগইন করুন'}
          </button>
        </form>
      ) : null}
    </div>
  );
}

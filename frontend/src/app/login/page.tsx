'use client';

import { useEffect, useState } from 'react';
import InstitutionLogo from '@/components/InstitutionLogo';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { api } from '@/lib/api';
import { useAuth } from '@/components/AuthProvider';
import { useLang } from '@/lib/i18n';
import { usePublicInfo } from '@/lib/usePublicInfo';
import { useInstitutionIdentity } from '@/lib/institutionIdentity';

// No Shell on this page (see AppFrame). If already logged in, go straight to
// the dashboard. Otherwise the backend tells us whether this is the very
// first run (no users yet → one-time Super Admin setup) or a normal login.
export default function LoginPage() {
  const router = useRouter();
  const { user, refresh } = useAuth();
  const { t } = useLang();
  const info = usePublicInfo();
  const identity = useInstitutionIdentity();
  // The form renders immediately (login mode by default) — it does NOT
  // wait for the status call. The status call runs in the background and
  // only corrects the mode (to the one-time setup form, or a redirect if
  // already logged in). On a cold start the status call can take ~26s
  // while Neon wakes; blocking the form on it made the page look broken,
  // and the DB warms up in the background while the user types.
  const [mode, setMode] = useState<'login' | 'setup'>('login');
  const [name, setName] = useState('');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (user) {
      router.replace('/dashboard');
      return;
    }
    let cancelled = false;
    // One call, immediately — do NOT wait for the AuthProvider's /me check
    // first. That was a second sequential call behind this one, and on a
    // cold start (Neon waking) the two together took ~30s. /status now
    // returns the current user too, so this single call decides everything.
    api.authStatus().then((r) => {
      if (cancelled) return;
      if (!r.ok) {
        setErr(r.error);
        setMode('login');
        return;
      }
      if (r.data.user) {
        router.replace('/dashboard');
        return;
      }
      setMode(r.data.setupNeeded ? 'setup' : 'login');
    });
    return () => {
      cancelled = true;
    };
  }, [user, router]);

  const submitLogin = async () => {
    if (!username.trim() || !password) {
      setErr(t('সব ঘর পূরণ করুন।'));
      return;
    }
    setBusy(true);
    setErr('');
    const r = await api.login({ username: username.trim(), password });
    setBusy(false);
    if (!r.ok) {
      setErr(r.error);
      return;
    }
    await refresh();
    router.replace('/dashboard');
  };

  const submitSetup = async () => {
    if (!name.trim() || !username.trim() || !password) {
      setErr(t('সব ঘর পূরণ করুন।'));
      return;
    }
    if (password !== confirm) {
      setErr(t('পাসওয়ার্ড দুটি মিলছে না।'));
      return;
    }
    setBusy(true);
    setErr('');
    const r = await api.setup({ name: name.trim(), username: username.trim(), password });
    setBusy(false);
    if (!r.ok) {
      setErr(r.error);
      return;
    }
    await refresh();
    router.replace('/dashboard');
  };

  return (
    <div className="login-wrap">
      <div className="login-card">
        <div className="login-brand">
          <InstitutionLogo />
          <div>
            <b>{info?.instituteName ? t(info.instituteName) : '—'}</b>
            {identity.known && !identity.isCustomer && <small>{t('আদর্শ কোচিং বিভাগ')}</small>}
          </div>
        </div>
        {mode === 'setup' ? (
          <>
            <h1>{t('সুপার অ্যাডমিন সেটআপ')}</h1>
            <p className="muted">{t('প্রথমবারের মতো সুপার অ্যাডমিন অ্যাকাউন্ট তৈরি করুন।')}</p>
            {err && <div className="err">{err}</div>}
            <label>{t('আপনার নাম')}</label>
            <input value={name} onChange={(e) => setName(e.target.value)} autoComplete="name" />
            <label>{t('ব্যবহারকারীর নাম')}</label>
            <input value={username} onChange={(e) => setUsername(e.target.value)} autoComplete="username" />
            <label>{t('পাসওয়ার্ড')}</label>
            <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="new-password" />
            <label>{t('পাসওয়ার্ড নিশ্চিত করুন')}</label>
            <input type="password" value={confirm} onChange={(e) => setConfirm(e.target.value)} autoComplete="new-password" />
            <button className="btn login-submit" disabled={busy} onClick={submitSetup}>
              {busy ? t('সংরক্ষণ হচ্ছে…') : t('সুপার অ্যাডমিন সেটআপ')}
            </button>
          </>
        ) : (
          <>
            <h1>{t('লগইন করুন')}</h1>
            {err && <div className="err">{err}</div>}
            <label>{t('ব্যবহারকারীর নাম')}</label>
            <input
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              autoComplete="username"
              onKeyDown={(e) => {
                if (e.key === 'Enter') submitLogin();
              }}
            />
            <label>{t('পাসওয়ার্ড')}</label>
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              autoComplete="current-password"
              onKeyDown={(e) => {
                if (e.key === 'Enter') submitLogin();
              }}
            />
            <button className="btn login-submit" disabled={busy} onClick={submitLogin}>
              {busy ? t('লোড হচ্ছে…') : t('লগইন')}
            </button>
            {busy && (
              <p className="muted" style={{ marginTop: 8 }}>
                {t('প্রথমবার লগইনে একটু সময় লাগতে পারে — অনুগ্রহ করে অপেক্ষা করুন।')}
              </p>
            )}
          </>
        )}
        <Link className="login-back" href="/">
          {t('← প্রথম পাতায় ফিরুন')}
        </Link>
      </div>
    </div>
  );
}

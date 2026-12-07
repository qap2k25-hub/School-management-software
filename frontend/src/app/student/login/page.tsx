'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { api } from '@/lib/api';
import { useLang } from '@/lib/i18n';

// Student login — Student ID (uniqueId, e.g. QAP-0007) + the guardian's
// mobile number as the password. No OTP/SMS. If already logged in, go
// straight to the dashboard.
export default function StudentLoginPage() {
  const router = useRouter();
  const { t } = useLang();
  const [uniqueId, setUniqueId] = useState('');
  const [password, setPassword] = useState('');
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const [checking, setChecking] = useState(true);

  useEffect(() => {
    let cancelled = false;
    api.studentMe().then((r) => {
      if (cancelled) return;
      if (r.ok) router.replace('/student');
      else setChecking(false);
    });
    return () => {
      cancelled = true;
    };
  }, [router]);

  const submit = async () => {
    if (!uniqueId.trim() || !password) {
      setErr(t('সব ঘর পূরণ করুন।'));
      return;
    }
    setBusy(true);
    setErr('');
    const r = await api.studentLogin({ uniqueId: uniqueId.trim(), password });
    setBusy(false);
    if (!r.ok) {
      setErr(r.error);
      return;
    }
    router.replace('/student');
  };

  if (checking) {
    return (
      <div className="login-wrap">
        <div className="login-card">
          <p className="muted">{t('লোড হচ্ছে…')}</p>
        </div>
      </div>
    );
  }

  return (
    <div className="login-wrap">
      <div className="login-card">
        <div className="login-brand">
          <img src="/qap-logo.webp" alt="QAP logo" />
          <div>
            <b>{t('অনুসন্ধানী শিক্ষালয় পাবনা')}</b>
            <small>{t('আদর্শ কোচিং বিভাগ')}</small>
          </div>
        </div>
        <h1>{t('শিক্ষার্থী লগইন')}</h1>
        <p className="muted">{t('আপনার স্টুডেন্ট আইডি ও অভিভাবকের মোবাইল নম্বর দিয়ে লগইন করুন।')}</p>
        {err && <div className="err">{err}</div>}
        <label>{t('স্টুডেন্ট আইডি')}</label>
        <input
          value={uniqueId}
          onChange={(e) => setUniqueId(e.target.value)}
          autoComplete="username"
          placeholder="QAP-0007"
          onKeyDown={(e) => {
            if (e.key === 'Enter') submit();
          }}
        />
        <label>{t('পাসওয়ার্ড (অভিভাবকের মোবাইল নম্বর)')}</label>
        <input
          type="password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          autoComplete="current-password"
          placeholder="01XXXXXXXXX"
          onKeyDown={(e) => {
            if (e.key === 'Enter') submit();
          }}
        />
        <button className="btn login-submit" disabled={busy} onClick={submit}>
          {busy ? t('লোড হচ্ছে…') : t('লগইন')}
        </button>
        {busy && (
          <p className="muted" style={{ marginTop: 8 }}>
            {t('প্রথমবার লগইনে একটু সময় লাগতে পারে — অনুগ্রহ করে অপেক্ষা করুন।')}
          </p>
        )}
        <Link className="login-back" href="/">
          {t('← প্রথম পাতায় ফিরুন')}
        </Link>
      </div>
    </div>
  );
}

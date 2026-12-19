'use client';

import { useEffect, useState } from 'react';
import InstitutionLogo from '@/components/InstitutionLogo';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { api } from '@/lib/api';
import { useLang } from '@/lib/i18n';
import { usePublicInfo } from '@/lib/usePublicInfo';
import { useInstitutionIdentity } from '@/lib/institutionIdentity';
import styles from '../teacher.module.css';

// Teacher login — email + password (set by the admin). Same
// look/feel and same pattern as the student login: the form renders
// IMMEDIATELY, the session check runs in the background, never gate the
// form behind an async check.
export default function TeacherLoginPage() {
  const router = useRouter();
  const { t } = useLang();
  const info = usePublicInfo();
  const identity = useInstitutionIdentity();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);

  // Session check runs in the background only: the form shows at once
  // instead of waiting behind a "loading" screen.
  useEffect(() => {
    let cancelled = false;
    api.teacherMe().then((r) => {
      if (cancelled) return;
      if (r.ok) router.replace('/teacher');
    });
    return () => {
      cancelled = true;
    };
  }, [router]);

  const submit = async () => {
    if (!email.trim() || !password) {
      setErr(t('সব ঘর পূরণ করুন।'));
      return;
    }
    setBusy(true);
    setErr('');
    const r = await api.teacherLogin({ email: email.trim(), password });
    setBusy(false);
    if (!r.ok) {
      setErr(r.error);
      return;
    }
    router.replace('/teacher');
  };

  return (
    <div className={styles.wrap}>
      <div className={styles.card}>
        <div className={styles.header}>
          <InstitutionLogo />
          <div>
            <div className={styles.headerName}>{info?.instituteName ? t(info.instituteName) : '—'}</div>
            {identity.known && !identity.isCustomer && <div className={styles.headerSub}>{t('আদর্শ কোচিং বিভাগ')}</div>}
          </div>
        </div>
        <div className={styles.body}>
          <h1>{t('শিক্ষক লগইন')}</h1>
          <p className={styles.muted}>{t('আপনার ইমেইল ও পাসওয়ার্ড দিয়ে লগইন করুন।')}</p>
          {err && <div className={styles.err}>{err}</div>}
          <label className={styles.label} htmlFor="teacher-email">
            {t('ইমেইল')}
          </label>
          <input
            id="teacher-email"
            className={styles.input}
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            inputMode="email"
            autoComplete="username"
            placeholder="teacher@example.com"
            onKeyDown={(e) => {
              if (e.key === 'Enter') submit();
            }}
          />
          <label className={styles.label} htmlFor="teacher-password">
            {t('পাসওয়ার্ড')}
          </label>
          <input
            id="teacher-password"
            className={styles.input}
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            autoComplete="current-password"
            placeholder="••••••••"
            onKeyDown={(e) => {
              if (e.key === 'Enter') submit();
            }}
          />
          <button className={styles.submit} disabled={busy} onClick={submit}>
            {busy ? t('লোড হচ্ছে…') : t('লগইন')}
          </button>
          {busy && <p className={styles.muted} style={{ marginTop: 8 }}>{t('প্রথমবার লগইনে একটু সময় লাগতে পারে — অনুগ্রহ করে অপেক্ষা করুন।')}</p>}
          <Link className={styles.back} href="/">
            {t('← প্রথম পাতায় ফিরুন')}
          </Link>
        </div>
      </div>
    </div>
  );
}

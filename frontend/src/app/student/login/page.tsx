'use client';

import { useEffect, useState } from 'react';
import InstitutionLogo from '@/components/InstitutionLogo';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { api } from '@/lib/api';
import { useLang } from '@/lib/i18n';
import { usePublicInfo } from '@/lib/usePublicInfo';
import { useInstitutionIdentity } from '@/lib/institutionIdentity';
import styles from './login.module.css';

// Student login — Student ID (uniqueId, e.g. QAP-0007) + the guardian's
// mobile number as the password. No OTP/SMS. If already logged in, go
// straight to the dashboard.
// WhatsApp-green theme (2026-12-07): visual only — the login logic,
// fields and auth behaviour are exactly as before.
export default function StudentLoginPage() {
  const router = useRouter();
  const { t } = useLang();
  const info = usePublicInfo();
  const identity = useInstitutionIdentity();
  // "QAP-" stays fixed as a prefix in the field; the student types only
  // the digits (e.g. 0007). The full hyphenated ID ("QAP-0007") is
  // composed at submit time — the backend expects that format.
  const [idDigits, setIdDigits] = useState('');
  // ID prefix is this institution's own (QAP on QAP's domain, the
  // customer institution's initials on its domain — from the API).
  const idPrefix =
    info?.idPrefix || identity.idPrefix || (identity.known && !identity.isCustomer ? 'QAP' : '');
  const [password, setPassword] = useState('');
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);

  // Session check runs in the background only: the form shows at once
  // instead of waiting behind a "loading" screen (on a cold start the
  // check can take ~15s, which looked like a stuck blank page).
  useEffect(() => {
    let cancelled = false;
    api.studentMe().then((r) => {
      if (cancelled) return;
      if (r.ok) router.replace('/student');
    });
    return () => {
      cancelled = true;
    };
  }, [router]);

  const submit = async () => {
    if (!idDigits || !password) {
      setErr(t('সব ঘর পূরণ করুন।'));
      return;
    }
    setBusy(true);
    setErr('');
    const r = await api.studentLogin({ uniqueId: `${idPrefix}-${idDigits}`, password });
    setBusy(false);
    if (!r.ok) {
      setErr(r.error);
      return;
    }
    router.replace('/student');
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
          <h1>{t('শিক্ষার্থী লগইন')}</h1>
          <p className={styles.muted}>{t('আপনার স্টুডেন্ট আইডি ও অভিভাবকের মোবাইল নম্বর দিয়ে লগইন করুন।')}</p>
          {err && <div className={styles.err}>{err}</div>}
          <label className={styles.label} htmlFor="student-unique-id">
            {t('স্টুডেন্ট আইডি')}
          </label>
          <div className={styles.idField}>
            <span className={styles.idPrefix} aria-hidden="true">
              {idPrefix}-
            </span>
            <input
              id="student-unique-id"
              className={styles.idInput}
              value={idDigits}
              // Digits only: pasting/typing "QAP-0007", "qap-0007" or
              // "QAP0007" keeps just the digits.
              onChange={(e) => setIdDigits(e.target.value.replace(/\D/g, ''))}
              inputMode="numeric"
              autoComplete="username"
              placeholder="0007"
              aria-label={t('স্টুডেন্ট আইডির নম্বর')}
              onKeyDown={(e) => {
                if (e.key === 'Enter') submit();
              }}
            />
          </div>
          <label className={styles.label} htmlFor="student-password">
            {t('পাসওয়ার্ড (অভিভাবকের মোবাইল নম্বর)')}
          </label>
          <input
            id="student-password"
            className={styles.input}
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            autoComplete="current-password"
            placeholder="01XXXXXXXXX"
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

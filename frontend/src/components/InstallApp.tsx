'use client';

import { useEffect, useState } from 'react';
import { useLang } from '@/lib/i18n';
import { usePublicInfo } from '@/lib/usePublicInfo';

// Minimal install UX (Bengali). Renders nothing unless the browser offers
// an install prompt (Android/Chrome) or the visitor is on iOS Safari.
// - beforeinstallprompt: show "অ্যাপ ইন্সটল করুন"; tapping calls prompt().
// - appinstalled: hide for good.
// - iOS Safari has no beforeinstallprompt: show the one-line
//   Share → Add to Home Screen hint (dismissible, remembered).
interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>;
}

const IOS_HINT_KEY = 'qap-ios-install-dismissed';

export default function InstallApp() {
  const { t } = useLang();
  const info = usePublicInfo();
  const [deferred, setDeferred] = useState<BeforeInstallPromptEvent | null>(null);
  const [installed, setInstalled] = useState(false);
  const [iosHint, setIosHint] = useState(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    // Already running as the installed app — nothing to offer.
    if (window.matchMedia('(display-mode: standalone)').matches || (window.navigator as any).standalone) {
      setInstalled(true);
      return;
    }
    const onBeforeInstall = (e: Event) => {
      e.preventDefault();
      setDeferred(e as BeforeInstallPromptEvent);
    };
    const onInstalled = () => {
      setInstalled(true);
      setDeferred(null);
    };
    window.addEventListener('beforeinstallprompt', onBeforeInstall);
    window.addEventListener('appinstalled', onInstalled);
    // iOS Safari: no beforeinstallprompt event exists.
    const ua = window.navigator.userAgent;
    const isIos = /iphone|ipad|ipod/i.test(ua) && !/crios|fxios/i.test(ua);
    if (isIos && !localStorage.getItem(IOS_HINT_KEY)) setIosHint(true);
    return () => {
      window.removeEventListener('beforeinstallprompt', onBeforeInstall);
      window.removeEventListener('appinstalled', onInstalled);
    };
  }, []);

  if (installed) return null;

  const install = async () => {
    if (!deferred || busy) return;
    setBusy(true);
    try {
      await deferred.prompt();
      await deferred.userChoice;
    } catch {
      /* prompt failed — keep the button so the user can retry */
    } finally {
      setDeferred(null);
      setBusy(false);
    }
  };

  if (deferred) {
    return (
      <div className="pwa-install-bar">
        <span>
          <b>{info?.isCustomerDomain ? t('অ্যাপ ইন্সটল করুন') : t('QAP অ্যাপ ইন্সটল করুন')}</b> — {t('হোম স্ক্রিন থেকে এক চাপেই খুলবে।')}
        </span>
        <button type="button" className="btn small" onClick={install} disabled={busy}>
          {busy ? t('অপেক্ষা করুন…') : t('অ্যাপ ইন্সটল করুন')}
        </button>
      </div>
    );
  }

  if (iosHint) {
    return (
      <div className="pwa-install-bar">
        <span>
          <b>{t('আইফোনে অ্যাপ হিসেবে ব্যবহার করুন:')}</b> {t('Share → Add to Home Screen চাপুন।')}
        </span>
        <button
          type="button"
          className="btn small secondary"
          aria-label={t('বন্ধ করুন')}
          onClick={() => {
            localStorage.setItem(IOS_HINT_KEY, '1');
            setIosHint(false);
          }}
        >
          ✕
        </button>
      </div>
    );
  }

  return null;
}

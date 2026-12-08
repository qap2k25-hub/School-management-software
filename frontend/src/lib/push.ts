// Web Push subscription helpers (student class-chat notifications).
// VAPID, via the service worker (/sw.js). Free — no Firebase, no SMS.
// The user must tap the enable button: Notification.requestPermission()
// only works from a user gesture, and the push subscription is created
// only after permission is granted.
import { api } from './api';

export type PushState = 'unsupported' | 'denied' | 'on' | 'off';

function urlBase64ToUint8Array(base64: string): Uint8Array {
  const padding = '='.repeat((4 - (base64.length % 4)) % 4);
  const b64 = (base64 + padding).replace(/-/g, '+').replace(/_/g, '/');
  const raw = window.atob(b64);
  const out = new Uint8Array(raw.length);
  for (let i = 0; i < raw.length; i++) out[i] = raw.charCodeAt(i);
  return out;
}

export function isPushSupported(): boolean {
  return (
    typeof window !== 'undefined' &&
    'serviceWorker' in navigator &&
    'PushManager' in window &&
    'Notification' in window
  );
}

export async function getPushState(): Promise<PushState> {
  if (!isPushSupported()) return 'unsupported';
  if (Notification.permission === 'denied') return 'denied';
  try {
    const reg = await navigator.serviceWorker.getRegistration();
    if (!reg) return 'off';
    const sub = await reg.pushManager.getSubscription();
    return sub ? 'on' : 'off';
  } catch {
    return 'off';
  }
}

export async function enablePush(): Promise<{ ok: boolean; error?: string }> {
  if (!isPushSupported()) {
    return { ok: false, error: 'এই ব্রাউজারে নোটিফিকেশন চালু করা যাবে না।' };
  }
  try {
    const reg = await navigator.serviceWorker.register('/sw.js');
    const permission = await Notification.requestPermission();
    if (permission !== 'granted') {
      return { ok: false, error: 'নোটিফিকেশনের অনুমতি দেননি — ব্রাউজারের সেটিংস থেকে অনুমতি দিলে আবার চেষ্টা করুন।' };
    }
    let sub = await reg.pushManager.getSubscription();
    if (!sub) {
      const keyRes = await api.vapidKey();
      if (!keyRes.ok) return { ok: false, error: keyRes.error };
      sub = await reg.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: urlBase64ToUint8Array(keyRes.data.publicKey),
      });
    }
    const r = await api.pushSubscribe(sub.toJSON());
    if (!r.ok) return { ok: false, error: r.error };
    return { ok: true };
  } catch {
    return { ok: false, error: 'নোটিফিকেশন চালু করা যায়নি — আবার চেষ্টা করুন।' };
  }
}

export async function disablePush(): Promise<{ ok: boolean; error?: string }> {
  try {
    const reg = await navigator.serviceWorker.getRegistration();
    const sub = await reg?.pushManager.getSubscription();
    if (sub) {
      await api.pushUnsubscribe(sub.endpoint);
      await sub.unsubscribe();
    }
    return { ok: true };
  } catch {
    return { ok: false, error: 'নোটিফিকেশন বন্ধ করা যায়নি।' };
  }
}

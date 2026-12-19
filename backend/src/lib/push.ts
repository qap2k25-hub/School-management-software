// Web Push (VAPID) for class-chat notifications — free, no Firebase
// project, no SMS, no per-message charge. VAPID keys live in the Setting
// table under key 'vapid' as JSON {publicKey, privateKey}, generated once
// on first use with a single atomic upsert — concurrent serverless
// instances can never store a mismatched pair. The private key never
// leaves the server; only the public key is served (GET /api/public/vapid-key).
import webpush from 'web-push';
import { prisma } from './prisma';
import { SETTING_KEYS } from './siteSettings';

const VAPID_SETTING_KEY = 'vapid';
// VAPID subject = institution email from Settings (DB).

export type VapidKeys = { publicKey: string; privateKey: string };

function parseKeys(value: string): VapidKeys | null {
  try {
    const parsed = JSON.parse(value) as VapidKeys;
    if (parsed && parsed.publicKey && parsed.privateKey) return parsed;
  } catch {
    /* not JSON or incomplete — regenerate below */
  }
  return null;
}

export async function getVapidKeys(): Promise<VapidKeys> {
  const row = await prisma.setting.findUnique({ where: { key: VAPID_SETTING_KEY } });
  const existing = row ? parseKeys(row.value) : null;
  if (existing) return existing;
  const generated = webpush.generateVAPIDKeys();
  const keys: VapidKeys = { publicKey: generated.publicKey, privateKey: generated.privateKey };
  await prisma.setting.upsert({
    where: { key: VAPID_SETTING_KEY },
    create: { key: VAPID_SETTING_KEY, value: JSON.stringify(keys) },
    update: { value: JSON.stringify(keys) },
  });
  // Re-read: if another instance raced us, the stored pair wins — and
  // it is still a matched pair, because each upsert writes both keys.
  const stored = await prisma.setting.findUnique({ where: { key: VAPID_SETTING_KEY } });
  return (stored ? parseKeys(stored.value) : null) || keys;
}

export async function getVapidPublicKey(): Promise<string> {
  return (await getVapidKeys()).publicKey;
}

export type PushTarget = { endpoint: string; keys: { p256dh: string; auth: string } };

export async function sendChatPush(
  targets: PushTarget[],
  payload: { title: string; body: string; url: string; icon?: string },
): Promise<void> {
  if (!targets.length) return;
  const keys = await getVapidKeys();
  const emailRow = await prisma.setting.findUnique({ where: { key: SETTING_KEYS.email } });
  // Notification icon = this institution's own logo (Settings); blank
  // leaves it to the service worker (QAP logo only on QAP's domain).
  const logoRow = payload.icon === undefined
    ? await prisma.setting.findUnique({ where: { key: SETTING_KEYS.logoImage } }).catch(() => null)
    : null;
  const icon = payload.icon ?? (logoRow ? logoRow.value.trim() : '');
  const subject = emailRow && emailRow.value.trim()
    ? 'mailto:' + emailRow.value.trim()
    : 'mailto:admin@example.com';
  webpush.setVapidDetails(subject, keys.publicKey, keys.privateKey);
  const results = await Promise.allSettled(
    targets.map((t) =>
      webpush.sendNotification(
        { endpoint: t.endpoint, keys: t.keys },
        JSON.stringify({ title: payload.title, body: payload.body, url: payload.url, icon }),
      ),
    ),
  );
  // Prune dead subscriptions (push service answers 410 Gone / 404 Not
  // Found) so we never keep pushing to browsers that unsubscribed or
  // wiped the site data.
  const dead: string[] = [];
  results.forEach((r, i) => {
    if (r.status === 'rejected') {
      const code = (r.reason as { statusCode?: number } | null)?.statusCode;
      if (code === 410 || code === 404) dead.push(targets[i].endpoint);
    }
  });
  if (dead.length) {
    await prisma.pushSubscription.deleteMany({ where: { endpoint: { in: dead } } });
  }
}

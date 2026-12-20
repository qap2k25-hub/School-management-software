// Owner panel (মালিকের প্যানেল, 2026-12-12) — Rakibul's SaaS control
// room with its OWN login system (lib/ownerAuth.ts): a SUPER_ADMIN
// session does NOT grant access here. Institution list,
// division/feature switches, packages, monthly rent + payment
// status, suspend/reactivate. Switches are STORED here in v1;
// enforcing them inside each institution's site comes with the later
// multi-tenant foundation.
import { Router } from 'express';
import { prisma } from '../lib/prisma';
import { hashPassword, verifyPassword } from '../lib/auth';
import {
  requireOwner, getOwnerUser, createOwnerSession, setOwnerCookie,
  clearOwnerCookie, deleteOwnerSession, deleteOtherOwnerSessions,
  type OwnerUser,
} from '../lib/ownerAuth';
import { s, intNum } from '../lib/helpers';
import { SETTING_KEYS } from '../lib/siteSettings';
import { ok, asyncHandler, rowParam } from './common';
import { parseDomains, INSTITUTION_TYPES, normalizeInstitutionType } from '../lib/institution';
import { provisionTenantDatabase } from '../lib/provision';
import { clientForDatabase } from '../lib/tenant';
import { seedDemoData, parseDivisionSwitches } from '../lib/demoSeed';

export const ownerRouter = Router();
const ownerOnly = requireOwner;

// ---------- Owner auth (separate login system) ----------
// First run: no OwnerAccount exists, /owner/login shows the setup
// form and Rakibul sets his own username+password once. There is no
// default/hardcoded password anywhere. Login lockout is DB-backed:
// 5 failed attempts lock the account for 15 minutes; the error is
// generic (no user enumeration).
const MAX_FAILED = 5;
const LOCK_MS = 15 * 60 * 1000;

ownerRouter.get('/api/owner/auth/status', asyncHandler(async (req, res) => {
  const count = await prisma.ownerAccount.count();
  const owner = count > 0 ? await getOwnerUser(req) : null;
  res.json(ok({ setupNeeded: count === 0, owner }));
}));

ownerRouter.post('/api/owner/auth/setup', asyncHandler(async (req, res) => {
  const count = await prisma.ownerAccount.count();
  if (count > 0) throw new Error('মালিক অ্যাকাউন্ট ইতিমধ্যে তৈরি করা হয়েছে। লগইন করুন।');
  const body = (req.body || {}) as Record<string, unknown>;
  const username = s(body.username).toLowerCase();
  const password = typeof body.password === 'string' ? body.password : '';
  if (username.length < 3) throw new Error('ইউজারনেম কমপক্ষে ৩ অক্ষরের হতে হবে।');
  if (password.length < 8) throw new Error('পাসওয়ার্ড কমপক্ষে ৮ অক্ষরের হতে হবে।');
  const account = await prisma.ownerAccount.create({
    data: { username, passwordHash: await hashPassword(password) },
  });
  const token = await createOwnerSession(account.id);
  setOwnerCookie(res, token);
  res.json(ok({ owner: { id: account.id, username: account.username } }));
}));

ownerRouter.post('/api/owner/auth/login', asyncHandler(async (req, res) => {
  const body = (req.body || {}) as Record<string, unknown>;
  const username = s(body.username).toLowerCase();
  const password = typeof body.password === 'string' ? body.password : '';
  const generic = 'ইউজারনেম বা পাসওয়ার্ড ভুল।';
  const account = username
    ? await prisma.ownerAccount.findUnique({ where: { username } })
    : null;
  if (!account) throw new Error(generic);
  if (account.lockedUntil && account.lockedUntil.getTime() > Date.now()) {
    throw new Error('অনেকবার ভুল চেষ্টা হয়েছে। ১৫ মিনিট পর আবার চেষ্টা করুন।');
  }
  const valid = await verifyPassword(password, account.passwordHash);
  if (!valid) {
    const failed = account.failedCount + 1;
    await prisma.ownerAccount.update({
      where: { id: account.id },
      data: failed >= MAX_FAILED
        ? { failedCount: 0, lockedUntil: new Date(Date.now() + LOCK_MS) }
        : { failedCount: failed },
    });
    throw new Error(generic);
  }
  await prisma.ownerAccount.update({
    where: { id: account.id },
    data: { failedCount: 0, lockedUntil: null },
  });
  const token = await createOwnerSession(account.id);
  setOwnerCookie(res, token);
  res.json(ok({ owner: { id: account.id, username: account.username } }));
}));

ownerRouter.post('/api/owner/auth/logout', asyncHandler(async (req, res) => {
  await deleteOwnerSession(req);
  clearOwnerCookie(res);
  res.json(ok({ loggedOut: true }));
}));

ownerRouter.get('/api/owner/auth/me', ownerOnly, asyncHandler(async (req, res) => {
  const owner = (req as unknown as { owner: OwnerUser }).owner;
  res.json(ok({ owner }));
}));

ownerRouter.post('/api/owner/auth/change-password', ownerOnly, asyncHandler(async (req, res) => {
  const owner = (req as unknown as { owner: OwnerUser }).owner;
  const body = (req.body || {}) as Record<string, unknown>;
  const current = typeof body.currentPassword === 'string' ? body.currentPassword : '';
  const next = typeof body.newPassword === 'string' ? body.newPassword : '';
  if (next.length < 8) throw new Error('নতুন পাসওয়ার্ড কমপক্ষে ৮ অক্ষরের হতে হবে।');
  const account = await prisma.ownerAccount.findUnique({ where: { id: owner.id } });
  if (!account) throw new Error('মালিক অ্যাকাউন্ট পাওয়া যায়নি।');
  const valid = await verifyPassword(current, account.passwordHash);
  if (!valid) throw new Error('বর্তমান পাসওয়ার্ড ভুল।');
  await prisma.ownerAccount.update({
    where: { id: account.id },
    data: { passwordHash: await hashPassword(next), failedCount: 0, lockedUntil: null },
  });
  // Changing the password invalidates every other owner session.
  await deleteOtherOwnerSessions(req, account.id);
  res.json(ok({ changed: true }));
}));

export const DIVISION_KEYS = ['coaching', 'madrasa', 'quran', 'computer'] as const;
export const FEATURE_KEYS = ['attendance', 'result', 'chat', 'sheet', 'onlineAdmission', 'sms'] as const;
const CORE_DIVISIONS = ['madrasa', 'school', 'kindergarten'];
const PACKAGES = ['basic', 'premium', 'custom'];
// Homepage design templates assignable per institution (2026-12-14).
const HOMEPAGE_TEMPLATES = ['classic', 'green-gold'];

type SwitchMap = Record<string, boolean>;

function parseSwitches(raw: string, keys: readonly string[], defaults: SwitchMap): SwitchMap {
  let parsed: Record<string, unknown> = {};
  try {
    parsed = JSON.parse(raw || '{}') as Record<string, unknown>;
  } catch {
    parsed = {};
  }
  const out: SwitchMap = {};
  for (const k of keys) out[k] = typeof parsed[k] === 'boolean' ? (parsed[k] as boolean) : !!defaults[k];
  return out;
}

const divisionDefaults: SwitchMap = { coaching: false, madrasa: true, quran: false, computer: false };
// Structure defaults by institution type (Rakibul, 2026-12-20):
// Salafi/Qawmi starts with madrasa+quran on, coaching+computer off,
// green-gold template; Alia/coaching/cadet keeps the defaults above.
const salafiDivisionDefaults: SwitchMap = { coaching: false, madrasa: true, quran: true, computer: false };
const featureDefaults: SwitchMap = {
  attendance: true, result: true, chat: false, sheet: true, onlineAdmission: true, sms: false,
};

// Current month in Asia/Dhaka as 'YYYY-MM'.
export function dhakaMonth(d = new Date()): string {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Dhaka', year: 'numeric', month: '2-digit',
  }).formatToParts(d);
  const y = parts.find((p) => p.type === 'year')?.value || '2026';
  const m = parts.find((p) => p.type === 'month')?.value || '01';
  return `${y}-${m}`;
}

function shiftMonth(ym: string, delta: number): string {
  const [y, m] = ym.split('-').map((n) => parseInt(n, 10));
  const total = y * 12 + (m - 1) + delta;
  const ny = Math.floor(total / 12);
  const nm = (total % 12) + 1;
  return `${ny}-${String(nm).padStart(2, '0')}`;
}

function validMonth(v: unknown): string {
  const m = s(v);
  return /^\d{4}-\d{2}$/.test(m) ? m : dhakaMonth();
}

// First owner API call seeds QAP itself as the own institution
// (all 4 divisions on, rent 0). No demo/customer rows are created —
// Rakibul adds real institutions himself from the panel.
async function ensureSeed(): Promise<void> {
  const count = await prisma.institution.count();
  if (count > 0) return;
  // Own institution's name comes from Settings (DB), not code.
  const nameRow = await prisma.setting.findUnique({ where: { key: SETTING_KEYS.instituteName } });
  await prisma.institution.create({
    data: {
      name: nameRow ? s(nameRow.value) : '',
      domain: 'questacademypabna.vercel.app',
      coreDivision: 'madrasa',
      type: 'alia_coaching_cadet',
      divisions: JSON.stringify({ coaching: true, madrasa: true, quran: true, computer: true }),
      features: JSON.stringify({
        attendance: true, result: true, chat: true, sheet: true, onlineAdmission: true, sms: true,
      }),
      package: 'custom',
      monthlyRent: 0,
      isOwn: true,
      status: 'active',
    },
  });
}

type InstitutionRow = {
  id: number; name: string; domain: string; coreDivision: string; homepageTemplate: string; type?: string;
  divisions: string; features: string; package: string; monthlyRent: number;
  isOwn: boolean; status: string; createdAt: Date; updatedAt: Date; databaseUrl?: string;
};
type PaymentRow = {
  id: number; institutionId: number; month: string; amount: number;
  paidAt: Date | null; note: string;
};

function institutionOut(inst: InstitutionRow, payment?: PaymentRow | null) {
  return {
    id: inst.id,
    name: inst.name,
    domain: inst.domain,
    coreDivision: inst.coreDivision,
    homepageTemplate: HOMEPAGE_TEMPLATES.includes(inst.homepageTemplate) ? inst.homepageTemplate : 'classic',
    type: normalizeInstitutionType(inst.type),
    divisions: parseSwitches(inst.divisions, DIVISION_KEYS, divisionDefaults),
    features: parseSwitches(inst.features, FEATURE_KEYS, featureDefaults),
    package: inst.package,
    monthlyRent: inst.monthlyRent,
    isOwn: inst.isOwn,
    status: inst.status,
    // Only whether its own database is provisioned — the
    // connection string itself never leaves the server.
    databaseProvisioned: !!inst.databaseUrl,
    createdAt: inst.createdAt,
    // This month's payment state (null = no record yet = বাকি for rent>0).
    payment: payment
      ? { month: payment.month, amount: payment.amount, paid: !!payment.paidAt, paidAt: payment.paidAt, note: payment.note }
      : null,
  };
}

async function listWithPayments(month: string) {
  const institutions = await prisma.institution.findMany({ orderBy: [{ isOwn: 'desc' }, { id: 'asc' }] });
  const payments = await prisma.institutionPayment.findMany({ where: { month } });
  const byInst = new Map<number, PaymentRow>();
  for (const p of payments as PaymentRow[]) byInst.set(p.institutionId, p);
  return (institutions as InstitutionRow[]).map((i) => institutionOut(i, byInst.get(i.id) || null));
}

ownerRouter.get('/api/owner/summary', ownerOnly, asyncHandler(async (_req, res) => {
  await ensureSeed();
  const month = dhakaMonth();
  const list = await listWithPayments(month);
  const customers = list.filter((i) => !i.isOwn);
  const income = customers.reduce((sum, i) => sum + (i.payment?.paid ? i.payment.amount : 0), 0);
  const dueList = customers.filter((i) => i.monthlyRent > 0 && !i.payment?.paid);
  const dues = dueList.reduce((sum, i) => sum + i.monthlyRent, 0);

  // Last 6 months of collected rent for the chart.
  const months: string[] = [];
  for (let d = 5; d >= 0; d--) months.push(shiftMonth(month, -d));
  const past = await prisma.institutionPayment.findMany({ where: { month: { in: months } } });
  const last6 = months.map((m) => ({
    month: m,
    income: (past as PaymentRow[])
      .filter((p) => p.month === m && p.paidAt)
      .reduce((sum, p) => sum + p.amount, 0),
  }));

  res.json(ok({
    month,
    totalInstitutions: list.length,
    activeInstitutions: list.filter((i) => i.status === 'active').length,
    suspendedInstitutions: list.filter((i) => i.status === 'suspended').length,
    incomeThisMonth: income,
    duesThisMonth: dues,
    duesCount: dueList.length,
    last6Months: last6,
    paymentStatus: list,
  }));
}));

ownerRouter.get('/api/owner/institutions', ownerOnly, asyncHandler(async (req, res) => {
  await ensureSeed();
  res.json(ok(await listWithPayments(validMonth(req.query.month))));
}));


// Domain is stored normalized (lowercase, no www./protocol/port) so
// host matching is exact; one domain can belong to one institution.
// Comma-separated list allowed (2026-12-20): first = primary domain,
// rest = aliases (old vercel.app address after buying a domain).
async function checkedDomain(raw: unknown, exceptId?: number): Promise<string> {
  const domains = parseDomains(s(raw));
  if (!domains.length) return '';
  const rows = await prisma.institution.findMany();
  const clash = rows.find(
    (r) => r.id !== exceptId && r.domain && parseDomains(r.domain).some((d) => domains.includes(d)),
  );
  if (clash) throw new Error('এই ডোমেইন অন্য প্রতিষ্ঠানে দেওয়া আছে।');
  return domains.join(',');
}

ownerRouter.post('/api/owner/institutions', ownerOnly, asyncHandler(async (req, res) => {
  await ensureSeed();
  const body = (req.body || {}) as Record<string, unknown>;
  const name = s(body.name);
  if (!name) throw new Error('প্রতিষ্ঠানের নাম দিন।');
  const coreDivision = CORE_DIVISIONS.includes(s(body.coreDivision)) ? s(body.coreDivision) : 'madrasa';
  const pkg = PACKAGES.includes(s(body.package)) ? s(body.package) : 'basic';
  if (body.type !== undefined && !INSTITUTION_TYPES.includes(s(body.type) as never)) {
    throw new Error('সঠিক প্রতিষ্ঠানের ধরন দিন (salafi_qawmi / alia_coaching_cadet)।');
  }
  const type = normalizeInstitutionType(body.type);
  let homepageTemplate = type === 'salafi_qawmi' ? 'green-gold' : 'classic';
  if (body.homepageTemplate !== undefined) {
    if (!HOMEPAGE_TEMPLATES.includes(s(body.homepageTemplate))) {
      throw new Error('সঠিক হোমপেজ টেমপ্লেট দিন (classic / green-gold)।');
    }
    homepageTemplate = s(body.homepageTemplate);
  }
  const created = await prisma.institution.create({
    data: {
      name,
      domain: await checkedDomain(body.domain),
      coreDivision,
      homepageTemplate,
      type,
      divisions: JSON.stringify({ ...(type === 'salafi_qawmi' ? salafiDivisionDefaults : divisionDefaults) }),
      features: JSON.stringify({ ...featureDefaults }),
      package: pkg,
      monthlyRent: Math.max(0, intNum(body.monthlyRent)),
      isOwn: false,
      status: 'active',
    },
  });
  res.json(ok(institutionOut(created as InstitutionRow, null)));
}));

ownerRouter.get('/api/owner/institutions/:id', ownerOnly, asyncHandler(async (req, res) => {
  await ensureSeed();
  const id = rowParam(req);
  const inst = await prisma.institution.findUnique({ where: { id } });
  if (!inst) throw new Error('প্রতিষ্ঠান পাওয়া যায়নি।');
  const month = validMonth(req.query.month);
  const payment = await prisma.institutionPayment.findUnique({
    where: { institutionId_month: { institutionId: id, month } },
  });
  res.json(ok(institutionOut(inst as InstitutionRow, (payment as PaymentRow | null) || null)));
}));

ownerRouter.patch('/api/owner/institutions/:id', ownerOnly, asyncHandler(async (req, res) => {
  await ensureSeed();
  const id = rowParam(req);
  const inst = await prisma.institution.findUnique({ where: { id } });
  if (!inst) throw new Error('প্রতিষ্ঠান পাওয়া যায়নি।');
  const body = (req.body || {}) as Record<string, unknown>;
  const data: Record<string, unknown> = {};

  if (body.name !== undefined) {
    const name = s(body.name);
    if (!name) throw new Error('প্রতিষ্ঠানের নাম দিন।');
    data.name = name;
  }
  if (body.domain !== undefined) data.domain = await checkedDomain(body.domain, id);
  if (body.coreDivision !== undefined && CORE_DIVISIONS.includes(s(body.coreDivision))) {
    data.coreDivision = s(body.coreDivision);
  }
  if (body.package !== undefined && PACKAGES.includes(s(body.package))) data.package = s(body.package);
  if (body.type !== undefined) {
    if (!INSTITUTION_TYPES.includes(s(body.type) as never)) {
      throw new Error('সঠিক প্রতিষ্ঠানের ধরন দিন (salafi_qawmi / alia_coaching_cadet)।');
    }
    data.type = s(body.type);
  }
  if (body.homepageTemplate !== undefined) {
    if (!HOMEPAGE_TEMPLATES.includes(s(body.homepageTemplate))) {
      throw new Error('সঠিক হোমপেজ টেমপ্লেট দিন (classic / green-gold)।');
    }
    data.homepageTemplate = s(body.homepageTemplate);
  }
  if (body.monthlyRent !== undefined) data.monthlyRent = Math.max(0, intNum(body.monthlyRent));
  if (body.divisions !== undefined && body.divisions && typeof body.divisions === 'object') {
    const current = parseSwitches(inst.divisions, DIVISION_KEYS, divisionDefaults);
    const incoming = body.divisions as Record<string, unknown>;
    for (const k of DIVISION_KEYS) if (typeof incoming[k] === 'boolean') current[k] = incoming[k] as boolean;
    data.divisions = JSON.stringify(current);
  }
  if (body.features !== undefined && body.features && typeof body.features === 'object') {
    const current = parseSwitches(inst.features, FEATURE_KEYS, featureDefaults);
    const incoming = body.features as Record<string, unknown>;
    for (const k of FEATURE_KEYS) if (typeof incoming[k] === 'boolean') current[k] = incoming[k] as boolean;
    data.features = JSON.stringify(current);
  }
  if (body.status !== undefined) {
    const status = s(body.status);
    if (status !== 'active' && status !== 'suspended') throw new Error('সঠিক অবস্থা দিন।');
    if (inst.isOwn && status === 'suspended') throw new Error('নিজের প্রতিষ্ঠান বন্ধ করা যাবে না।');
    data.status = status;
  }

  const updated = await prisma.institution.update({ where: { id }, data });
  // Keep the tenant database's own Institution row in sync (best effort).
  if (data.type !== undefined && inst.databaseUrl) {
    await clientForDatabase(inst.databaseUrl).institution
      .updateMany({ data: { type: data.type as string } })
      .catch(() => undefined);
  }
  const month = dhakaMonth();
  const payment = await prisma.institutionPayment.findUnique({
    where: { institutionId_month: { institutionId: id, month } },
  });
  res.json(ok(institutionOut(updated as InstitutionRow, (payment as PaymentRow | null) || null)));
}));

// Mark a month's rent paid / unpaid. Amount defaults to the
// institution's monthly rent when marking paid.
ownerRouter.post('/api/owner/institutions/:id/payment', ownerOnly, asyncHandler(async (req, res) => {
  await ensureSeed();
  const id = rowParam(req);
  const inst = await prisma.institution.findUnique({ where: { id } });
  if (!inst) throw new Error('প্রতিষ্ঠান পাওয়া যায়নি।');
  const body = (req.body || {}) as Record<string, unknown>;
  const month = validMonth(body.month);
  const paid = body.paid === true;
  const amount = body.amount !== undefined ? Math.max(0, intNum(body.amount)) : inst.monthlyRent;
  const payment = await prisma.institutionPayment.upsert({
    where: { institutionId_month: { institutionId: id, month } },
    create: { institutionId: id, month, amount, paidAt: paid ? new Date() : null, note: s(body.note) },
    update: { amount, paidAt: paid ? new Date() : null, note: s(body.note) },
  });
  res.json(ok(institutionOut(inst as InstitutionRow, payment as PaymentRow)));
}));

ownerRouter.get('/api/owner/payments', ownerOnly, asyncHandler(async (req, res) => {
  await ensureSeed();
  const month = validMonth(req.query.month);
  const list = await listWithPayments(month);
  const customers = list.filter((i) => !i.isOwn);
  res.json(ok({
    month,
    institutions: customers,
    collected: customers.reduce((sum, i) => sum + (i.payment?.paid ? i.payment.amount : 0), 0),
    dues: customers
      .filter((i) => i.monthlyRent > 0 && !i.payment?.paid)
      .reduce((sum, i) => sum + i.monthlyRent, 0),
  }));
}));


// Provision this institution's OWN database (2026-12-19). Owner
// supplies the tenant connection string (separate Neon project per
// institution recommended) and the first admin login. Schema is
// created if the database is empty; the URL is stored in the
// central catalog and never returned by any API.
ownerRouter.post('/api/owner/institutions/:id/provision-database', ownerOnly, asyncHandler(async (req, res) => {
  await ensureSeed();
  const id = rowParam(req);
  const inst = await prisma.institution.findUnique({ where: { id } });
  if (!inst) throw new Error('প্রতিষ্ঠান পাওয়া যায়নি।');
  if (inst.isOwn) throw new Error('নিজের প্রতিষ্ঠানের ডেটাবেস আলাদা করা যাবে না।');
  const body = (req.body || {}) as Record<string, unknown>;
  const databaseUrl = typeof body.databaseUrl === 'string' ? body.databaseUrl.trim() : '';
  const adminUsername = s(body.adminUsername).toLowerCase();
  const adminPassword = typeof body.adminPassword === 'string' ? body.adminPassword : '';
  if (!databaseUrl) throw new Error('ডেটাবেসের ঠিকানা (connection string) দিন।');
  if (adminUsername.length < 3) throw new Error('অ্যাডমিন ইউজারনেম কমপক্ষে ৩ অক্ষরের হতে হবে।');
  if (adminPassword.length < 8) throw new Error('অ্যাডমিন পাসওয়ার্ড কমপক্ষে ৮ অক্ষরের হতে হবে।');
  const result = await provisionTenantDatabase({
    databaseUrl,
    institutionName: inst.name,
    domain: inst.domain,
    coreDivision: inst.coreDivision,
    homepageTemplate: inst.homepageTemplate,
    type: normalizeInstitutionType((inst as InstitutionRow).type),
    divisions: inst.divisions,
    features: inst.features,
    adminName: s(body.adminName),
    adminUsername,
    adminPassword,
  });
  const updated = await prisma.institution.update({
    where: { id },
    data: { databaseUrl },
  });
  const month = dhakaMonth();
  const payment = await prisma.institutionPayment.findUnique({
    where: { institutionId_month: { institutionId: id, month } },
  });
  res.json(ok({
    ...institutionOut(updated as InstitutionRow, (payment as PaymentRow | null) || null),
    createdSchema: result.createdSchema,
    demoSeed: result.demoSeed,
    demoSeedError: result.demoSeedError,
  }));
}));

// Seed demo data into an already-provisioned institution (2026-12-19).
// New institutions get demo data automatically at provisioning; this
// button covers institutions provisioned before that (Madrasah
// Ihyaus Sunnah) and retries after a seed failure. Fill-only-where-
// blank (lib/demoSeed.ts): real data the institution already entered
// is never overwritten or deleted.
ownerRouter.post('/api/owner/institutions/:id/seed-demo', ownerOnly, asyncHandler(async (req, res) => {
  await ensureSeed();
  const id = rowParam(req);
  const inst = await prisma.institution.findUnique({ where: { id } });
  if (!inst) throw new Error('প্রতিষ্ঠান পাওয়া যায়নি।');
  if (inst.isOwn) throw new Error('নিজের প্রতিষ্ঠানে ডেমো ডেটা বসানো যাবে না।');
  if (!inst.databaseUrl) throw new Error('আগে এই প্রতিষ্ঠানের আলাদা ডেটাবেস চালু করুন।');
  const summary = await seedDemoData(clientForDatabase(inst.databaseUrl), {
    institutionName: inst.name,
    coreDivision: inst.coreDivision,
    divisions: parseDivisionSwitches(inst.divisions),
    type: normalizeInstitutionType((inst as InstitutionRow).type),
  });
  res.json(ok({ demoSeed: summary }));
}));

// Institution admin accounts + password reset (2026-12-20).
// Rakibul (owner) can reset a customer institution admin's forgotten
// password from the owner panel. Owner-login guarded; the new
// password is only bcrypt-hashed into that institution's OWN
// database (tenant DB when provisioned, central otherwise) — it is
// never logged or returned. Existing sessions of that admin are
// deleted so the old login stops working everywhere.
async function institutionAdminClient(inst: InstitutionRow) {
  return inst.databaseUrl ? clientForDatabase(inst.databaseUrl) : prisma;
}

function adminWhere(inst: InstitutionRow) {
  // Tenant DB: every User row belongs to that institution.
  // Central DB: own institution admins have institutionId null,
  // a not-yet-provisioned customer's admins carry its id.
  if (inst.databaseUrl) return { role: { in: ['SUPER_ADMIN', 'ADMIN'] } };
  return {
    role: { in: ['SUPER_ADMIN', 'ADMIN'] },
    institutionId: inst.isOwn ? null : inst.id,
  };
}

ownerRouter.get('/api/owner/institutions/:id/admins', ownerOnly, asyncHandler(async (req, res) => {
  await ensureSeed();
  const id = rowParam(req);
  const inst = await prisma.institution.findUnique({ where: { id } });
  if (!inst) throw new Error('প্রতিষ্ঠান পাওয়া যায়নি।');
  const client = await institutionAdminClient(inst as InstitutionRow);
  const admins = await client.user.findMany({
    where: adminWhere(inst as InstitutionRow),
    select: { id: true, name: true, username: true, role: true, active: true },
    orderBy: [{ role: 'asc' }, { username: 'asc' }],
  });
  res.json(ok({ admins }));
}));

ownerRouter.post('/api/owner/institutions/:id/admins/reset-password', ownerOnly, asyncHandler(async (req, res) => {
  await ensureSeed();
  const id = rowParam(req);
  const inst = await prisma.institution.findUnique({ where: { id } });
  if (!inst) throw new Error('প্রতিষ্ঠান পাওয়া যায়নি।');
  const body = (req.body || {}) as Record<string, unknown>;
  const username = s(body.username).toLowerCase();
  const newPassword = typeof body.newPassword === 'string' ? body.newPassword : '';
  if (!username) throw new Error('অ্যাডমিন ইউজারনেম বেছে নিন।');
  if (newPassword.length < 8) throw new Error('নতুন পাসওয়ার্ড কমপক্ষে ৮ অক্ষরের হতে হবে।');
  const client = await institutionAdminClient(inst as InstitutionRow);
  const admin = await client.user.findFirst({
    where: { ...adminWhere(inst as InstitutionRow), username },
    select: { id: true, username: true },
  });
  if (!admin) throw new Error('এই প্রতিষ্ঠানে এই ইউজারনেমের অ্যাডমিন পাওয়া যায়নি।');
  await client.user.update({
    where: { id: admin.id },
    data: { passwordHash: await hashPassword(newPassword), active: true },
  });
  await client.session.deleteMany({ where: { userId: admin.id } });
  const owner = (req as unknown as { owner: OwnerUser }).owner;
  // Audit line only — never the password or its hash.
  console.log(`[owner] admin password reset institution=${id} admin=${admin.username} byOwner=${owner.username} at=${new Date().toISOString()}`);
  res.json(ok({ reset: true, username: admin.username }));
}));

// Auth routes — setup, login/logout, session status, user management.
// Public: /api/auth/status, /api/auth/setup, /api/auth/login.
// The rest require a session (see requireAuth / requireRole in lib/auth).
import { Router } from 'express';
import { prisma } from '../lib/prisma';
import { asyncHandler, ok, rowParam } from './common';
import { s } from '../lib/helpers';
import { resolveInstitution, isCustomerInstitution } from '../lib/institution';
import {
  hashPassword, verifyPassword, createSession, setSessionCookie,
  clearSessionCookie, deleteSession, getSessionUser, requireAuth,
  requireRole, userOut,
} from '../lib/auth';

export const authRouter = Router();

// One call gives the login page everything it needs: whether first-run
// setup is required AND who is already logged in. The two queries run in
// parallel inside a single serverless invocation, so a cold start (Neon
// waking from scale-to-zero) is paid only once instead of once per call —
// the login page used to wait for /me and then /status sequentially.
authRouter.get('/api/auth/status', asyncHandler(async (req, res) => {
  const [count, user] = await Promise.all([prisma.user.count(), getSessionUser(req)]);
  res.json(ok({ setupNeeded: count === 0, user: user ? userOut(user) : null }));
}));

authRouter.post('/api/auth/setup', asyncHandler(async (req, res) => {
  const existing = await prisma.user.count();
  if (existing > 0) {
    res.status(403).json({ ok: false, error: 'সেটআপ ইতিমধ্যে সম্পন্ন হয়েছে।' });
    return;
  }
  const d = req.body || {};
  const name = s(d.name);
  const username = s(d.username).toLowerCase();
  const password = s(d.password);
  if (!name) throw new Error('নাম দিন।');
  if (username.length < 3) throw new Error('ইউজারনেম কমপক্ষে ৩ অক্ষরের হতে হবে।');
  if (password.length < 6) throw new Error('পাসওয়ার্ড কমপক্ষে ৬ অক্ষরের হতে হবে।');
  const user = await prisma.user.create({
    data: { name, username, passwordHash: await hashPassword(password), role: 'SUPER_ADMIN', active: true },
  });
  const token = await createSession(user.id);
  setSessionCookie(res, token);
  res.json(ok({ user: userOut(user) }));
}));

authRouter.post('/api/auth/login', asyncHandler(async (req, res) => {
  const d = req.body || {};
  const username = s(d.username).toLowerCase();
  const password = s(d.password);
  const user = await prisma.user.findUnique({ where: { username } });
  if (!user || !user.active || !(await verifyPassword(password, user.passwordHash))) {
    res.status(401).json({ ok: false, error: 'ভুল ইউজারনেম বা পাসওয়ার্ড।' });
    return;
  }
  // Domain binding: on a customer institution's domain only that
  // institution's admin may log in; QAP admins (institutionId null)
  // keep working on the QAP/default domain exactly as before.
  const inst = await resolveInstitution(req);
  // With its own database, the user row came from that institution's
  // database already — that IS the binding. Without one, fall back
  // to the institutionId check on the central database.
  if (isCustomerInstitution(inst) && !inst!.databaseUrl && user.institutionId !== inst!.id) {
    res.status(403).json({ ok: false, error: 'এই ডোমেইনে এই অ্যাকাউন্ট দিয়ে লগইন করা যাবে না।' });
    return;
  }
  if (!isCustomerInstitution(inst) && user.institutionId != null && inst && user.institutionId !== inst.id) {
    res.status(403).json({ ok: false, error: 'এই ডোমেইনে এই অ্যাকাউন্ট দিয়ে লগইন করা যাবে না।' });
    return;
  }
  const token = await createSession(user.id);
  setSessionCookie(res, token);
  res.json(ok({ user: userOut(user) }));
}));

authRouter.post('/api/auth/logout', requireAuth, asyncHandler(async (req, res) => {
  await deleteSession(req);
  clearSessionCookie(res);
  res.json(ok({ ok: true }));
}));

authRouter.get('/api/auth/me', requireAuth, asyncHandler(async (req, res) => {
  const user = await getSessionUser(req);
  if (!user) {
    res.status(401).json({ ok: false, error: 'লগইন করুন।' });
    return;
  }
  res.json(ok({ user: userOut(user) }));
}));

authRouter.get('/api/auth/users', requireRole('SUPER_ADMIN'), asyncHandler(async (_req, res) => {
  const users = await prisma.user.findMany({ orderBy: { id: 'desc' } });
  res.json(ok(users.map((u) => userOut(u))));
}));

authRouter.post('/api/auth/users', requireRole('SUPER_ADMIN'), asyncHandler(async (req, res) => {
  const d = req.body || {};
  const name = s(d.name);
  const username = s(d.username).toLowerCase();
  const password = s(d.password);
  if (!name) throw new Error('নাম দিন।');
  if (username.length < 3) throw new Error('ইউজারনেম কমপক্ষে ৩ অক্ষরের হতে হবে।');
  if (password.length < 6) throw new Error('পাসওয়ার্ড কমপক্ষে ৬ অক্ষরের হতে হবে।');
  const taken = await prisma.user.findUnique({ where: { username } });
  if (taken) throw new Error('এই ইউজারনেম ইতিমধ্যে ব্যবহৃত হচ্ছে।');
  const user = await prisma.user.create({
    data: { name, username, passwordHash: await hashPassword(password), role: 'ADMIN', active: true },
  });
  res.json(ok({ user: userOut(user) }));
}));

authRouter.patch('/api/auth/users/:id', requireRole('SUPER_ADMIN'), asyncHandler(async (req, res) => {
  const id = rowParam(req);
  const d = req.body || {};
  const me = (req as unknown as { user?: { id: number } }).user;
  if (d.active === false && me && me.id === id) {
    res.status(403).json({ ok: false, error: 'নিজের অ্যাকাউন্ট বন্ধ করা যাবে না।' });
    return;
  }
  const data: { active?: boolean; passwordHash?: string } = {};
  if (typeof d.active === 'boolean') data.active = d.active;
  if (d.password !== undefined && d.password !== null && s(d.password) !== '') {
    if (s(d.password).length < 6) throw new Error('পাসওয়ার্ড কমপক্ষে ৬ অক্ষরের হতে হবে।');
    data.passwordHash = await hashPassword(s(d.password));
  }
  const user = await prisma.user.update({ where: { id }, data });
  res.json(ok({ user: userOut(user) }));
}));

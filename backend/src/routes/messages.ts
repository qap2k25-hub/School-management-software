// Visitor messages (admin inbox) — list / mark read-replied / delete.
// SUPER_ADMIN or ADMIN only (the global /api guard already requires login).
// The public submit endpoint lives in public.ts (POST /api/public/messages).
import { Router } from 'express';
import { prisma } from '../lib/prisma';
import { asyncHandler, ok, rowParam } from './common';
import { s } from '../lib/helpers';
import { requireRole } from '../lib/auth';

export const messagesRouter = Router();

const messageOut = (m: {
  id: number; name: string; phone: string; message: string;
  read: boolean; replied: boolean; createdAt: Date;
}) => ({
  id: m.id, name: s(m.name), phone: s(m.phone), message: s(m.message),
  read: !!m.read, replied: !!m.replied, createdAt: m.createdAt.toISOString(),
});

const guard = requireRole('SUPER_ADMIN', 'ADMIN');

messagesRouter.get('/api/messages', guard, asyncHandler(async (_req, res) => {
  const list = await prisma.message.findMany({ orderBy: { createdAt: 'desc' } });
  res.json(ok(list.map(messageOut)));
}));

messagesRouter.patch('/api/messages/:id', guard, asyncHandler(async (req, res) => {
  const id = rowParam(req);
  const d = req.body || {};
  const cur = await prisma.message.findUnique({ where: { id } });
  if (!cur) throw new Error('মেসেজ পাওয়া যায়নি।');
  const patch: Record<string, boolean> = {};
  if (d.read !== undefined) patch.read = !!d.read;
  if (d.replied !== undefined) patch.replied = !!d.replied;
  const updated = await prisma.message.update({ where: { id }, data: patch });
  res.json(ok(messageOut(updated)));
}));

messagesRouter.delete('/api/messages/:id', guard, asyncHandler(async (req, res) => {
  const id = rowParam(req);
  await prisma.message.delete({ where: { id } });
  res.json(ok({ deleted: true }));
}));

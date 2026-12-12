// Owner-panel auth (মালিকের প্যানেল, 2026-12-12) — its OWN login
// system, fully separate from admin (qap_session), student and
// teacher sessions. A SUPER_ADMIN session does NOT grant owner
// access. Sessions are opaque random tokens; only the sha256 digest
// is stored (same pattern as lib/auth.ts). Cookie: qap_owner_session.
import crypto from 'crypto';
import type { Request, Response, NextFunction, RequestHandler } from 'express';
import { prisma } from './prisma';
import { s } from './helpers';

export const OWNER_COOKIE = 'qap_owner_session';
export const OWNER_SESSION_TTL_MS = 7 * 24 * 60 * 60 * 1000; // 7 days

function hashToken(token: string): string {
  return crypto.createHash('sha256').update(token).digest('hex');
}

export async function createOwnerSession(ownerId: number): Promise<string> {
  const token = crypto.randomBytes(32).toString('hex');
  await prisma.ownerSession.create({
    data: {
      tokenHash: hashToken(token),
      ownerId,
      expiresAt: new Date(Date.now() + OWNER_SESSION_TTL_MS),
    },
  });
  return token;
}

function cookieAttributes(maxAgeSeconds: number): string {
  const parts = [`Path=/`, `HttpOnly`, `Max-Age=${maxAgeSeconds}`];
  if (process.env.VERCEL) {
    parts.push('SameSite=None', 'Secure');
  } else {
    parts.push('SameSite=Lax');
  }
  return parts.join('; ');
}

export function setOwnerCookie(res: Response, token: string): void {
  res.setHeader('Set-Cookie', `${OWNER_COOKIE}=${token}; ${cookieAttributes(OWNER_SESSION_TTL_MS / 1000)}`);
}

export function clearOwnerCookie(res: Response): void {
  res.setHeader('Set-Cookie', `${OWNER_COOKIE}=; ${cookieAttributes(0)}`);
}

export function parseOwnerCookie(req: Request): string {
  const header = s(req.headers.cookie);
  if (!header) return '';
  for (const part of header.split(';')) {
    const eq = part.indexOf('=');
    if (eq === -1) continue;
    if (part.slice(0, eq).trim() === OWNER_COOKIE) return part.slice(eq + 1).trim();
  }
  return '';
}

export type OwnerUser = { id: number; username: string };

export async function getOwnerUser(req: Request): Promise<OwnerUser | null> {
  const token = parseOwnerCookie(req);
  if (!token) return null;
  const session = await prisma.ownerSession.findUnique({
    where: { tokenHash: hashToken(token) },
    include: { owner: true },
  });
  if (!session) return null;
  if (session.expiresAt.getTime() <= Date.now()) return null;
  if (!session.owner) return null;
  return { id: session.owner.id, username: session.owner.username };
}

export async function deleteOwnerSession(req: Request): Promise<void> {
  const token = parseOwnerCookie(req);
  if (!token) return;
  await prisma.ownerSession.deleteMany({ where: { tokenHash: hashToken(token) } });
}

// Invalidate every OTHER owner session (used after password change);
// the current session stays alive.
export async function deleteOtherOwnerSessions(req: Request, ownerId: number): Promise<void> {
  const token = parseOwnerCookie(req);
  await prisma.ownerSession.deleteMany({
    where: { ownerId, tokenHash: { not: hashToken(token) } },
  });
}

export const requireOwner: RequestHandler = (req, res, next: NextFunction) => {
  getOwnerUser(req)
    .then((owner) => {
      if (!owner) {
        res.status(401).json({ ok: false, error: 'মালিক হিসেবে লগইন করুন।' });
        return;
      }
      (req as unknown as { owner: OwnerUser }).owner = owner;
      next();
    })
    .catch(() => {
      res.status(401).json({ ok: false, error: 'মালিক হিসেবে লগইন করুন।' });
    });
};

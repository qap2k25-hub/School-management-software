// QAP auth — session cookies + bcrypt passwords + role guards.
// Sessions are opaque random tokens; only the sha256 digest is stored.
import crypto from 'crypto';
import bcrypt from 'bcryptjs';
import type { Request, Response, NextFunction, RequestHandler } from 'express';
import { prisma } from './prisma';
import { s } from './helpers';

export const SESSION_COOKIE = 'qap_session';
export const SESSION_TTL_MS = 7 * 24 * 60 * 60 * 1000; // 7 days

export async function hashPassword(password: string): Promise<string> {
  return bcrypt.hash(password, 10);
}

export async function verifyPassword(password: string, hash: string): Promise<boolean> {
  return bcrypt.compare(password, hash);
}

function hashToken(token: string): string {
  return crypto.createHash('sha256').update(token).digest('hex');
}

export async function createSession(userId: number): Promise<string> {
  const token = crypto.randomBytes(32).toString('hex');
  await prisma.session.create({
    data: {
      tokenHash: hashToken(token),
      userId,
      expiresAt: new Date(Date.now() + SESSION_TTL_MS),
    },
  });
  return token;
}

function cookieAttributes(maxAgeSeconds: number): string {
  const parts = [`Path=/`, `HttpOnly`, `Max-Age=${maxAgeSeconds}`];
  if (process.env.VERCEL) {
    // Cross-origin frontend on Vercel: the cookie must travel cross-site.
    parts.push('SameSite=None', 'Secure');
  } else {
    parts.push('SameSite=Lax');
  }
  return parts.join('; ');
}

export function setSessionCookie(res: Response, token: string): void {
  res.setHeader('Set-Cookie', `${SESSION_COOKIE}=${token}; ${cookieAttributes(SESSION_TTL_MS / 1000)}`);
}

export function clearSessionCookie(res: Response): void {
  res.setHeader('Set-Cookie', `${SESSION_COOKIE}=; ${cookieAttributes(0)}`);
}

function parseSessionCookie(req: Request): string {
  const header = s(req.headers.cookie);
  if (!header) return '';
  for (const part of header.split(';')) {
    const eq = part.indexOf('=');
    if (eq === -1) continue;
    if (part.slice(0, eq).trim() === SESSION_COOKIE) return part.slice(eq + 1).trim();
  }
  return '';
}

export type SessionUser = { id: number; name: string; username: string; role: string; active: boolean };

export async function getSessionUser(req: Request): Promise<SessionUser | null> {
  const token = parseSessionCookie(req);
  if (!token) return null;
  const session = await prisma.session.findUnique({
    where: { tokenHash: hashToken(token) },
    include: { user: true },
  });
  if (!session) return null;
  if (session.expiresAt.getTime() <= Date.now()) return null;
  if (!session.user || !session.user.active) return null;
  const u = session.user;
  return { id: u.id, name: u.name, username: u.username, role: u.role, active: u.active };
}

export async function deleteSession(req: Request): Promise<void> {
  const token = parseSessionCookie(req);
  if (!token) return;
  await prisma.session.deleteMany({ where: { tokenHash: hashToken(token) } });
}

export const requireAuth: RequestHandler = (req, res, next) => {
  getSessionUser(req)
    .then((user) => {
      if (!user) {
        res.status(401).json({ ok: false, error: 'লগইন করুন।' });
        return;
      }
      (req as unknown as { user: SessionUser }).user = user;
      next();
    })
    .catch(() => {
      res.status(401).json({ ok: false, error: 'লগইন করুন।' });
    });
};

export function requireRole(...roles: string[]): RequestHandler {
  return (req, res, next: NextFunction) => {
    requireAuth(req, res, () => {
      const user = (req as unknown as { user?: SessionUser }).user;
      if (!user || !roles.includes(user.role)) {
        res.status(403).json({ ok: false, error: 'এই কাজের অনুমতি নেই।' });
        return;
      }
      next();
    });
  };
}

// Public shape of a user — never includes passwordHash.
export function userOut(u: { id: number; name: string; username: string; role: string; active: boolean; createdAt?: Date }) {
  const out: Record<string, unknown> = { id: u.id, name: u.name, username: u.username, role: u.role, active: u.active };
  if (u.createdAt) out.createdAt = u.createdAt;
  return out;
}

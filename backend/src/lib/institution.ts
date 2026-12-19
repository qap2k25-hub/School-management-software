// Domain -> institution resolution (2026-12-19).
// One codebase serves many institutions, each on its own domain.
// The frontend middleware forwards the visitor's host as
// x-institution-host on /api calls; direct backend calls fall back
// to x-forwarded-host / host. Matching is case-insensitive and
// ignores a leading www. and any port. No match (the QAP vercel.app
// domain, preview links, localhost) resolves to the own institution,
// so existing behaviour never changes.
import type { Request } from 'express';
import { centralPrisma } from './prisma';

export interface ResolvedInstitution {
  id: number;
  name: string;
  domain: string;
  coreDivision: string;
  homepageTemplate: string;
  divisions: string;
  isOwn: boolean;
  status: string;
  matchedByDomain: boolean;
  databaseUrl: string;
}

export function normalizeDomain(raw: unknown): string {
  let d = String(raw ?? '').trim().toLowerCase();
  d = d.replace(/^https?:\/\//, '').split('/')[0].split(':')[0];
  if (d.startsWith('www.')) d = d.slice(4);
  return d.replace(/\.$/, '');
}

export function requestHost(req: Request): string {
  const h =
    (req.headers['x-institution-host'] as string) ||
    (req.headers['x-forwarded-host'] as string) ||
    req.headers.host ||
    '';
  return normalizeDomain(String(h).split(',')[0]);
}

export async function resolveInstitution(req: Request): Promise<ResolvedInstitution | null> {
  const host = requestHost(req);
  const rows = await centralPrisma.institution.findMany();
  if (host) {
    const hit = rows.find((r) => r.domain && normalizeDomain(r.domain) === host);
    if (hit) return { ...hit, matchedByDomain: true };
  }
  const own = rows.find((r) => r.isOwn);
  return own ? { ...own, matchedByDomain: false } : null;
}

// True when this request belongs to a customer institution (matched
// by its own domain), whose data must never mix with QAP's.
export function isCustomerInstitution(inst: ResolvedInstitution | null): boolean {
  return !!inst && inst.matchedByDomain && !inst.isOwn;
}

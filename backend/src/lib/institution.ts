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
  type: string;
  divisions: string;
  features: string;
  isOwn: boolean;
  status: string;
  matchedByDomain: boolean;
  databaseUrl: string;
}

// Institution structure type (Rakibul, 2026-12-20): one codebase,
// two structures. Salafi/Qawmi madrasas (e.g. Madrasah Ihyaus
// Sunnah) vs Alia madrasa / coaching / cadet (e.g. QAP, Ekdanta
// Cadet). Chosen in the owner panel at creation; drives structure
// defaults (divisions/template/demo seed).
export const INSTITUTION_TYPES = ['salafi_qawmi', 'alia_coaching_cadet'] as const;
export type InstitutionType = (typeof INSTITUTION_TYPES)[number];

export function normalizeInstitutionType(raw: unknown): InstitutionType {
  return raw === 'salafi_qawmi' ? 'salafi_qawmi' : 'alia_coaching_cadet';
}

export function normalizeDomain(raw: unknown): string {
  let d = String(raw ?? '').trim().toLowerCase();
  d = d.replace(/^https?:\/\//, '').split('/')[0].split(':')[0];
  if (d.startsWith('www.')) d = d.slice(4);
  return d.replace(/\.$/, '');
}

// An institution may answer on more than one domain (2026-12-20):
// the owner-panel domain field holds a comma-separated list, first
// entry = primary/canonical (purchased domain), the rest are aliases
// (e.g. the old *.vercel.app address kept working after a purchased
// domain is connected). Matching checks every entry.
export function parseDomains(raw: unknown): string[] {
  const out: string[] = [];
  for (const part of String(raw ?? '').split(/[\s,;]+/)) {
    const d = normalizeDomain(part);
    if (d && !out.includes(d)) out.push(d);
  }
  return out;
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
    const hit = rows.find((r) => r.domain && parseDomains(r.domain).includes(host));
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


// Owner-panel feature switches (attendance/result/chat/sheet/
// onlineAdmission/sms). Only an explicit false in the owner panel
// turns a feature off; missing/malformed counts as ON (fail-open,
// same rule as the division switches).
export const FEATURE_KEYS = ['attendance', 'result', 'chat', 'sheet', 'onlineAdmission', 'sms'] as const;
export type FeatureKey = (typeof FEATURE_KEYS)[number];

export function parseFeatures(inst: ResolvedInstitution | null): Record<FeatureKey, boolean> {
  let stored: Record<string, unknown> = {};
  if (inst) {
    try {
      const parsed = JSON.parse(inst.features || '{}') as unknown;
      if (parsed && typeof parsed === 'object') stored = parsed as Record<string, unknown>;
    } catch { stored = {}; }
  }
  const out = {} as Record<FeatureKey, boolean>;
  for (const k of FEATURE_KEYS) out[k] = stored[k] !== false;
  return out;
}

export function parseDivisions(inst: ResolvedInstitution | null): Record<string, boolean> {
  let stored: Record<string, unknown> = {};
  if (inst) {
    try {
      const parsed = JSON.parse(inst.divisions || '{}') as unknown;
      if (parsed && typeof parsed === 'object') stored = parsed as Record<string, unknown>;
    } catch { stored = {}; }
  }
  const out: Record<string, boolean> = {};
  for (const k of ['coaching', 'madrasa', 'quran', 'computer']) out[k] = stored[k] !== false;
  return out;
}

// Student/teacher/staff ID prefix for THIS institution: QAP keeps
// 'QAP' exactly as before; a customer institution gets the initials
// of its owner-panel name (Madrasah Ihyaus Sunnah -> MIS), so its
// students never carry QAP-branded IDs. A name with no Latin letters
// falls back to the neutral 'ID'.
export function idPrefixFor(inst: ResolvedInstitution | null): string {
  if (!isCustomerInstitution(inst)) return 'QAP';
  const initials = (inst!.name || '')
    .split(/[^A-Za-z]+/)
    .filter(Boolean)
    .map((w) => w.charAt(0).toUpperCase())
    .join('')
    .slice(0, 4);
  return initials || 'ID';
}

export async function idPrefixForRequest(req: Request): Promise<string> {
  try { return idPrefixFor(await resolveInstitution(req)); } catch { return 'QAP'; }
}

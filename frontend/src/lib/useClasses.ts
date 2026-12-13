'use client';

// Division-wise class list from the DB (2026-12-13). Pages pass the
// selected division key (?division= / Shell pattern); the hook fetches
// GET /api/classes?division=<key> once per division (module cache)
// and returns the classes in admin order with their Bengali labels.
// While loading — or if the fetch fails / an older backend answers
// with the legacy string list — the coaching fallback list renders so
// the UI is never empty. The DB list replaces it as soon as it lands.
import { useEffect, useState } from 'react';
import { api, type ClassInfo } from '@/lib/api';
import { CLASS_ORDER, classBn } from '@/lib/utils';

export type { ClassInfo };

const FALLBACK: ClassInfo[] = CLASS_ORDER.map((name, i) => ({
  division: 'coaching',
  name,
  labelBn: classBn(name),
  sortOrder: i + 5,
  active: true,
}));

const cache = new Map<string, ClassInfo[]>();
const inflight = new Map<string, Promise<ClassInfo[]>>();

function fetchClasses(division: string): Promise<ClassInfo[]> {
  const hit = cache.get(division);
  if (hit) return Promise.resolve(hit);
  const pending = inflight.get(division);
  if (pending) return pending;
  const p = api
    .get<ClassInfo[] | string[]>(`/api/classes?division=${encodeURIComponent(division)}`)
    .then((r) => {
      inflight.delete(division);
      if (!r.ok || !Array.isArray(r.data)) return FALLBACK;
      // Legacy backend (preview against production API): plain names.
      const rows: ClassInfo[] = (r.data as unknown[]).map((x, i) =>
        typeof x === 'string'
          ? { division, name: x, labelBn: classBn(x), sortOrder: i + 1, active: true }
          : (x as ClassInfo),
      );
      cache.set(division, rows);
      return rows;
    })
    .catch(() => {
      inflight.delete(division);
      return FALLBACK;
    });
  inflight.set(division, p);
  return p;
}

// Drop the cache after the admin edits the class list (Settings).
export function clearClassCache() {
  cache.clear();
}

export function useDivisionClasses(divisionKey?: string | null): {
  classes: ClassInfo[];
  names: string[];
  labelBn: (name: string) => string;
} {
  const division = divisionKey || 'coaching';
  const [classes, setClasses] = useState<ClassInfo[]>(() => cache.get(division) || FALLBACK);
  useEffect(() => {
    let cancelled = false;
    const hit = cache.get(division);
    if (hit) {
      setClasses(hit);
      return;
    }
    setClasses(FALLBACK);
    fetchClasses(division).then((rows) => {
      if (!cancelled) setClasses(rows);
    });
    return () => {
      cancelled = true;
    };
  }, [division]);
  const labelBn = (name: string) =>
    classes.find((c) => c.name === name)?.labelBn || classBn(name);
  return { classes, names: classes.map((c) => c.name), labelBn };
}

// Selected division key from ?division= (Shell pattern), read on the
// client so pages need no Suspense boundary for useSearchParams.
// Defaults to coaching (the legacy behaviour without the param).
export function useSelectedDivisionKey(): string {
  const [key, setKey] = useState('coaching');
  useEffect(() => {
    const read = () => {
      const v = new URLSearchParams(window.location.search).get('division');
      setKey(v && ['coaching', 'madrasa', 'quran', 'computer'].includes(v) ? v : 'coaching');
    };
    read();
    window.addEventListener('popstate', read);
    return () => window.removeEventListener('popstate', read);
  }, []);
  return key;
}

// Public coaching classes (homepage hamburger, footer, public
// routine): from GET /api/public/info, which reads the DB class list.
// Falls back to the coaching fallback list while loading / on error /
// against an older backend without labelBn.
let publicCache: ClassInfo[] | null = null;
export function usePublicCoachingClasses(): {
  classes: ClassInfo[];
  names: string[];
  labelBn: (name: string) => string;
} {
  const [classes, setClasses] = useState<ClassInfo[]>(() => publicCache || FALLBACK);
  useEffect(() => {
    if (publicCache) {
      setClasses(publicCache);
      return;
    }
    let cancelled = false;
    api.publicInfo().then((r) => {
      if (cancelled || !r.ok || !Array.isArray(r.data.classes) || !r.data.classes.length) return;
      const rows: ClassInfo[] = r.data.classes.map((c, i) => ({
        division: 'coaching',
        name: c.className,
        labelBn: c.labelBn || classBn(c.className),
        sortOrder: c.sortOrder ?? i + 1,
        active: true,
      }));
      publicCache = rows;
      setClasses(rows);
    }).catch(() => { /* fallback stays */ });
    return () => {
      cancelled = true;
    };
  }, []);
  const labelBn = (name: string) =>
    classes.find((c) => c.name === name)?.labelBn || classBn(name);
  return { classes, names: classes.map((c) => c.name), labelBn };
}

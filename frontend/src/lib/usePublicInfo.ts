'use client';

// Institution identity/contact/settings from the DB (GET
// /api/public/info → Setting table, edited in admin Settings).
// Module-cached so every component on a page shares one fetch.
// Returns null while loading / on failure — callers render a blank
// or '—' placeholder, never a hardcoded institution value.
import { useEffect, useState } from 'react';
import { api, type PublicInfo } from '@/lib/api';

let cache: PublicInfo | null = null;
let inflight: Promise<PublicInfo | null> | null = null;

function fetchInfo(): Promise<PublicInfo | null> {
  if (cache) return Promise.resolve(cache);
  if (inflight) return inflight;
  inflight = api
    .publicInfo()
    .then((r) => {
      inflight = null;
      if (r.ok && r.data) {
        cache = r.data;
        return cache;
      }
      return null;
    })
    .catch(() => {
      inflight = null;
      return null;
    });
  return inflight;
}

export function usePublicInfo(): PublicInfo | null {
  const [info, setInfo] = useState<PublicInfo | null>(cache);
  useEffect(() => {
    let cancelled = false;
    fetchInfo().then((d) => {
      if (!cancelled && d) setInfo(d);
    });
    return () => {
      cancelled = true;
    };
  }, []);
  return info;
}

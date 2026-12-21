'use client';

// Institution identity/contact/settings from the DB (GET
// /api/public/info → Setting table, edited in admin Settings).
// Module-cached so every component on a page shares one fetch.
// Returns null while loading / on failure — callers render a blank
// or '—' placeholder, never a hardcoded institution value.
//
// SSR seed (2026-12-21): the homepage server page wraps the client
// homepage in PublicInfoProvider with the server-fetched info, so
// the first HTML already carries name/logo/slogan. The client
// fetch still runs and refreshes the value. The seed travels via
// context, never a module variable — a module cache on the server
// would be shared across institutions.
import {
  createContext,
  createElement,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from 'react';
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

const PublicInfoSeedContext = createContext<PublicInfo | null>(null);

export function PublicInfoProvider({
  initial,
  children,
}: {
  initial: PublicInfo | null;
  children: ReactNode;
}) {
  return createElement(PublicInfoSeedContext.Provider, { value: initial }, children);
}

export function usePublicInfo(): PublicInfo | null {
  const seed = useContext(PublicInfoSeedContext);
  const [info, setInfo] = useState<PublicInfo | null>(seed ?? cache);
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

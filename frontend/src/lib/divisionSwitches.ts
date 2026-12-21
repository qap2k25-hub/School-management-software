'use client';

import { createContext, createElement, useContext, useEffect, useState, type ReactNode } from 'react';
import { api, type PublicDivisionSwitches } from '@/lib/api';
import type { DivisionKey } from '@/lib/divisions';

// Owner-panel division-switch enforcement (2026-12-12): the switches
// Rakibul sets in the owner panel decide which divisions are visible in
// the admin sidebar and on the public site. This hook reads them from
// the public endpoint (no auth — only the on/off flags are exposed).
//
// Fail-open by design: until the fetch succeeds — and forever if it
// fails, e.g. on a preview whose /api proxy points at a production
// backend without this endpoint yet — every division counts as ON, so
// the admin is never locked out and the public site never breaks.
// `loaded` tells callers whether real switch values have arrived (the
// division page only redirects an OFF division once loaded is true).
export const ALL_FEATURES_ON = {
  attendance: true, result: true, chat: true, sheet: true, onlineAdmission: true, sms: true,
};
export type FeatureSwitches = typeof ALL_FEATURES_ON;

export const ALL_DIVISIONS_ON: PublicDivisionSwitches = {
  coaching: true,
  madrasa: true,
  quran: true,
  computer: true,
  coreDivision: 'madrasa',
  features: ALL_FEATURES_ON,
};

// Only an explicit false hides a division/feature; anything else is ON.
export function normalizeDivisionSwitches(
  d: PublicDivisionSwitches,
): PublicDivisionSwitches {
  return {
    coaching: d.coaching !== false,
    madrasa: d.madrasa !== false,
    quran: d.quran !== false,
    computer: d.computer !== false,
    coreDivision: typeof d.coreDivision === 'string' ? d.coreDivision : 'madrasa',
    features: {
      attendance: d.features?.attendance !== false,
      result: d.features?.result !== false,
      chat: d.features?.chat !== false,
      sheet: d.features?.sheet !== false,
      onlineAdmission: d.features?.onlineAdmission !== false,
      sms: d.features?.sms !== false,
    },
  };
}

// SSR seed (2026-12-21): the homepage server page passes the
// server-fetched switches so division cards/menus render correctly
// in the first HTML. Context only — never a module variable, which
// the server would share across institutions.
const DivisionSwitchesSeedContext =
  createContext<PublicDivisionSwitches | null>(null);

export function DivisionSwitchesProvider({
  initial,
  children,
}: {
  initial: PublicDivisionSwitches | null;
  children: ReactNode;
}) {
  return createElement(
    DivisionSwitchesSeedContext.Provider,
    { value: initial },
    children,
  );
}

export function useDivisionSwitches(): {
  switches: PublicDivisionSwitches;
  features: FeatureSwitches;
  loaded: boolean;
} {
  const seed = useContext(DivisionSwitchesSeedContext);
  const [switches, setSwitches] = useState<PublicDivisionSwitches>(() =>
    seed ? normalizeDivisionSwitches(seed) : ALL_DIVISIONS_ON,
  );
  const [loaded, setLoaded] = useState(!!seed);

  useEffect(() => {
    let cancelled = false;
    const load = () => {
      api.publicDivisions().then((r) => {
        if (cancelled || !r.ok || !r.data) return;
        setSwitches(normalizeDivisionSwitches(r.data));
        setLoaded(true);
      });
    };
    load();
    // Re-read when the tab regains focus, so a switch flipped in the
    // owner panel (another tab) takes effect without a manual reload.
    const onFocus = () => load();
    const onVisible = () => {
      if (document.visibilityState === 'visible') load();
    };
    window.addEventListener('focus', onFocus);
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      cancelled = true;
      window.removeEventListener('focus', onFocus);
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, []);

  return { switches, features: switches.features ?? ALL_FEATURES_ON, loaded };
}

// The division to fall back to when the selected one is switched OFF:
// madrasa (the core division) when it is ON, else the first ON division
// in admin order, else null (every division OFF — callers keep the
// current selection rather than breaking).
export function fallbackDivision(
  switches: PublicDivisionSwitches,
  order: DivisionKey[],
): DivisionKey | null {
  if (switches.madrasa) return 'madrasa';
  return order.find((k) => switches[k]) ?? null;
}

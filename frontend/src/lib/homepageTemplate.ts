'use client';

// Homepage template system (2026-12-14): the owner panel assigns each
// institution a homepage template — 'classic' (the original navy site)
// or 'green-gold' (the new cream/green/gold design, preview v76).
// GET /api/public/template tells the public site which one to render.
// Any failure (older backend on a preview proxy, network) falls back to
// 'classic', so the live site can never break because of this.
//
// Preview override: ?template=green-gold / ?template=classic in the URL
// wins over the API — the develop preview proxies the production
// backend, which has no /api/public/template until main deploy, so this
// is how the new design is checked before it goes live. Internal links
// in the new template carry the override along (templateSuffix) so
// navigating to a class/faculty page keeps showing the new design.
import { useEffect, useState } from 'react';
import { api, type PublicClassInfo, type PublicInfo } from '@/lib/api';
import { classBn } from '@/lib/utils';

export type HomepageTemplate = 'classic' | 'green-gold';

function urlOverride(): HomepageTemplate | null {
  try {
    if (typeof window === 'undefined') return null;
    const v = new URLSearchParams(window.location.search).get('template');
    if (v === 'green-gold' || v === 'classic') return v;
  } catch {
    /* ignore */
  }
  return null;
}

// '?template=green-gold' when the URL override is active, else '' —
// appended to internal links so preview checking survives navigation.
export function templateSuffix(): string {
  const o = urlOverride();
  return o ? `?template=${o}` : '';
}

// Join a path that may already carry a query string with the override.
export function withTemplate(path: string): string {
  const o = urlOverride();
  if (!o) return path;
  const [base, hash] = path.split('#');
  const sep = base.includes('?') ? '&' : '?';
  return `${base}${sep}template=${o}${hash ? '#' + hash : ''}`;
}

let cache: HomepageTemplate | null = null;

export function useHomepageTemplate(): HomepageTemplate {
  const [template, setTemplate] = useState<HomepageTemplate>(
    () => urlOverride() || cache || 'classic',
  );
  useEffect(() => {
    if (urlOverride()) return; // override wins, no fetch needed
    if (cache) {
      setTemplate(cache);
      return;
    }
    let cancelled = false;
    api
      .publicTemplate()
      .then((r) => {
        if (cancelled) return;
        const next: HomepageTemplate =
          r.ok && r.data?.template === 'green-gold' ? 'green-gold' : 'classic';
        cache = next;
        setTemplate(next);
      })
      .catch(() => {
        if (!cancelled) setTemplate('classic');
      });
    return () => {
      cancelled = true;
    };
  }, []);
  return template;
}

// ---- Core class helpers (Play–Ten) ----
// Structural order only; names/fees come from the DB (publicInfo
// coreClasses, edited in admin). A class with no DB row simply does not
// appear — nothing institution-specific is hardcoded here.
export const CORE_CLASS_ORDER = [
  'Play', 'Nursery', 'One', 'Two', 'Three', 'Four',
  'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten',
] as const;

// 'Play' -> 'play', 'Ten' -> 'ten' (the /class/<key> page key).
export const classKeyFromName = (className: string): string =>
  className.trim().toLowerCase();

// The core class list for the new template: publicInfo.coreClasses when
// the backend sends it, else the coaching `classes` list (older
// backend). Sorted by sortOrder, then by the structural Play–Ten order.
export function coreClassesOf(info: PublicInfo | null): PublicClassInfo[] {
  const list = (info?.coreClasses?.length ? info.coreClasses : info?.classes) || [];
  const order = (name: string) => {
    const i = (CORE_CLASS_ORDER as readonly string[]).indexOf(name);
    return i === -1 ? 99 : i;
  };
  return [...list].sort(
    (a, b) =>
      (a.sortOrder ?? order(a.className)) - (b.sortOrder ?? order(b.className)) ||
      order(a.className) - order(b.className),
  );
}

// Bengali display label for a core class, e.g. 'পঞ্চম শ্রেণি' /
// 'প্লে' (Play/Nursery take no শ্রেণি suffix, matching the preview).
export function coreClassLabel(c: PublicClassInfo): string {
  const bn = c.labelBn || classBn(c.className);
  if (c.className === 'Play' || c.className === 'Nursery') return bn;
  return bn.endsWith('শ্রেণি') ? bn : `${bn} শ্রেণি`;
}

// Find a core class row by its page key ('play'..'ten').
export function coreClassByKey(
  info: PublicInfo | null,
  key: string,
): PublicClassInfo | null {
  return (
    coreClassesOf(info).find((c) => classKeyFromName(c.className) === key) || null
  );
}

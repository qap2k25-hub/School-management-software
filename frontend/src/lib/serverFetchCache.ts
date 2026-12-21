// In-memory server fetch cache (2026-12-21): the public info
// response carries base64 images and can exceed the Next data
// cache's per-entry size limit, so it was re-downloaded from the
// backend on every page render and delayed first paint. This
// cache lives in the server instance's memory, keyed by
// institution host + path — keyed, so one institution's data can
// never be served on another's domain. Two-minute TTL: admin
// edits show within a few minutes, and the client re-fetches on
// load anyway.
interface Entry {
  at: number;
  value: Promise<unknown>;
}

const store = new Map<string, Entry>();
const TTL_MS = 120_000;

export function cachedServerFetch<T>(
  key: string,
  load: () => Promise<T>,
): Promise<T> {
  const now = Date.now();
  const hit = store.get(key);
  if (hit && now - hit.at < TTL_MS) return hit.value as Promise<T>;
  const value = load().catch((err) => {
    // Never cache a failure.
    if (store.get(key)?.value === value) store.delete(key);
    throw err;
  });
  store.set(key, { at: now, value });
  // Keep the map bounded (a handful of institutions × endpoints).
  if (store.size > 200) {
    for (const [k, v] of store) {
      if (now - v.at >= TTL_MS) store.delete(k);
    }
  }
  return value;
}

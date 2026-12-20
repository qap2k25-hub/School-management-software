// Per-institution database routing (2026-12-19).
// The central database (DATABASE_URL) is QAP's own database and the
// catalog: Institution rows (domain -> databaseUrl), owner accounts
// and rent payments live there. A customer institution with its own
// databaseUrl gets every query routed to ITS database; QAP and
// not-yet-provisioned institutions keep using the central database,
// so existing behaviour never changes.
//
// Routing is request-scoped via AsyncLocalStorage: the tenant
// middleware in index.ts resolves the institution from the domain
// and runs the rest of the request inside runWithTenant(). The
// exported `prisma` proxy (lib/prisma.ts) delegates to the tenant
// client inside that context and to the central client outside it,
// so the ~500 existing prisma.* call sites need no changes.
import { AsyncLocalStorage } from 'node:async_hooks';
import { PrismaClient } from '@prisma/client';

const als = new AsyncLocalStorage<PrismaClient>();

export function runWithTenant<T>(client: PrismaClient, fn: () => T): T {
  return als.run(client, fn);
}

export function tenantClient(): PrismaClient | undefined {
  return als.getStore();
}

// One PrismaClient per tenant database, cached on globalThis so
// warm serverless instances reuse pools. LRU-capped: each client
// owns a connection pool, so an unbounded cache would exhaust
// connections/memory as institutions grow. Neon pooled URLs
// (PgBouncer) do the heavy lifting; connection_limit stays small.
const MAX_TENANT_CLIENTS = 20;
const globalForTenants = globalThis as unknown as {
  tenantClients?: Map<string, PrismaClient>;
};
const cache: Map<string, PrismaClient> =
  globalForTenants.tenantClients ?? new Map<string, PrismaClient>();
globalForTenants.tenantClients = cache;

// Existing tenant databases are not auto-migrated when the schema
// grows (only fresh provisioning applies TENANT_SCHEMA_SQL), so
// additive columns are healed in place the first time a tenant
// client is used. Each statement must be idempotent
// (ADD COLUMN IF NOT EXISTS). Cached per client; a failure clears
// the cache so the next request retries, and never blocks traffic.
const ensuredClients = new WeakMap<PrismaClient, Promise<void>>();

export function ensureTenantSchema(client: PrismaClient): Promise<void> {
  let pending = ensuredClients.get(client);
  if (!pending) {
    pending = (async () => {
      // Multiple photos per event (2026-12-20).
      await client.$executeRawUnsafe(
        'ALTER TABLE "Event" ADD COLUMN IF NOT EXISTS "images" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[]',
      );
      // Institution structure type (2026-12-20).
      await client.$executeRawUnsafe(
        `ALTER TABLE "Institution" ADD COLUMN IF NOT EXISTS "type" TEXT NOT NULL DEFAULT 'alia_coaching_cadet'`,
      );
    })().catch(() => {
      ensuredClients.delete(client);
    });
    ensuredClients.set(client, pending);
  }
  return pending;
}

export function clientForDatabase(databaseUrl: string): PrismaClient {
  const hit = cache.get(databaseUrl);
  if (hit) {
    // Refresh LRU position.
    cache.delete(databaseUrl);
    cache.set(databaseUrl, hit);
    return hit;
  }
  const url = withPoolParams(databaseUrl);
  const client = new PrismaClient({ datasources: { db: { url } } });
  cache.set(databaseUrl, client);
  while (cache.size > MAX_TENANT_CLIENTS) {
    const oldest = cache.keys().next().value as string;
    const evicted = cache.get(oldest);
    cache.delete(oldest);
    if (evicted) void evicted.$disconnect().catch(() => undefined);
  }
  return client;
}

// Prisma 6 + Neon pooler: pgbouncer=true disables prepared
// statements (transaction-mode pooling), small connection_limit per
// tenant, generous connect_timeout so a scaled-to-zero compute can
// wake. Existing params in the stored URL are respected.
export function withPoolParams(databaseUrl: string): string {
  try {
    const u = new URL(databaseUrl);
    if (!u.searchParams.has('pgbouncer')) u.searchParams.set('pgbouncer', 'true');
    if (!u.searchParams.has('connection_limit')) u.searchParams.set('connection_limit', '3');
    if (!u.searchParams.has('connect_timeout')) u.searchParams.set('connect_timeout', '15');
    return u.toString();
  } catch {
    return databaseUrl;
  }
}

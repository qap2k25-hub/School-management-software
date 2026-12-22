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

// Video gallery table only (2026-12-22). The central database
// (QAP) never runs ensureTenantSchema — that path seeds demo
// BoardResult rows into tenant databases and must not touch QAP —
// so the migration table was missing centrally and
// /api/public/video-gallery failed there. This narrow heal creates
// exactly the migration 20261221234500_video_gallery table, no
// seeding. Cached per client; a failure clears the cache (and
// propagates) so the next request retries.
const videoGalleryEnsuredClients = new WeakMap<PrismaClient, Promise<void>>();

export function ensureVideoGalleryTable(client: PrismaClient): Promise<void> {
  let pending = videoGalleryEnsuredClients.get(client);
  if (!pending) {
    pending = client.$executeRawUnsafe(
      `CREATE TABLE IF NOT EXISTS "VideoGallery" (
        "id" SERIAL NOT NULL,
        "title" TEXT NOT NULL DEFAULT '',
        "url" TEXT NOT NULL DEFAULT '',
        "platform" TEXT NOT NULL DEFAULT 'youtube',
        "thumbnail" TEXT NOT NULL DEFAULT '',
        "autoThumbnail" TEXT NOT NULL DEFAULT '',
        "duration" TEXT NOT NULL DEFAULT '',
        "active" BOOLEAN NOT NULL DEFAULT true,
        "sortOrder" INTEGER NOT NULL DEFAULT 0,
        "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
        "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
        CONSTRAINT "VideoGallery_pkey" PRIMARY KEY ("id")
      )`,
    )
      // Facebook auto-thumbnail column (2026-12-22) for tables
      // created before it existed.
      .then(() => client.$executeRawUnsafe(
        'ALTER TABLE "VideoGallery" ADD COLUMN IF NOT EXISTS "autoThumbnail" TEXT NOT NULL DEFAULT \'\'',
      ))
      .then(() => undefined).catch((err) => {
      videoGalleryEnsuredClients.delete(client);
      throw err;
    });
    videoGalleryEnsuredClients.set(client, pending);
  }
  return pending;
}

// Batch-10 schema heal (2026-12-22): ClassGroupCard table + the new
// ClassDetail columns (division, videoUrl, classTeacherId, teacherIds,
// subjectImages), plus the VideoGallery table above. Batch-next
// (2026-12-22) adds ClassGroupCard.isDemo/feeMode and
// BannerSettings.stripBadge/stripText here too (migration
// 20261222171500_batch_next_cards_banner_strip). Runs on BOTH
// tenant databases (from ensureTenantSchema) and the central database
// (from index.ts — the central DB never runs ensureTenantSchema
// because that seeds demo BoardResult rows, and this heal seeds
// nothing). Every statement is idempotent (IF NOT EXISTS), so it is
// safe on a database that already ran migration
// 20261222121500_batch10, and that migration is equally safe after
// this heal. Cached per client; a failure clears the cache and
// propagates so the next request retries (index.ts falls through to
// the central DB on failure, so traffic is never blocked).
const batchEnsuredClients = new WeakMap<PrismaClient, Promise<void>>();

export function ensureBatchSchema(client: PrismaClient): Promise<void> {
  let pending = batchEnsuredClients.get(client);
  if (!pending) {
    pending = (async () => {
      await client.$executeRawUnsafe(
        'ALTER TABLE "ClassDetail" ADD COLUMN IF NOT EXISTS "division" TEXT NOT NULL DEFAULT \'\'',
      );
      await client.$executeRawUnsafe(
        'ALTER TABLE "ClassDetail" ADD COLUMN IF NOT EXISTS "videoUrl" TEXT NOT NULL DEFAULT \'\'',
      );
      await client.$executeRawUnsafe(
        'ALTER TABLE "ClassDetail" ADD COLUMN IF NOT EXISTS "classTeacherId" INTEGER',
      );
      await client.$executeRawUnsafe(
        'ALTER TABLE "ClassDetail" ADD COLUMN IF NOT EXISTS "teacherIds" TEXT NOT NULL DEFAULT \'[]\'',
      );
      await client.$executeRawUnsafe(
        'ALTER TABLE "ClassDetail" ADD COLUMN IF NOT EXISTS "subjectImages" TEXT NOT NULL DEFAULT \'[]\'',
      );
      await client.$executeRawUnsafe(
        `CREATE TABLE IF NOT EXISTS "ClassGroupCard" (
          "id" SERIAL NOT NULL,
          "division" TEXT NOT NULL DEFAULT '',
          "name" TEXT NOT NULL,
          "subtitle" TEXT NOT NULL DEFAULT '',
          "description" TEXT NOT NULL DEFAULT '',
          "classKeys" TEXT NOT NULL DEFAULT '[]',
          "image" TEXT NOT NULL DEFAULT '',
          "color" TEXT NOT NULL DEFAULT '',
          "gradient" TEXT NOT NULL DEFAULT '',
          "icon" TEXT NOT NULL DEFAULT '',
          "fee" TEXT NOT NULL DEFAULT '',
          "isDemo" BOOLEAN NOT NULL DEFAULT true,
          "feeMode" TEXT NOT NULL DEFAULT 'auto',
          "active" BOOLEAN NOT NULL DEFAULT true,
          "sortOrder" INTEGER NOT NULL DEFAULT 0,
          "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
          "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
          CONSTRAINT "ClassGroupCard_pkey" PRIMARY KEY ("id")
        )`,
      );
      // Columns for a ClassGroupCard table created by an earlier
      // partial heal/migration. isDemo/feeMode (2026-12-22): rows
      // that predate the flag become demo cards with feeMode
      // 'auto' via the column defaults.
      for (const [column, type] of [
        ['division', "TEXT NOT NULL DEFAULT ''"],
        ['subtitle', "TEXT NOT NULL DEFAULT ''"],
        ['description', "TEXT NOT NULL DEFAULT ''"],
        ['classKeys', "TEXT NOT NULL DEFAULT '[]'"],
        ['image', "TEXT NOT NULL DEFAULT ''"],
        ['color', "TEXT NOT NULL DEFAULT ''"],
        ['gradient', "TEXT NOT NULL DEFAULT ''"],
        ['icon', "TEXT NOT NULL DEFAULT ''"],
        ['fee', "TEXT NOT NULL DEFAULT ''"],
        ['isDemo', 'BOOLEAN NOT NULL DEFAULT true'],
        ['feeMode', "TEXT NOT NULL DEFAULT 'auto'"],
        ['active', 'BOOLEAN NOT NULL DEFAULT true'],
        ['sortOrder', 'INTEGER NOT NULL DEFAULT 0'],
      ] as const) {
        await client.$executeRawUnsafe(
          `ALTER TABLE "ClassGroupCard" ADD COLUMN IF NOT EXISTS "${column}" ${type}`,
        );
      }
      await client.$executeRawUnsafe(
        'CREATE INDEX IF NOT EXISTS "ClassGroupCard_division_sortOrder_idx" ON "ClassGroupCard" ("division", "sortOrder")',
      );
      // Green-gold red admission strip text (2026-12-22):
      // admin-editable badge + line on the single BannerSettings
      // row; empty = the auto badge/class-range+session behaviour.
      await client.$executeRawUnsafe(
        'ALTER TABLE "BannerSettings" ADD COLUMN IF NOT EXISTS "stripBadge" TEXT NOT NULL DEFAULT \'\'',
      );
      await client.$executeRawUnsafe(
        'ALTER TABLE "BannerSettings" ADD COLUMN IF NOT EXISTS "stripText" TEXT NOT NULL DEFAULT \'\'',
      );
      await ensureVideoGalleryTable(client);
    })().catch((err) => {
      batchEnsuredClients.delete(client);
      throw err;
    });
    batchEnsuredClients.set(client, pending);
  }
  return pending;
}

// Demo-director cleanup (2026-12-22, Rakibul's order): the seeded
// 'ডেমো পরিচালক' card was still showing on Madrasah Ihyaus
// Sunnah's public teachers page. Tenant databases only — the
// central DB (QAP) never runs ensureTenantSchema, so QAP's real
// directors are untouched, and no other demo data is removed.
// One-time, guarded by a Setting marker: the first heal after this
// deploy deletes Director rows with that exact name and sets the
// marker; afterwards the heal never deletes again (a director the
// admin later names that way on purpose stays), and demoSeed
// checks the same marker so the owner panel's "ডেমো ডেটা বসাও"
// button cannot re-seed it into an emptied table. A NEW institution
// keeps its intentional demo director: provisioning seeds it and
// then sets this marker (lib/provision.ts), so the heal leaves it
// alone until the admin replaces/deletes it.
export const DEMO_DIRECTOR_CLEANUP_KEY = 'demoDirectorRemoved20261222';
export const DEMO_DIRECTOR_NAME = 'ডেমো পরিচালক';

export async function demoDirectorCleanupDone(client: PrismaClient): Promise<boolean> {
  const rows = await client.$queryRawUnsafe<{ key: string }[]>(
    `SELECT "key" FROM "Setting" WHERE "key" = '${DEMO_DIRECTOR_CLEANUP_KEY}'`,
  ).catch(() => []);
  return rows.length > 0;
}

export async function markDemoDirectorCleanupDone(client: PrismaClient): Promise<void> {
  await client.$executeRawUnsafe(
    `INSERT INTO "Setting" ("key","value","updatedAt")
     VALUES ('${DEMO_DIRECTOR_CLEANUP_KEY}','1',CURRENT_TIMESTAMP)
     ON CONFLICT ("key") DO NOTHING`,
  ).catch(() => undefined);
}

async function removeDemoDirectorOnce(client: PrismaClient): Promise<void> {
  if (await demoDirectorCleanupDone(client)) return;
  // A database being provisioned right now has no Institution row
  // yet (provisioning heals before seeding): skip without marking,
  // so the seed can still create the demo director and provisioning
  // sets the marker afterwards. Only an already-live tenant (the
  // madrasa case) is cleaned.
  const inst = await client.$queryRawUnsafe<{ n: number }[]>(
    `SELECT COUNT(*)::int AS n FROM "Institution"`,
  );
  if (!inst[0]?.n) return;
  await client.$executeRawUnsafe(
    `DELETE FROM "Director" WHERE "name" = '${DEMO_DIRECTOR_NAME}'`,
  );
  await markDemoDirectorCleanupDone(client);
}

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
      // Board exam results (2026-12-21): new table, healed into
      // existing tenant databases (fresh provisioning gets it from
      // this same path on first use). Demo rows (ডেমো-labelled,
      // approved mockup numbers) are seeded ONCE per tenant so the
      // homepage section shows and the admin sees where real
      // results go; the Setting marker stops re-seeding after the
      // admin edits/deletes them. Central DB (QAP) is not seeded.
      await client.$executeRawUnsafe(
        `CREATE TABLE IF NOT EXISTS "BoardResult" (
          "id" SERIAL NOT NULL,
          "division" TEXT NOT NULL DEFAULT 'madrasa',
          "examType" TEXT NOT NULL DEFAULT '',
          "year" INTEGER NOT NULL DEFAULT 0,
          "students" INTEGER NOT NULL DEFAULT 0,
          "scholarship" TEXT NOT NULL DEFAULT '',
          "gradeAPlus" INTEGER NOT NULL DEFAULT 0,
          "gradeA" INTEGER NOT NULL DEFAULT 0,
          "gradeAMinus" INTEGER NOT NULL DEFAULT 0,
          "gradeB" INTEGER NOT NULL DEFAULT 0,
          "gradeC" INTEGER NOT NULL DEFAULT 0,
          "gradeF" INTEGER NOT NULL DEFAULT 0,
          "active" BOOLEAN NOT NULL DEFAULT true,
          "sortOrder" INTEGER NOT NULL DEFAULT 0,
          "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
          "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
          CONSTRAINT "BoardResult_pkey" PRIMARY KEY ("id")
        )`,
      );
      const seeded = await client.$queryRawUnsafe<{ key: string }[]>(
        `SELECT "key" FROM "Setting" WHERE "key" = 'boardResultsDemoSeeded'`,
      ).catch(() => []);
      if (!seeded.length) {
        const existing = await client.$queryRawUnsafe<{ n: number }[]>(
          `SELECT COUNT(*)::int AS n FROM "BoardResult"`,
        ).catch(() => [{ n: 1 }]);
        if (!existing[0]?.n) {
          await client.$executeRawUnsafe(
            `INSERT INTO "BoardResult"
               ("division","examType","year","students","scholarship",
                "gradeAPlus","gradeA","gradeAMinus","gradeB","gradeC","gradeF","active","sortOrder")
             VALUES
               ('madrasa','ডেমো: দাওরায়ে হাদিস',2026,18,'মুমতাজ-০৫',9,6,3,0,0,0,true,1),
               ('madrasa','ডেমো: দাওরায়ে হাদিস',2025,15,'মুমতাজ-০৪',7,5,3,0,0,0,true,2),
               ('madrasa','ডেমো: দাওরায়ে হাদিস',2024,15,'মুমতাজ-০৩',5,6,2,1,0,1,true,3),
               ('madrasa','ডেমো: দাওরায়ে হাদিস',2023,12,'মুমতাজ-০২',4,5,3,0,0,0,true,4),
               ('madrasa','ডেমো: মিশকাত',2026,20,'মুমতাজ-০৬',10,7,3,0,0,0,true,5),
               ('madrasa','ডেমো: মিশকাত',2025,17,'মুমতাজ-০৪',8,6,3,0,0,0,true,6),
               ('madrasa','ডেমো: দাখিল',2026,35,'ট্যালেন্টপুল-০২, সাধারণ-০৩',20,9,4,2,0,0,true,7),
               ('madrasa','ডেমো: দাখিল',2025,32,'ট্যালেন্টপুল-০১, সাধারণ-০২',17,10,3,2,0,0,true,8),
               ('quran','ডেমো: হিফজ',2026,22,'ট্যালেন্টপুল-০৩',12,7,3,0,0,0,true,9),
               ('quran','ডেমো: হিফজ',2025,19,'ট্যালেন্টপুল-০২',9,7,3,0,0,0,true,10),
               ('quran','ডেমো: নূরানী সমাপনী',2026,40,'সাধারণ-০৫',22,12,6,0,0,0,true,11),
               ('quran','ডেমো: নূরানী সমাপনী',2025,36,'সাধারণ-০৪',19,11,6,0,0,0,true,12)`,
          );
        }
        await client.$executeRawUnsafe(
          `INSERT INTO "Setting" ("key","value","updatedAt")
           VALUES ('boardResultsDemoSeeded','1',CURRENT_TIMESTAMP)
           ON CONFLICT ("key") DO NOTHING`,
        ).catch(() => undefined);
      }
      // Video gallery (2026-12-21) + batch-10 class cards/columns
      // (2026-12-22): healed into existing tenant databases (fresh
      // provisioning gets them from this same path on first use).
      // No demo rows — sections stay hidden until the admin adds
      // real content.
      await ensureBatchSchema(client);
      // One-time seeded-demo-director removal (2026-12-22, see
      // removeDemoDirectorOnce above). Tenant DBs only.
      await removeDemoDirectorOnce(client);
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

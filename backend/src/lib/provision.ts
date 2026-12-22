// Provision a customer institution's own database (2026-12-19).
// Called only from the owner panel. The owner supplies the tenant
// database connection string (a separate Neon project per
// institution is the recommended model; a separate database inside
// one project also works — the code cannot tell the difference).
// Steps: connect -> if empty, apply the full schema DDL -> seed the
// institution's own Institution row + first admin user -> seed demo
// data (lib/demoSeed.ts, fill-only-where-blank, so the customer sees
// where every information goes) -> the caller stores databaseUrl in
// the central catalog. Idempotent-ish: an already-provisioned
// database (Institution table present) is not re-created, only
// missing seed rows are filled.
import { PrismaClient } from '@prisma/client';
import { TENANT_SCHEMA_SQL } from './tenantSchema';
import { hashPassword } from './auth';
import { ensureTenantSchema, markDemoDirectorCleanupDone, withPoolParams } from './tenant';
import { seedDemoData, parseDivisionSwitches, type DemoSeedSummary } from './demoSeed';

export interface ProvisionInput {
  databaseUrl: string;
  institutionName: string;
  domain: string;
  coreDivision: string;
  homepageTemplate: string;
  type?: string;
  divisions: string;
  features: string;
  adminName: string;
  adminUsername: string;
  adminPassword: string;
}

export async function provisionTenantDatabase(
  input: ProvisionInput,
): Promise<{ createdSchema: boolean; demoSeed: DemoSeedSummary | null; demoSeedError: string }> {
  if (!/^postgres(ql)?:\/\//.test(input.databaseUrl)) {
    throw new Error('ডেটাবেসের ঠিকানা (connection string) সঠিক নয়।');
  }
  const client = new PrismaClient({
    datasources: { db: { url: withPoolParams(input.databaseUrl) } },
  });
  try {
    // Refuse to touch a database that already holds another
    // institution's data: if Student rows exist and no Institution
    // row matches this domain, it is somebody else's database.
    const tables = await client.$queryRawUnsafe<{ tablename: string }[]>(
      `SELECT tablename FROM pg_tables WHERE schemaname = 'public'`,
    );
    const names = new Set(tables.map((t) => t.tablename));
    let createdSchema = false;
    if (!names.has('Institution')) {
      if (names.size > 0) {
        throw new Error('এই ডেটাবেসে আগে থেকেই অন্য টেবিল আছে — খালি ডেটাবেস দিন।');
      }
      for (const stmt of splitSql(TENANT_SCHEMA_SQL)) {
        await client.$executeRawUnsafe(stmt);
      }
      createdSchema = true;
    }
    // Existing tenant DBs predate newer columns; heal before seeding.
    await ensureTenantSchema(client);
    const existing = await client.institution.findFirst({ where: { isOwn: true } });
    if (existing && input.domain && existing.domain && existing.domain !== input.domain) {
      throw new Error('এই ডেটাবেস অন্য প্রতিষ্ঠানের — ব্যবহার করা যাবে না।');
    }
    if (existing && input.type) {
      // Keep the tenant row's structure type in sync with the catalog.
      await client.institution.update({
        where: { id: existing.id },
        data: { type: input.type === 'salafi_qawmi' ? 'salafi_qawmi' : 'alia_coaching_cadet' },
      }).catch(() => undefined);
    }
    if (!existing) {
      await client.institution.create({
        data: {
          name: input.institutionName,
          domain: input.domain,
          coreDivision: input.coreDivision,
          homepageTemplate: input.homepageTemplate,
          type: input.type === 'salafi_qawmi' ? 'salafi_qawmi' : 'alia_coaching_cadet',
          divisions: input.divisions,
          features: input.features,
          package: 'basic',
          monthlyRent: 0,
          isOwn: true,
          status: 'active',
        },
      });
    }
    const admin = await client.user.findUnique({ where: { username: input.adminUsername } });
    if (!admin) {
      await client.user.create({
        data: {
          name: input.adminName || input.adminUsername,
          username: input.adminUsername,
          passwordHash: await hashPassword(input.adminPassword),
          role: 'SUPER_ADMIN',
          active: true,
        },
      });
    }
    // Demo data so the new institution can see where every
    // information goes and replace it with their own. Fill-only-
    // where-blank, so re-provisioning never touches real data. A
    // seed failure must not lose the database connection itself —
    // the owner can retry from the "ডেমো ডেটা বসাও" button.
    let demoSeed: DemoSeedSummary | null = null;
    let demoSeedError = '';
    try {
      demoSeed = await seedDemoData(client, {
        institutionName: input.institutionName,
        coreDivision: input.coreDivision,
        divisions: parseDivisionSwitches(input.divisions),
        type: input.type,
      });
    } catch (e) {
      demoSeedError = e instanceof Error ? e.message : 'ডেমো ডেটা বসানো যায়নি।';
    }
    // A brand-new institution keeps its seeded demo director
    // (intentional demo content): set the one-time cleanup marker
    // so the tenant heal never deletes it (lib/tenant.ts,
    // 2026-12-22). Existing databases are NOT marked here — their
    // heal performs the cleanup itself.
    if (createdSchema) await markDemoDirectorCleanupDone(client);
    return { createdSchema, demoSeed, demoSeedError };
  } finally {
    await client.$disconnect().catch(() => undefined);
  }
}

// Split DDL into single statements (PgBouncer transaction mode
// rejects multi-statement queries). The generated DDL contains no
// semicolons inside string literals except defaults like '' —
// verified at generation time; comment lines are dropped.
export function splitSql(sql: string): string[] {
  return sql
    .split('\n')
    .filter((line) => !line.trim().startsWith('--'))
    .join('\n')
    .split(';')
    .map((s) => s.trim())
    .filter(Boolean);
}

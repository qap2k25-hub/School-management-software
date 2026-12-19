import { PrismaClient } from '@prisma/client';
import { tenantClient } from './tenant';

const globalForPrisma = globalThis as unknown as { prisma?: PrismaClient };

// The central client: QAP's own database + the institution catalog
// (Institution/OwnerAccount/InstitutionPayment). Catalog and owner
// code must use this explicitly; everything else uses `prisma`.
export const centralPrisma: PrismaClient =
  globalForPrisma.prisma ?? new PrismaClient();

if (process.env.NODE_ENV !== 'production') globalForPrisma.prisma = centralPrisma;

// Request-scoped proxy: inside a tenant request (see lib/tenant.ts)
// every model delegate goes to that institution's own database;
// outside one it is exactly the central client, so QAP traffic is
// unchanged. Methods are bound to the resolved client.
export const prisma: PrismaClient = new Proxy(centralPrisma, {
  get(_target, prop) {
    const client = tenantClient() ?? centralPrisma;
    const value = (client as unknown as Record<string | symbol, unknown>)[prop];
    return typeof value === 'function'
      ? (value as (...args: unknown[]) => unknown).bind(client)
      : value;
  },
});

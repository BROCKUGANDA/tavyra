import { PrismaClient } from "@prisma/client";

const globalForPrisma = globalThis as unknown as {
  prisma: PrismaClient | undefined;
};

export const db =
  globalForPrisma.prisma ??
  new PrismaClient({
    log: process.env.NODE_ENV === "production" ? ["error"] : ["warn", "error"],
  });

if (process.env.NODE_ENV !== "production") globalForPrisma.prisma = db;

/** The slug of the single-tenant deployment used until per-org tenancy routes land. */
export const DEFAULT_TENANT_ID = "tavyra-default";

/**
 * Run work inside a transaction bound to one tenant (Phase 2).
 *
 * Sets the Postgres `app.tenant_id` setting transaction-locally so the RLS
 * policies in prisma/postgres/tenant-rls.sql apply to every statement in the
 * callback, and stamps it on writes via the caller's `where`/data. Existing
 * route code that talks to the plain `db` client keeps working during the
 * strangler migration; new code paths (agent runs, tenant-scoped reads)
 * must use this helper.
 */
export async function withTenant<T>(tenantId: string, fn: (tx: PrismaClient) => Promise<T>): Promise<T> {
  return db.$transaction(async (tx) => {
    await tx.$executeRaw`SELECT set_config('app.tenant_id', ${tenantId}, true)`;
    return fn(tx as unknown as PrismaClient);
  });
}

/**
 * Member.sessionVersion lookup for `readSessionChecked` (server-auth.ts):
 * returns the member's current revocation epoch, or null for demo/tour
 * identities with no DB row. Single implementation shared by every route
 * that performs a checked session read.
 */
export async function memberSessionVersion(accountId: string): Promise<number | null> {
  const member = await db.member.findUnique({
    where: { id: accountId },
    select: { sessionVersion: true },
  });
  return member?.sessionVersion ?? null;
}

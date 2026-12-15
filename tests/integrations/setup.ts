import { execSync } from "node:child_process";
import path from "node:path";

/**
 * Integration Fabric + Proof Relay contract tests — real Postgres, isolated
 * per worker. Runs before any test import that constructs the Prisma client.
 *
 * Phase 2 (2026-12-14): SQLite test files replaced by a per-worker database
 * (`tavyra_test_<worker>`) on the local Postgres dev cluster. The base URL
 * comes from TAVYRA_TEST_DATABASE_URL (default: the .pgdev cluster on 5433);
 * CI provides its own service-container Postgres the same way.
 */

const worker = process.env.VITEST_WORKER_ID ?? "0";
const baseUrl =
  process.env.TAVYRA_TEST_DATABASE_URL ??
  "postgresql://tavyra_admin@127.0.0.1:5433/tavyra_test";
// Per-worker database: <base-db>_<worker> (parsed properly — never regex the URL).
const baseParsed = new URL(baseUrl);
const baseDb = baseParsed.pathname.replace(/^\//, "").split("?")[0];
const testDbName = `${baseDb}_${worker}`;
const testParsed = new URL(baseUrl);
testParsed.pathname = `/${testDbName}`;
const testUrl = testParsed.toString();
const adminUrl = new URL(baseUrl);
adminUrl.pathname = "/postgres";
process.env.DATABASE_URL = testUrl;
if (!process.env.SESSION_SECRET) {
  process.env.SESSION_SECRET = "test-session-secret-for-fabric-contract-tests-only";
}
// Fixture servers bind loopback; the client only honors this flag from the
// process environment, never from application input.
process.env.TAVYRA_TEST_LOOPBACK = "1";

// Create the worker database if needed (idempotent; ignores "already exists").
try {
  const { Client } = await import("pg");
  const admin = new Client({ connectionString: adminUrl.toString() });
  await admin.connect();
  if (/^[a-zA-Z0-9_]+$/.test(testDbName)) {
    await admin.query(`CREATE DATABASE "${testDbName}"`).catch(() => undefined);
  }
  await admin.end();
} catch {
  // Fall through: prisma db push below will surface a real connection error.
}

// Idempotent: pushing an in-sync schema is a fast no-op. Retry: the Prisma
// CLI can fail transiently (engine/network hiccup, aborted TLS socket), and
// one flaky setup must not turn every integration suite red.
for (let attempt = 1; ; attempt++) {
  try {
    execSync("npx prisma db push --skip-generate", {
      cwd: path.resolve(__dirname, "../.."),
      stdio: "pipe",
      env: process.env,
    });
    break;
  } catch (error) {
    if (attempt >= 3) throw error;
    await new Promise((resolve) => setTimeout(resolve, attempt * 1500));
  }
}

// Each test file starts from an empty store: fixed test ids stay
// collision-free across reruns and across files sharing this worker database.
const { db } = await import("@/lib/db");
// The app stamps tenantId="tavyra-default" on member/case writes (RLS);
// the FK requires the Tenant row to exist in every fresh test database.
await db.tenant.upsert({
  where: { id: "tavyra-default" },
  create: { id: "tavyra-default", name: "TAVYRA Default Tenant" },
  update: {},
});
await db.agentCheckpoint.deleteMany();
await db.toolInvocation.deleteMany();
await db.agentStep.deleteMany();
await db.agentRun.deleteMany();
await db.mcpToolGrant.deleteMany();
await db.connectorCredential.deleteMany();
await db.commandReceipt.deleteMany();
await db.webhookDelivery.deleteMany();
await db.externalIdMap.deleteMany();
await db.syncCursor.deleteMany();
await db.mappingProfile.deleteMany();
await db.webhookEndpoint.deleteMany();
await db.integrationEvent.deleteMany();
await db.integrationAudit.deleteMany();
await db.mcpServer.deleteMany();
await db.a2AAgent.deleteMany();
await db.integrationConnector.deleteMany();
await db.chainAnchor.deleteMany();
await db.proofBatchLeaf.deleteMany();
await db.proofBatch.deleteMany();
await db.chainFeeRecord.deleteMany();
await db.chainHealthCheck.deleteMany();
await db.walletAccount.deleteMany();
await db.chainContract.deleteMany();
await db.chainNetwork.deleteMany();

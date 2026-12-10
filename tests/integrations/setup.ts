import { execSync } from "node:child_process";
import path from "node:path";

/**
 * Integration Fabric + Proof Relay contract tests — real SQLite, isolated
 * per worker. Runs before any test import that constructs the Prisma client.
 */

const worker = process.env.VITEST_WORKER_ID ?? "0";
process.env.DATABASE_URL = `file:./fabric-test-${worker}.db`;
if (!process.env.SESSION_SECRET) {
  process.env.SESSION_SECRET = "test-session-secret-for-fabric-contract-tests-only";
}
// Fixture servers bind loopback; the client only honors this flag from the
// process environment, never from application input.
process.env.TAVYRA_TEST_LOOPBACK = "1";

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

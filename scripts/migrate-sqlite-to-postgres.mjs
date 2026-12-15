#!/usr/bin/env node
/**
 * One-shot SQLite -> Postgres data transfer for the Phase 2 provider switch.
 *
 * Usage:
 *   DATABASE_URL=postgresql://user@host:5432/tavyra_dev bun scripts/migrate-sqlite-to-postgres.mjs [sqlite-file]
 *
 * Defaults to db/custom.db. Reads every table present in BOTH the source
 * schema and the target, inserts with ON CONFLICT DO NOTHING (idempotent),
 * converts SQLite INTEGER(0/1) booleans and ISO-8601 text timestamps, and
 * verifies per-table row counts on completion. Safe to re-run.
 *
 * The target schema must already exist (`prisma db push` or `migrate deploy`).
 * ConnectorCredential.encrypted is BLOB in SQLite and BYTEA in Postgres —
 * transferred as raw bytes, never through text.
 */
import { execSync } from "node:child_process";
import { existsSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const sqliteFile = process.argv[2] ?? join(root, "db", "custom.db");
if (!existsSync(sqliteFile)) {
  console.error(`[migrate] SQLite source not found: ${sqliteFile}`);
  process.exit(1);
}
const targetUrl = process.env.DATABASE_URL ?? "";
if (!/^postgres(ql)?:\/\//.test(targetUrl)) {
  console.error("[migrate] DATABASE_URL must be a postgresql:// URL for the target.");
  process.exit(1);
}

// --- read source via sqlite3 CLI if present, else via bun/node sqlite ---
let DatabaseSync;
try {
  ({ DatabaseSync } = await import("node:sqlite"));
} catch {
  console.error("[migrate] node:sqlite unavailable in this runtime; use Node >= 22.5.");
  process.exit(1);
}
const src = new DatabaseSync(sqliteFile, { readOnly: true });

const { Client } = await import("pg");
const pg = new Client({ connectionString: targetUrl });
await pg.connect();

const BOOLEAN_COLUMNS = new Set([
  "privacyProtected", "synthetic", "suspended", "active", "milestone",
  "publishingEnabled", "finalized", "ok",
]);
const TIMESTAMP_COLUMNS = new Set([
  "createdAt", "updatedAt", "approvedAt", "executedAt", "expiresAt",
  "consumedAt", "emailVerifiedAt", "lastHealthAt", "verifiedAt",
  "revokedAt", "deployedAt", "startedAt", "completedAt",
]);

function convert(column, value) {
  if (value === null || value === undefined) return null;
  if (Buffer.isBuffer(value) || value instanceof Uint8Array) return Buffer.from(value);
  if (BOOLEAN_COLUMNS.has(column)) return value === 1 || value === true || value === "1";
  if (TIMESTAMP_COLUMNS.has(column)) {
    const d = new Date(value);
    return Number.isNaN(d.getTime()) ? null : d;
  }
  return value;
}

const sourceTables = src
  .prepare("SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%' AND name != '_prisma_migrations'")
  .all()
  .map((r) => r.name);

const targetCols = new Map();
for (const t of sourceTables) {
  const res = await pg.query(
    "SELECT column_name FROM information_schema.columns WHERE table_schema='public' AND table_name=$1",
    [t],
  );
  if (res.rows.length) targetCols.set(t, res.rows.map((r) => r.column_name));
}

// Dependency order (parents before children) so FK constraints hold.
const ORDER = [
  "Tenant", "Member", "Counter", "EmailToken", "Case", "CaseEvent",
  "ActionReceipt", "AgentRun", "AgentStep", "ToolInvocation", "AgentCheckpoint",
  "IntegrationConnector", "ConnectorCredential", "IntegrationEvent",
  "WebhookEndpoint", "WebhookDelivery", "SyncCursor", "ExternalIdMap",
  "MappingProfile", "CommandReceipt", "McpServer", "McpToolGrant",
  "A2AAgent", "IntegrationAudit", "ChainNetwork", "ChainContract",
  "ProofBatch", "ProofBatchLeaf", "ChainAnchor", "WalletAccount",
  "ChainFeeRecord", "ChainHealthCheck", "WalletChallenge", "ChainIndexerCursor",
];
const ordered = [
  ...ORDER.filter((t) => sourceTables.includes(t)),
  ...sourceTables.filter((t) => !ORDER.includes(t)),
];

let grandTotal = 0;
for (const table of ordered) {
  const cols = targetCols.get(table);
  if (!cols) {
    console.log(`[migrate] skip ${table} (not in target schema)`);
    continue;
  }
  const rows = src.prepare(`SELECT * FROM "${table}"`).all();
  if (!rows.length) {
    console.log(`[migrate] ${table}: 0 rows`);
    continue;
  }
  const useCols = cols.filter((c) => c in rows[0]);
  const placeholders = useCols.map((_, i) => `$${i + 1}`).join(", ");
  const conflictCol = useCols.includes("id") ? "id" : useCols[0];
  const sql = `INSERT INTO "${table}" (${useCols.map((c) => `"${c}"`).join(", ")}) VALUES (${placeholders}) ON CONFLICT ("${conflictCol}") DO NOTHING`;
  for (const row of rows) {
    const values = useCols.map((c) => convert(c, row[c]));
    await pg.query(sql, values);
  }
  const after = Number((await pg.query(`SELECT COUNT(*)::int AS n FROM "${table}"`)).rows[0].n);
  const ok = after >= rows.length;
  console.log(`[migrate] ${table}: source=${rows.length} target=${after} ${ok ? "OK" : "MISMATCH"}`);
  if (!ok) process.exitCode = 1;
  grandTotal += rows.length;
}

src.close();
await pg.end();
console.log(`[migrate] done — ${grandTotal} rows processed.`);

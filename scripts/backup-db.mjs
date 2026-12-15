/**
 * Timestamped database backup for TAVYRA.
 *
 * Usage: bun run db:backup [-- --out=backups] [-- --keep=14]
 *
 * Phase 2 (2026-12-14): Postgres is the provider — backups are `pg_dump`
 * custom-format archives. Set PGHOST/PGPORT/PGUSER/PGPASSWORD (or embed them
 * in DATABASE_URL) and ensure pg_dump is on PATH (or set PG_DUMP_BIN).
 * The legacy SQLite file-copy path is retained only so the frozen pre-
 * migration backup (db/custom.db) can still be re-copied if ever needed.
 */
import { execFileSync } from "node:child_process";
import { copyFileSync, existsSync, mkdirSync, readFileSync, readdirSync, rmSync, statSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");

function loadDotEnv() {
  const envPath = join(root, ".env");
  if (!existsSync(envPath)) return;
  for (const line of readFileSync(envPath, "utf8").split(/\r?\n/)) {
    const match = line.match(/^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*)\s*$/);
    if (match && process.env[match[1]] === undefined) process.env[match[1]] = match[2];
  }
}

const args = process.argv.slice(2);
const opt = (name, fallback) => {
  const hit = args.find((a) => a.startsWith(`--${name}=`));
  return hit ? hit.slice(name.length + 3) : fallback;
};

const outDir = resolve(root, opt("out", "backups"));
const keep = Number.parseInt(opt("keep", "14"), 10);

loadDotEnv();
const databaseUrl = (process.env.DATABASE_URL ?? "").trim().replace(/^["']|["']$/g, "");
mkdirSync(outDir, { recursive: true });
const stamp = new Date().toISOString().replace(/[:.]/g, "-");

let target;
if (/^postgres(ql)?:\/\//.test(databaseUrl)) {
  target = join(outDir, `tavyra-${stamp}.dump`);
  const pgDump = process.env.PG_DUMP_BIN ?? "pg_dump";
  execFileSync(pgDump, ["-Fc", "-f", target, databaseUrl], { stdio: "inherit" });
} else if (databaseUrl.startsWith("file:")) {
  // Legacy path: frozen pre-Phase-2 SQLite file only.
  const rawPath = databaseUrl.slice("file:".length).replace(/^file:/, "");
  const dbPath = /^[A-Za-z]:[\\/]/.test(rawPath)
    ? rawPath
    : rawPath.startsWith("/") || rawPath.startsWith("\\")
      ? resolve(`/${rawPath.replace(/^\/+/, "")}`)
      : resolve(join(root, "prisma"), rawPath);
  if (!existsSync(dbPath)) {
    console.error(`[backup-db] database file not found: ${dbPath}`);
    process.exit(1);
  }
  target = join(outDir, `tavyra-${stamp}.db`);
  copyFileSync(dbPath, target);
} else {
  console.error("[backup-db] DATABASE_URL must be postgresql:// (or legacy file: for the frozen SQLite backup).");
  process.exit(1);
}

const { size } = statSync(target);
console.log(`[backup-db] -> ${target} (${size} bytes)`);

const backups = readdirSync(outDir)
  .filter((name) => /^tavyra-.*\.(dump|db)$/.test(name))
  .sort();
while (backups.length > keep) {
  const old = backups.shift();
  rmSync(join(outDir, old));
  console.log(`[backup-db] pruned ${old}`);
}

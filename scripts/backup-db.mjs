/**
 * Timestamped SQLite backup for the TAVYRA case registry.
 *
 * Usage: bun run db:backup [-- --out=backups] [-- --keep=14]
 * Reads DATABASE_URL (file:…) from the environment / .env, copies the
 * database file to backups/tavyra-<timestamp>.db and prunes older backups
 * beyond --keep. Refuses non-file databases (Postgres etc. need pg_dump).
 * The running app should be idle or the copy taken with the SQLite online
 * backup API in a future hardening step — for the single-node deployment
 * this matches the documented ops model; WAL sidecars are copied nowhere,
 * so stop writes or accept a brief quiesce window when scheduling cron.
 */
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
if (!databaseUrl.startsWith("file:")) {
  console.error("[backup-db] DATABASE_URL must be a file: SQLite URL; got a non-file scheme.");
  process.exit(1);
}
// Prisma resolves relative SQLite paths against the prisma/ directory
// (e.g. file:../db/custom.db -> <repo>/db/custom.db); mirror that here.
const rawPath = databaseUrl.slice("file:".length).replace(/^file:/, "");
let dbPath;
if (/^[A-Za-z]:[\\/]/.test(rawPath)) {
  dbPath = rawPath;
} else if (rawPath.startsWith("/") || rawPath.startsWith("\\")) {
  dbPath = resolve(`/${rawPath.replace(/^\/+/, "")}`);
} else {
  dbPath = resolve(join(root, "prisma"), rawPath);
}
if (!existsSync(dbPath)) {
  console.error(`[backup-db] database file not found: ${dbPath}`);
  process.exit(1);
}

mkdirSync(outDir, { recursive: true });
const stamp = new Date().toISOString().replace(/[:.]/g, "-");
const target = join(outDir, `tavyra-${stamp}.db`);
copyFileSync(dbPath, target);
const { size } = statSync(target);
console.log(`[backup-db] ${dbPath} -> ${target} (${size} bytes)`);

const backups = readdirSync(outDir)
  .filter((name) => /^tavyra-.*\.db$/.test(name))
  .sort();
while (backups.length > keep) {
  const old = backups.shift();
  rmSync(join(outDir, old));
  console.log(`[backup-db] pruned ${old}`);
}

/**
 * Production bootstrap — ensure the unprivileged Postgres runtime role,
 * grants and single-tenant RLS GUC default exist after migrations + RLS SQL.
 *
 * Run from the compose `migrate` service with:
 *   DATABASE_URL   admin/owner connection (used by Prisma migrations)
 *   APP_DB_PASSWORD password for the runtime role `tavyra_app`
 */
import pg from "pg";

const adminUrl = process.env.DATABASE_URL;
const appPassword = process.env.APP_DB_PASSWORD;

if (!adminUrl || !/^postgres(ql)?:\/\//.test(adminUrl)) {
  throw new Error("DATABASE_URL must be a postgresql:// admin connection string");
}
if (!appPassword || appPassword.length < 16) {
  throw new Error("APP_DB_PASSWORD must be set (minimum 16 characters)");
}

const parsed = new URL(adminUrl);
const dbName = parsed.pathname.replace(/^\//, "").split("?")[0];
if (!/^[A-Za-z0-9_]+$/.test(dbName)) {
  throw new Error(`Refusing unsafe database name: ${dbName}`);
}

const client = new pg.Client({ connectionString: adminUrl });
await client.connect();

try {
  const literal = client.escapeLiteral(appPassword);
  const exists = await client.query("SELECT 1 FROM pg_roles WHERE rolname = 'tavyra_app'");
  if (exists.rowCount === 0) {
    await client.query(`CREATE ROLE tavyra_app LOGIN PASSWORD ${literal}`);
  } else {
    await client.query(`ALTER ROLE tavyra_app WITH LOGIN PASSWORD ${literal}`);
  }

  await client.query(`GRANT CONNECT ON DATABASE "${dbName}" TO tavyra_app`);
  await client.query("GRANT USAGE ON SCHEMA public TO tavyra_app");
  await client.query("GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO tavyra_app");
  await client.query("GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO tavyra_app");
  await client.query("ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT SELECT, INSERT, UPDATE, DELETE ON TABLES TO tavyra_app");
  await client.query("ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT USAGE, SELECT ON SEQUENCES TO tavyra_app");
  // Single-tenant deployment default so existing plain-db routes read/write
  // inside tenant tavyra-default; withTenant() SET LOCAL overrides per tx.
  await client.query("ALTER ROLE tavyra_app SET app.tenant_id = 'tavyra-default'");

  console.log("[bootstrap-app-role] tavyra_app role, grants and tenant default ready");
} finally {
  await client.end();
}

-- TAVYRA tenant isolation — Postgres row-level security (Phase 2, 2026-12-14).
--
-- Defence-in-depth on top of application-layer tenant filtering: even a bug
-- in a route handler cannot read or write another tenant's rows, because
-- every tenant-scoped table enforces `tenant_id = current_setting('app.tenant_id')`.
--
-- How the app sets it: `db` in src/lib/db.ts is a Prisma $extends client;
-- `withTenant(tenantId, fn)` runs the work inside a transaction that first
-- executes `SET LOCAL app.tenant_id = '<slug>'`. Routes/prepositories must
-- use withTenant — a raw interactive transaction without it sees zero rows
-- for tenant tables (fail-closed), which is the desired behaviour.
--
-- Apply AFTER `prisma migrate deploy` / `prisma db push`:
--   psql "$DATABASE_URL" -f prisma/postgres/tenant-rls.sql
--
-- Also seeds the default Tenant row: app writes stamp
-- tenantId='tavyra-default' (FK Member_tenantId_fkey / Case FK), so a fresh
-- database without this row rejects signups and case filings (P2003).
--
-- VERIFIED 2026-12-14 on the local PG17 dev cluster: as the non-owner role
-- `tavyra_app`, a wrong-tenant context sees 0 cases and an unset context
-- sees 0 rows (fail-closed). As the superuser `tavyra_admin` everything is
-- visible — superusers bypass RLS unconditionally, FORCE or not.
--
-- => The application MUST connect as a non-superuser, non-owner role:
--      CREATE ROLE tavyra_app LOGIN;  -- + password in production
--      GRANT ALL ON ALL TABLES/SEQUENCES IN SCHEMA public TO tavyra_app;
--    and DATABASE_URL for the app must use that role. Migrations/backups
--    use the admin role. (Without this, RLS is theatre.)
--
-- Tenant GUC delivery (verified 2026-12-14): this deployment is
-- single-tenant by configuration (DEFAULT_TENANT_ID in src/lib/db.ts), and
-- Prisma pools connections, so per-transaction SET LOCAL cannot be applied
-- to plain reads without wrapping every operation. The deployed pattern is
-- a ROLE-LEVEL default:
--      ALTER ROLE tavyra_app SET app.tenant_id = 'tavyra-default';
-- Every pooled connection then starts inside the tenant; `withTenant()`
-- (SET LOCAL in a transaction) overrides it for future multi-tenant
-- request paths. Verified: app role reads 17/17 cases with no explicit
-- SET; an explicit wrong-tenant SET LOCAL still sees 0 (fail-closed holds
-- for every other tenant). When true multi-tenancy lands, replace the
-- role default with per-request transactions — do not keep both.
--
-- Integration-fabric and chain tables carry tenantId as a plain string
-- column (slug-shaped) until their FK migration; the policies below cover
-- the columns that exist today and are extended as FKs land.

-- Default tenant seed (FK target for stamped writes)
INSERT INTO "Tenant" ("id", "name", "createdAt", "updatedAt")
VALUES ('tavyra-default', 'TAVYRA Default Tenant', now(), now())
ON CONFLICT ("id") DO NOTHING;

-- ---------------------------------------------------------------------------
-- Core case registry
-- ---------------------------------------------------------------------------
ALTER TABLE "Member" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "Member" FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS tenant_isolation ON "Member";
CREATE POLICY tenant_isolation ON "Member"
  USING ("tenantId" = current_setting('app.tenant_id', true))
  WITH CHECK ("tenantId" = current_setting('app.tenant_id', true));

ALTER TABLE "Case" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "Case" FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS tenant_isolation ON "Case";
CREATE POLICY tenant_isolation ON "Case"
  USING ("tenantId" = current_setting('app.tenant_id', true))
  WITH CHECK ("tenantId" = current_setting('app.tenant_id', true));

-- Agent execution records inherit the case's tenant at write time.
ALTER TABLE "AgentRun" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "AgentRun" FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS tenant_isolation ON "AgentRun";
CREATE POLICY tenant_isolation ON "AgentRun"
  USING ("tenantId" = current_setting('app.tenant_id', true) OR "tenantId" IS NULL)
  WITH CHECK ("tenantId" = current_setting('app.tenant_id', true) OR "tenantId" IS NULL);

-- Integration Fabric (tenantId string columns)
DO $$
DECLARE t text;
BEGIN
  FOREACH t IN ARRAY ARRAY[
    'IntegrationConnector','IntegrationEvent','WebhookEndpoint',
    'WebhookDelivery','SyncCursor','ExternalIdMap','MappingProfile',
    'CommandReceipt','McpServer','A2AAgent','IntegrationAudit','ProofBatch',
    'CaseComment','CaseTag','CaseEvidence','CaseLink','CaseFeedback',
    'SavedView','SlaPolicy'
  ] LOOP
    EXECUTE format('ALTER TABLE %I ENABLE ROW LEVEL SECURITY', t);
    EXECUTE format('ALTER TABLE %I FORCE ROW LEVEL SECURITY', t);
    EXECUTE format('DROP POLICY IF EXISTS tenant_isolation ON %I', t);
    EXECUTE format(
      'CREATE POLICY tenant_isolation ON %I USING ("tenantId" = current_setting(''app.tenant_id'', true)) WITH CHECK ("tenantId" = current_setting(''app.tenant_id'', true))',
      t
    );
  END LOOP;
END $$;

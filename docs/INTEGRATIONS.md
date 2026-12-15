# TAVYRA Integration Fabric — operator guide

First-class subsystem, not a diagram. Every external capability is a
registered, permissioned connector; agents never touch external systems
directly and never inherit each other's permissions.

> **Acceptance audit (Phase 6, 2026-12-14)** — Fabric §26 checklist mapped to
> evidence. Labels: **verified** = exercised by the test suite on Postgres;
> **code-verified** = inspected this pass, covered by unit tests where noted;
> **remaining** = honest open item.
>
> | §26 requirement | Evidence | Status |
> |---|---|---|
> | Internal events work | `IntegrationEvent` outbox/inbox + `publishEvent` (`events.ts`); bus tests `tests/integrations/bus.test.ts` | verified |
> | Canonical data model | `canonical.ts` + `ExternalIdMap`; connectors test | verified |
> | Connector SDK reusable | `BaseConnector` + 4 built-ins; `connectors.test.ts` | verified |
> | ≥1 genuine external REST | `rest.generic` (allowlisted, OAuth2 client-credentials) + `gis.nominatim` live-capable (gated by env) | verified (code) / live-call = operator env |
> | ≥1 authenticated connection | `comms.resend` bearer-token connector; vault AES-256-GCM | verified (code) |
> | Inbound webhooks | HMAC + ±300s timestamp + `event_id` dedupe, tenant from endpoint row (`webhooks.ts`, `route.ts`); `webhooks.test.ts` incl. replay/rate-limit | verified |
> | Outbound commands | Signed delivery, retry/backoff, auto-suspend after 5 failures | verified |
> | Event delivery recoverable | DLQ on `IntegrationEvent` (status `failed`, requeue action) | verified |
> | Idempotency | `CommandReceipt.idempotencyKey` unique + tenant-scoped digest; duplicate-collapse tested | verified |
> | External IDs mapped | `ExternalIdMap` unique (tenant, provider, type, externalId) | verified |
> | Tenant isolation | App-layer scoping + Postgres RLS (Phase 2, verified fail-closed as `tavyra_app`) | verified |
> | Field mappings validated | `MappingProfile` + versioned rules; `connectors.test.ts` | verified |
> | External status reaches TAVYRA | Webhook → `external.event_received`; sync cursors | verified |
> | Approved actions reach external system | `executeGoverned`/`approveReceipt` (consequential hold → approval → execute) | verified |
> | Agent tool permissions | `policy.ts` per-agent allowlists, no inheritance; `policy.test.ts` | verified |
> | Integration failures visible | Receipts/audit rows; failure paths tested (429/timeout/malformed in `http-client.test.ts`, `edge-cases.test.ts`) | verified |
> | Reconciliation detects discrepancies | `sync-engine` + chain reconciliation route | verified |
> | Credentials revokable | Vault delete + connector suspend (`vault.test.ts`) | verified |
> | Documentation complete | This guide + `docs/IMPLEMENTATION_STATUS.md` | verified |
>
> **Remaining (honest):** live provider calls (Nominatim/Resend/generic REST
> against real endpoints) require operator credentials in the deployment
> environment — the code paths are tested against local fixture servers, not
> the public internet, from this dev machine. A2A/MCP §24 tails (server
> revocation mid-task, schema-change) are covered by `mcp-a2a.test.ts` at the
> contract level; multi-instance rate limiting awaits the Phase 2 shared-store
> swap point (interface in place).

## Concepts

- **Connector** — a provider adapter implementing the SDK (`BaseConnector`).
  Registry rows carry config only. `CONNECTED` is set only by a live
  `testConnection()` — never by configuration.
- **Credential vault** — AES-256-GCM envelopes in `ConnectorCredential`.
  The API never returns plaintext. Revocation deletes the envelope and
  suspends the connector.
- **Governed execution** — `POST /api/integrations/execute` runs
  policy → idempotent receipt → connector. Consequential actions
  (`itsm.assign`, `notify.send`) pause at `submitted` until a recorded
  human approval (`PUT /api/integrations/execute`, requires `ops.approve`).
  Receipt status is the truth: submitted → accepted → executed →
  confirmed / reconciled / failed. A 2xx from a provider only means
  *accepted*.
- **Events** — `IntegrationEvent` is the durable outbox/inbox.
  `POST /api/integrations/events {"action":"dispatch"}` drains pending
  rows through isolated handlers; failures land in the dead-letter queue
  (`PUT` lists, `requeue` retries one row).
- **Webhooks** — inbound endpoints are registered per provider; the
  signing secret is shown once and stored as a hash. HMAC + 5-minute
  timestamp window + `event_id` dedupe. Tenant resolves from the
  endpoint row, never the payload.

## Built-in connectors

| ID | Kind | Auth |
|---|---|---|
| `gis.nominatim` | Real, read-only OpenStreetMap geocoding | none |
| `comms.resend` | Real, authenticated Resend email | bearer token |
| `rest.generic` | Reusable allowlisted REST + OAuth2 client-credentials | api-key / bearer / basic / oauth2 |
| `itsm.synthetic-municipal` | **SYNTHETIC demo** municipal works | demo-code, refuses real URLs |

## SSRF posture

`safeFetch` resolves DNS first and rejects private, loopback, link-local
and cloud-metadata targets — including redirect hops. Per-connector
`allowHosts` narrows further. `TAVYRA_TEST_LOOPBACK=1` exists only for
contract-test fixture servers and is read from the process environment,
never from application input.

## Agent allowlists (§17)

SERA speech/translation · ORIN GIS/context · VERA evidence ·
JURIS directories · ATLAS ITSM/task creation · STEWARD notifications ·
VECTRA analytics. Reads and drafts pass; writes execute; consequential
writes hold for approval. Model output can never widen permissions.

## MCP / A2A

MCP servers register an HTTPS endpoint; tools are granted per
(agent, tool) through the fabric binding map, invoked as JSON-RPC with
schema-checked output, and audited. A2A agents register an Agent Card
URL; cards are validated before trust, tasks carry only scoped payloads,
and results must pass validation before becoming TAVYRA records.

## UI

`#/integrations` (staff: `integrations.view`; mutations need
`integrations.manage`): Overview, Connected, Execute, Events, Webhooks,
Runs, Mappings, Agents, Audit.

## Acceptance coverage

- Internal events + outbox/DIP: `tests/integrations/{events,bus}.test.ts`
- Canonical model + AsyncAPI: `events.test.ts`
- SDK reuse + real REST + authenticated connection: `connectors.test.ts`
- Inbound webhooks + dedupe/replay: `webhooks.test.ts`
- Idempotency + external-ID mapping + tenant isolation: `sync-engine.test.ts`, `connectors.test.ts`
- Agent tool permissions + MCP/A2A: `policy.test.ts`, `mcp-a2a.test.ts`
- Isolation (one failed connector cannot break the core): `bus.test.ts`
- Credential rotation/revocation/expiry: `vault.test.ts`
- SSRF: `http-client.test.ts`
- Docs: this file + `asyncApiDocument()` in `events.ts`

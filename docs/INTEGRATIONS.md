# TAVYRA Integration Fabric — operator guide

First-class subsystem, not a diagram. Every external capability is a
registered, permissioned connector; agents never touch external systems
directly and never inherit each other's permissions.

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

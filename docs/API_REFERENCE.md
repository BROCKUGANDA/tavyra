# TAVYRA API reference

Live OpenAPI 3.1 document: **https://tavyra.aiazimara.com/api/openapi**

All successful responses use the standard envelope: payload fields plus
`meta: { request_id, trace_id, schema_version }`. Errors return `{ error, problem }`
with an RFC-9457-style problem object. Authentication uses the HttpOnly
`tvy_session` cookie; mutating requests require a same-origin `Origin` header.

## Cases & intake

| Method & path | Access | Purpose |
|---|---|---|
| `GET /api/cases` | signed-in | Own cases with `q`, `stage`, `priority`, `category`, `tag`, `assignedTo`, `archived`, `sla`, `sort`, `order`, `limit`, `cursor` filters. Staff use `/api/cases/triage` for the registry queue. |
| `POST /api/cases` | intake.submit | Submit a governed signal. Requires `Idempotency-Key`; returns language/sentiment/category/risk breakdown and clarification questions. |
| `POST /api/cases/preview` | intake.submit | Dry-run deterministic intake analysis with duplicate candidates; no persistence. |
| `GET /api/cases/{id}` | owner or staff | Case detail: events, comments, tags, evidence, links, feedback, SLA, checksum validity, policy decisions. |
| `PATCH /api/cases/{id}` | staff (approval-gated actions) | `assign`, `escalate`, `reopen`, `archive`, `restore`, `set_due`, `set_priority`, `tags`, `outcome`. Every change appends a chained event. |
| `GET/POST /api/cases/{id}/comments` | owner or staff | Comments with `participants` or `staff` visibility. |
| `GET/POST /api/cases/{id}/evidence` | owner or staff | Evidence metadata (label, kind, URL, SHA-256, status). |
| `GET/POST /api/cases/{id}/links` | owner / staff (write: staff) | Link cases as `related`, `duplicate` or `blocks`; duplicate links update `duplicateOfRef`. |
| `GET/POST /api/cases/{id}/feedback` | owner or staff (write: owner) | Reporter rating 1–5 plus optional comment after execution/resolution. |
| `GET /api/cases/{id}/integrity` | owner or staff | Verifies the event hash chain and recomputes the content checksum. |
| `GET /api/cases/{id}/dossier?format=html\|md\|json` | owner or staff | Printable HTML, Markdown or JSON case dossier. |
| `POST /api/cases/{id}/notify` | staff (ops.view) | Emails the verified reporter about execution/resolution (respects notification preference). |
| `GET /api/cases/export?format=csv\|json` | cases.view | Members export own cases; staff export the staff-visible registry. |
| `POST /api/cases/bulk` | staff (ops.view) | Bulk assign, priority, tag, archive or restore up to 50 cases. |
| `GET /api/cases/triage` | staff (ops.view) | SLA-enriched triage queue ordered by overdue/due-soon/priority. |

## Workspace, search & analytics

| Method & path | Access | Purpose |
|---|---|---|
| `GET/POST/DELETE /api/saved-views` | signed-in member | List, create/update and delete saved filter presets. |
| `GET /api/search?q=` | cases.view | Search cases, comments/tags and policies. |
| `GET /api/activity` | cases.view | Recent hash-chained events (staff registry or own cases). |
| `GET /api/notifications` | cases.view | Derived SLA overdue/due-soon/unassigned/feedback notices. |
| `GET /api/analytics/summary` | analytics.view | Live registry aggregates. |
| `GET /api/analytics/advanced` | analytics.view | SLA, aging, time series, matrix, workload, language, sentiment, feedback. |
| `GET /api/analytics/export?format=csv\|json` | analytics.view | Export advanced analytics. |
| `GET /api/agents/runs` | tokens: ops.view | Recent agent runs plus stage benchmarks. |
| `GET /api/agents/runs/{id}` | ops.view | Run steps, tool invocations and checkpoints. |

## Governance, account & system

| Method & path | Access | Purpose |
|---|---|---|
| `GET/POST /api/governance/policies` | signed-in | Versioned policy catalog with role decisions; POST simulates an action. |
| `GET /api/governance/retention` | signed-in | Retention and privacy rules. |
| `GET /api/account/export` | signed-in | Download account, cases, events, comments, evidence, feedback and saved views. |
| `GET/PATCH /api/account/preferences` | signed-in member | Notification, language and timezone preferences. |
| `GET /api/audit` | ops.view | Recent case events and integration audit entries. |
| `POST /api/integrations/webhooks/{id}/retry` | integrations.manage | Requeue a failed or suspended outbound delivery. |
| `GET /api/ops/overview` | ops.view | Operational counts, feature flags and backup metadata. |
| `GET /api/status` | public | Service/database health, feature flags, operational links. |
| `GET /api/openapi` | public | OpenAPI 3.1 JSON document. |

## Operational scripts

- `scripts/r2-backup.mjs` — dependency-free R2 S3 helper: `upload`, `list`, `prune`, `check`.
- `deploy/hetzner/backup-postgres.sh` — nightly Postgres dump, 14-day local retention, R2 upload and 30-day remote pruning.
- `scripts/prod-smoke.mjs` — production smoke checks (`GET /`, `/api/health`, `/auth`, guard redirect, 401 APIs).

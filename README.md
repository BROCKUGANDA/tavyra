# TAVYRA — The Living Relay

**Civic intelligence infrastructure.** TAVYRA turns community reports into
private, persistent, accountable cases. A deterministic intake agent
normalizes and redacts each report, scores urgency, checks for duplicates,
and records every step on a verifiable hash chain — then a human operator
proposes, approves, executes and verifies the response. Nothing is
"resolved" on an agent's say-so.

Status: **v1.1 functional prototype** (see "Honest status" below). Built for
the **Create AI Agents Championship (Dubai)** under **Best Societal AI
Agent** — assessment in [`docs/CHAMPIONSHIP_AUDIT.md`](docs/CHAMPIONSHIP_AUDIT.md).
Live: **https://tavyra.aiazimara.com**

- **Demo video (52s):** [`submission/TAVYRA_Pitch_Demo.mp4`](submission/TAVYRA_Pitch_Demo.mp4)
  (WebM: [`submission/TAVYRA_Pitch_Demo.webm`](submission/TAVYRA_Pitch_Demo.webm))
- **Pitch deck:** [`submission/TAVYRA_Pitch_Deck.pptx`](submission/TAVYRA_Pitch_Deck.pptx)
- **Judge pack:** [`submission/JUDGE_READY_PACK.md`](submission/JUDGE_READY_PACK.md)
  · **Judge briefing:** <https://tavyra.aiazimara.com/judge>
  · **Status:** <https://tavyra.aiazimara.com/status>
  · **Privacy:** <https://tavyra.aiazimara.com/privacy>
- **Relay Workspace (100 new features):** [`docs/FEATURES.md`](docs/FEATURES.md)
  · **API reference:** [`docs/API_REFERENCE.md`](docs/API_REFERENCE.md)
  · **OpenAPI:** <https://tavyra.aiazimara.com/api/openapi>
  · **Deployment:** [`docs/DEPLOYMENT.md`](docs/DEPLOYMENT.md)
  · **Production config:** [`docs/PRODUCTION_CONFIG.md`](docs/PRODUCTION_CONFIG.md)

The **Relay Workspace** (`/app/workflow`) adds SLA triage, assignments,
escalation, archive/reopen, comments, evidence metadata, case links, reporter
feedback, printable dossiers, bulk actions, saved views, policy simulation,
integrity verification, advanced analytics, agent-run explorer, derived
notifications and audit trail across the API and UI. Production backups are
synced nightly to **Cloudflare R2** (`tavyra-backups`, 30-day retention) and
verified for restore with `pg_restore --list`.

## How it works

```
Resident report
  -> SERA  intake.receive        (receive + SHA-256 checksum)
  -> SERA  report.normalize      (Unicode/whitespace normalization, PII redaction)
  -> ORIN  incident.classify     (transparent risk score 0-100 -> priority)
  -> VERA  duplicate.search      (checks the reporter's latest 100 records)
  -> evidence review (human)
  -> ORIN  proposal.create       (templated response proposal)
  -> JURIS approval.record       (recorded human approval required)
  -> STEWARD workorder.execute   (simulated adapter today — see status)
  -> VERA  resolution.verify     (hash-chained, tamper-evident trail)
```

The agent is **deterministic by design** (`src/lib/agent-pipeline.ts`): no
LLM. For civic/safety reporting that is a feature — every decision is
reproducible, explainable (`reasons[]` on every classification) and auditable,
and personal data never leaves the server to a model provider. The
**Integration Fabric** (`src/lib/integrations/`) is where governed tool-use
lives: policy-checked connector execution with receipts, human-approval
holds for consequential actions, encrypted credentials, signed webhooks and
an SSRF-hardened HTTP client.

## Quickstart

Requires Bun or Node 20+, Docker (or a local Postgres 17), and network access
for dependencies.

```bash
bun install
cp .env.example .env        # then fill in the values below
bunx prisma generate
bunx prisma migrate deploy  # or `bun run db:push` for a disposable local DB
bun run dev:test            # http://localhost:3317
```

On Windows, `scripts/pg-dev.ps1 init` / `start` creates the local Postgres 17
cluster on `127.0.0.1:5433`. Production runs Postgres with RLS:

```bash
pwsh scripts/pg-dev.ps1 start                       # local dev cluster
node scripts/bootstrap-app-role.mjs                 # creates tavyra_app + grants
```

Required environment (see `.env.example` and `docs/PRODUCTION_CONFIG.md`):

| Variable | Notes |
|---|---|
| `DATABASE_URL` | Postgres connection string; production runtime uses `tavyra_app` (RLS-enforced), migrations use `tavyra_admin` |
| `SESSION_SECRET` | ≥32 random chars; **required** in production |
| `NEXT_PUBLIC_SITE_URL` | Canonical **HTTPS** origin; required in production builds |
| `DEMO_OPERATOR_SECRET` | ≥32-char code required for institutional demo logins in production; read-only tour stays open |
| `RESEND_API_KEY` / `RESEND_FROM` | Email verification + recovery mail; without it free signup returns 503 |
| `TAVYRA_RATE_LIMIT_STORE` | `db` in production (shared Postgres buckets); `memory` for single-instance dev |
| `TAVYRA_GEOCODE_ENABLED` | `true` enables Nominatim geocoding and live geocoded relay nodes |
| `WORKORDER_DISPATCH_URL` / `_SECRET` | Optional signed webhook for real work-order dispatch; blank = labelled simulation |

> ⚠️ `.env` and `db/*.db` are git-ignored and must never be committed. They
> were untracked in the Dec 2026 hardening pass — if this repo's history was
> ever shared, **rotate SESSION_SECRET, RESEND_API_KEY and
> DEMO_OPERATOR_SECRET** (values in old commits are compromised by definition).

## Verify

```bash
bun run build:tokens # token build + 84-pair WCAG 2.2 AA contrast audit
bun run typecheck    # tsc --noEmit
bun run lint         # eslint
bun run test         # vitest — 315 tests (unit + integration + benchmark)
bun run test:e2e     # playwright — 70 tests (lifecycle, quality, visual baselines)
bun run build        # production build (standalone output)
node scripts/prod-smoke.mjs https://tavyra.aiazimara.com
```

The labelled validation corpus for the intake agent lives in
`tests/agent-benchmark.test.ts` (priority accuracy, PII-redaction and latency
on synthetic cases — internal validation, not field-impact data).

## Layout

| Path | What |
|---|---|
| `src/app/` | Next.js app router shell + API routes (cases, session, operations, integrations, chain, webhooks) |
| `src/lib/agent-pipeline.ts` + `src/lib/relay-intel.ts` | The deterministic intake agent (normalize · redact · classify · checksum · language, sentiment, category suggestion, similarity, SLA) |
| `src/lib/case-events.ts` + `src/lib/case-export.ts` | Append-only hash-chained case events, checksum verification, CSV/JSON/dossier exports |
| `src/lib/policy-engine.ts` | Versioned 13-policy registry and action simulation for governed operations |
| `src/lib/server-auth.ts` | HMAC-signed sessions (HttpOnly, SameSite, Secure in prod) |
| `src/lib/integrations/` | Integration Fabric: connectors, governed execution, vault, webhooks, MCP/A2A registries |
| `src/lib/chain/` | Proof Relay: Merkle batches, Ethereum/Solana publishers (gated) |
| `packages/tavyra-design-system/` + `src/portal/` | Canonical design system package (tokens, assets, 3D, motion, components, patterns) + the App Router portal UI |
| `prisma/schema.prisma` | Members, cases/events, integration fabric, chain tables |
| `blockchain/` | Solidity registry + Solana program + cross-language proof engine |
| `docs/` | Design system, accessibility, integrations, edge cases, championship audit, deployment, production config |
| `deploy/hetzner/` + `scripts/r2-backup.mjs` | Production Docker Compose stack, nightly Postgres + Cloudflare R2 backup pipeline, env template, Traefik labels |
| `submission/` | Pitch deck, 52s demo video (also embedded on `/` and `/judge`), summary report, eligibility checklist, judge pack |

## Honest status

Deliberately stated plainly (full detail in `blockchain/MAINNET_RELEASE_REPORT.md`):

- **Live today:** account signup + email verification, private intake,
  persistent cases, hash-chained event trail, operator propose/approve/
  execute/verify lifecycle, Integration Fabric (incl. real Nominatim GIS and
  Resend connectors), wallet linking, multilingual urgency triage
  (EN/FR/SW/AR), live staff analytics (`/api/analytics/summary`), health
  probe (`/api/health`), timestamped DB backups (`bun run db:backup`), and a
  production `Dockerfile`.
- **Dispatch:** case execution sends a signed work-order webhook when
  `WORKORDER_DISPATCH_URL` is configured (delivery outcome recorded on the
  receipt); otherwise an explicitly-labelled simulation adapter runs. The
  governed path and durable state are identical either way.
- **Not deployed:** the Ethereum/Solana Proof Relay. Contracts/programs are
  built and tested locally (incl. anvil end-to-end), publishing is gated off
  (`CHAIN_ANCHOR_ENABLED=false`), and no mainnet component is complete.
  The off-chain hash chain is the live provenance mechanism.
- **Prototype limits:** single-node Postgres (`tavyra_app` + RLS; `db` rate
  limits for multi-request consistency), keyword-based urgency (EN/FR/SW/AR
  lexicons; script detection also covers Devanagari/Han/Cyrillic). Script CSP
  is nonce-based per request (`src/proxy.ts`); inline styles still allow
  `unsafe-inline` because Radix/design-system style attributes cannot carry
  nonces. External email/dispatch/LLM/chain integrations need operator
  credentials (see `docs/PRODUCTION_CONFIG.md`).
  Championship readiness (category fit, validation plan, submission pack):
  see `docs/CHAMPIONSHIP_AUDIT.md` and `submission/`.

## Deployment

Production runs on the Hetzner VPS behind Cloudflare at
**https://tavyra.aiazimara.com** (Coolify Traefik + Let's Encrypt, Postgres 17
with RLS, Docker Compose). Runbook: [`docs/DEPLOYMENT.md`](docs/DEPLOYMENT.md).
Required and optional environment values: [`docs/PRODUCTION_CONFIG.md`](docs/PRODUCTION_CONFIG.md).

## Licence

**Source-available commercial licence.** Copyright (c) 2026 TAVYRA (AI Azimara).
All rights reserved, including the exclusive rights to sell, license,
distribute and commercially exploit the software and assets. The public
repository is available for transparency, evaluation and competition review;
production, commercial, SaaS and redistribution use require a written
commercial licence. See [`LICENSE`](LICENSE) and
[`docs/IP_POSITION.md`](docs/IP_POSITION.md).

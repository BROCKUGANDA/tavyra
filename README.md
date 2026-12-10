# TAVYRA — The Living Relay

**Civic intelligence infrastructure.** TAVYRA turns community reports into
private, persistent, accountable cases. A deterministic intake agent
normalizes and redacts each report, scores urgency, checks for duplicates,
and records every step on a verifiable hash chain — then a human operator
proposes, approves, executes and verifies the response. Nothing is
"resolved" on an agent's say-so.

Status: **v1.0 functional prototype** (see "Honest status" below). Built for
the **Create AI Agents Championship (Dubai)** under **Best Societal AI
Agent** — assessment in [`docs/CHAMPIONSHIP_AUDIT.md`](docs/CHAMPIONSHIP_AUDIT.md).
Live: **https://tavyra.aiazimara.com**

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

Requires Bun or Node 20+ and (for dependencies) network access.

```bash
bun install
cp .env.example .env        # then fill in the values below
bun run db:push             # create the local SQLite schema (db/custom.db)
bun run dev:test            # http://localhost:3317
```

Required environment (see `.env.example` for the full list):

| Variable | Notes |
|---|---|
| `DATABASE_URL` | SQLite file URL, e.g. `file:./db/custom.db` |
| `SESSION_SECRET` | ≥32 random chars; **required** in production (app refuses to boot without it) |
| `NEXT_PUBLIC_SITE_URL` | Canonical **HTTPS** origin; required in production builds |
| `RESEND_API_KEY` / `RESEND_FROM` | Email verification + recovery mail |
| `DEMO_OPERATOR_SECRET` | In production, institutional demo identities need this ≥32-char code; read-only touring stays open |

> ⚠️ `.env` and `db/*.db` are git-ignored and must never be committed. They
> were untracked in the Dec 2026 hardening pass — if this repo's history was
> ever shared, **rotate SESSION_SECRET, RESEND_API_KEY and
> DEMO_OPERATOR_SECRET** (values in old commits are compromised by definition).

## Verify

```bash
bun run typecheck   # tsc --noEmit
bun run lint        # eslint
bun run test        # vitest — 178 tests (unit + integration + benchmark)
bun run test:e2e    # playwright — full lifecycle: signup -> intake -> ops -> verify
bun run build       # production build (standalone output)
```

The labelled validation corpus for the intake agent lives in
`tests/agent-benchmark.test.ts` (priority accuracy, PII-redaction and latency
on synthetic cases — internal validation, not field-impact data).

## Layout

| Path | What |
|---|---|
| `src/app/` | Next.js app router shell + API routes (cases, session, operations, integrations, chain, webhooks) |
| `src/lib/agent-pipeline.ts` | The deterministic intake agent (normalize · redact · classify · checksum) |
| `src/lib/case-events.ts` | Append-only hash-chained case events + verification |
| `src/lib/server-auth.ts` | HMAC-signed sessions (HttpOnly, SameSite, Secure in prod) |
| `src/lib/integrations/` | Integration Fabric: connectors, governed execution, vault, webhooks, MCP/A2A registries |
| `src/lib/chain/` | Proof Relay: Merkle batches, Ethereum/Solana publishers (gated) |
| `src/portal/` + `src/ds/` | Single-route portal UI on the original TAVYRA design system |
| `prisma/schema.prisma` | Members, cases/events, integration fabric, chain tables |
| `blockchain/` | Solidity registry + Solana program + cross-language proof engine |
| `docs/` | Design system, accessibility, integrations, edge cases, championship audit |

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
- **Prototype limits:** SQLite single-node store, in-memory rate limits
  (single instance), keyword-based urgency (EN/FR/SW/AR lexicons; script
  detection also covers Devanagari/Han/Cyrillic). Script CSP is nonce-based
  per request (`src/proxy.ts`); inline styles still allow `unsafe-inline`
  because Radix/design-system style attributes cannot carry nonces.
  Championship readiness (category fit, validation plan, submission pack):
  see `docs/CHAMPIONSHIP_AUDIT.md` and `submission/`.

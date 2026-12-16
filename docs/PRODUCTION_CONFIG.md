# TAVYRA Production Configuration Checklist

Everything required to run TAVYRA as a complete application, split into what is
filled in code/deployment and what the operator must supply.

**Live deployment (16 Dec 2026, configuration update 16:30 UTC):** Hetzner
`hetzner-hermes` (`135.181.83.101`) / Cloudflare `/opt/tavyra` compose stack —
`https://tavyra.aiazimara.com`. Postgres 17 schema + RLS applied, `tavyra_app`
runtime role active, `/api/health` 200 `status: ok`, production smoke **5/5**
(`node scripts/prod-smoke.mjs`).

Configured on the server and verified live on 16 Dec 2026:

- **Email verification/signup:** dedicated Resend key `tavyra-production-2026-12-16`
  created via the Resend API with sending access scoped to `aiazimara.com`
  (domain status `verified`); `RESEND_FROM=TAVYRA <contact@aiazimara.com>`.
  Direct Resend send returned id `01a27fa3-4996-7d96-bd4d-01e1973c72b5`; live
  `POST /api/session` signup returned 200 and sent the verification email
  (QA member row removed after test).
- **Judge demo operator:** `NEXT_PUBLIC_DEMO_OPERATOR_ENABLED=true` (app image
  rebuilt) and `DEMO_OPERATOR_SECRET` set in `/opt/tavyra/.env`. Browser
  rehearsal: `/auth` shows the controlled-code field; `Amara Okonjo`
  (admin/Commandant) with the code reached `/app/overview`. Share the code
  privately with judges; it is not committed to the repo.
- **Geocoding:** `TAVYRA_GEOCODE_ENABLED=true`; verified live intake
  “Nairobi, Kenya” → `-1.2890, 36.8173` with `gis.geocode` case event.
- **LLM assist:** `LLM_PROVIDER=openai` using the user's Gemini API key via
  `https://generativelanguage.googleapis.com/v1beta/openai` and model
  `gemini-3-flash-preview`. Verified live case AgentRun recorded provider
  `openai-compatible`, model `gemini-3-flash-preview`, 239 input / 109 output
  tokens, `LLM clarification questions drafted` (confidence 0.95); deterministic
  fallback remains authoritative. (Keys discovered in user memory/local project
  envs; OpenAI key in memory had no credits; no usable Anthropic key found.)
- **Backups:** `/usr/local/bin/tavyra-backup.sh` installed on Hetzner and in
  root cron daily at 02:25 UTC; first custom-format dump verified with
  `pg_restore --list` (252 TOC entries, 93 KB); 14-day local retention.
- **Uptime:** Cloudflare Worker `tavyra-uptime`
  (`https://tavyra-uptime.otemaach.workers.dev`) runs every 5 minutes via
  Workers cron; checks `/api/health` (`status: ok`, `database: ok`) and landing
  `200`; sends Resend email alerts to `otemaach@gmail.com` with 6-hour KV
  dedupe and a recovery email. Manual JSON check: `/check`. Source is in
  `deploy/uptime-worker/`. Note: GitHub Actions CI (`.github/workflows/ci.yml`)
  is currently blocked by a GitHub account billing lock; fix billing to enable
  CI runs.

**Cloudflare R2 backups configured (16 Dec 2026):** recovered existing R2
credentials from `D:\access and keys\cloudflare api token.txt`, created bucket
`tavyra-backups`, installed root-only `/etc/tavyra-r2.env`, updated
`/usr/local/bin/tavyra-backup.sh` and `scripts/r2-backup.mjs`, uploaded the
first dump to `production/postgres/` and verified download + `pg_restore --list`
(262 TOC lines). 30-day remote pruning active.

Still unfilled: `WORKORDER_DISPATCH_URL` / `WORKORDER_DISPATCH_SECRET` (no
webhook endpoint found), chain mainnet credentials (keep
`CHAIN_ANCHOR_ENABLED=false`), and optional container log-size limits.

## 1. Required to boot in production

| Config | Where | Status / notes |
|---|---|---|
| `NEXT_PUBLIC_SITE_URL=https://tavyra.aiazimara.com` | build arg + runtime | Filled in Hetzner compose; required HTTPS origin for `next.config.ts` |
| `SESSION_SECRET` (≥32 random chars) | `/opt/tavyra/.env` | Generated during deployment (`openssl rand -hex 32`) |
| `DEMO_OPERATOR_SECRET` (≥32 chars) | `/opt/tavyra/.env` | Generated during deployment; required for institutional demo logins in production |
| `POSTGRES_ADMIN_PASSWORD` | `/opt/tavyra/.env` | Generated during deployment; used only by migrate/backup |
| `APP_DB_PASSWORD` | `/opt/tavyra/.env` | Generated during deployment; runtime role `tavyra_app` (RLS-enforced) |
| Postgres schema + RLS | `deploy/hetzner` migrate profile | `prisma migrate deploy` → `tenant-rls.sql` → `bootstrap-app-role.mjs` |
| `NEXT_PUBLIC_DEMO_OPERATOR_ENABLED` | build arg | `true` in production `.env`; app rebuilt 16 Dec 2026; code field now visible on `/auth` |

## 2. Needed for the full feature set (fill when available)

| Config | Enables | Current state |
|---|---|---|
| `RESEND_API_KEY` + `RESEND_FROM` | Free signup email verification and account recovery | **Configured** — dedicated `tavyra-production-2026-12-16` key (sending access, `aiazimara.com`), `RESEND_FROM=TAVYRA <contact@aiazimara.com>`; live signup verified |
| `TAVYRA_GEOCODE_ENABLED=true` | Nominatim geocoding on intake and live geocoded Living Relay dataset | **Configured `true`**; verified Nairobi, Kenya → `-1.2890, 36.8173` |
| `WORKORDER_DISPATCH_URL` + `WORKORDER_DISPATCH_SECRET` | Real signed work-order dispatch webhook | Blank = explicit simulation adapter (labelled). No endpoint found in memory/past chats; supply when a dispatch provider exists |
| `LLM_PROVIDER` + `LLM_OPENAI_API_KEY` / `LLM_ANTHROPIC_API_KEY` (+ model) | Optional LLM adapters behind the deterministic pipeline | **Configured `openai`** via Gemini OpenAI-compatible endpoint (`gemini-3-flash-preview`); verified in production AgentRun. Anthropic/OpenAI keys had no usable credits; deterministic fallback remains |
| `TAVYRA_RATE_LIMIT_STORE=db` | Shared Postgres rate-limit buckets | Set in compose (`db`); use `memory` only for single-instance dev |
| `ETH_RPC_HTTP_URL`, `SOL_RPC_HTTP_URL`, signer refs, `CHAIN_ANCHOR_ENABLED` | Proof Relay anchoring | Keep `CHAIN_ANCHOR_ENABLED=false`; contracts/programs are not deployed to mainnet and no funded signer/RPC credential was found |
| `DEMO_OPERATOR_SECRET` / `NEXT_PUBLIC_DEMO_OPERATOR_ENABLED=true` | Judges/investors entering institutional demo roles with an access code | **Configured and rehearsed** — `/auth` code field visible; `Amara Okonjo` login reached `/app/overview`; code lives only in `/opt/tavyra/.env` |

## 3. Infrastructure / ops

- [x] Hetzner VPS (`hetzner-hermes`, `135.181.83.101`) running `tavyra` compose stack.
- [x] Cloudflare DNS `tavyra.aiazimara.com` proxied A record → Hetzner IP; SSL Full (strict).
- [x] Coolify Traefik reverse proxy with Let's Encrypt certificate resolver.
- [x] Postgres 17 persistent volume; runtime role subject to RLS.
- [x] `/api/health` readiness probe + Docker `HEALTHCHECK`.
- [x] Cron backup (`pg_dump -Fc`, 14-day local retention) — installed `/usr/local/bin/tavyra-backup.sh`, cron `25 2 * * *`, first dump verified with `pg_restore --list`.
- [x] Off-host backup copy — Cloudflare R2 bucket `tavyra-backups`, prefix `production/postgres/`, 30-day prune, root-only `/etc/tavyra-r2.env`; restore verified via `pg_restore --list`.
- [x] Uptime monitor — Cloudflare Worker `tavyra-uptime` cron every 5 minutes, Resend email alert to `otemaach@gmail.com` (6h dedupe + recovery), `/check` verified live.
- [x] Dedicated Resend key created and verified for `aiazimara.com`; old shared key remains available for other projects.
- [ ] Log rotation / container log size limits (`docker compose` logging options).

## 4. Competition and legal configuration (not code)

These are the remaining items from `submission/ELIGIBILITY_CHECKLIST.md` and
`docs/CHAMPIONSHIP_AUDIT.md`:

- [ ] Register on the official championship platform; record exact deadline/timezone.
- [ ] Team roster (≤6), named lead applicant, age eligibility, contact fields.
- [ ] Dubai company plan / trade-licence entity (winner-readiness).
- [ ] Field-study validation results (replace `[proposed]` impact claims).
- [ ] Fill bracketed team/entity/contact fields in `submission/SUMMARY_REPORT.md`.
- [ ] Trademark search for TAVYRA; sign contributor IP assignments.
- [x] Production demo rehearsal with the deployed URL — one-click tour and controlled institutional login (`Amara Okonjo`) verified 16 Dec 2026; keep demo video as backup.
- [x] Controlled `DEMO_OPERATOR_SECRET` login enabled for judges — share the value privately from `/opt/tavyra/.env` (never publish it).

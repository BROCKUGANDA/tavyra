# TAVYRA Production Configuration Checklist

Everything required to run TAVYRA as a complete application, split into what is
filled in code/deployment and what the operator must supply.

**Live deployment (16 Dec 2026):** Hetzner `hetzner-hermes` (`135.181.83.101`) /
Cloudflare `/opt/tavyra` compose stack — `https://tavyra.aiazimara.com`.
Postgres 17 schema + RLS applied, `tavyra_app` runtime role active, `/api/health`
200 `status: ok`, production smoke **5/5** (`node scripts/prod-smoke.mjs`).
Still unfilled on the server: `RESEND_API_KEY` (so free signup returns 503
until supplied), optional `TAVYRA_GEOCODE_ENABLED`, optional dispatch/LLM/chain
credentials. `NEXT_PUBLIC_DEMO_OPERATOR_ENABLED=false` (requires rebuild to
change).

## 1. Required to boot in production

| Config | Where | Status / notes |
|---|---|---|
| `NEXT_PUBLIC_SITE_URL=https://tavyra.aiazimara.com` | build arg + runtime | Filled in Hetzner compose; required HTTPS origin for `next.config.ts` |
| `SESSION_SECRET` (≥32 random chars) | `/opt/tavyra/.env` | Generated during deployment (`openssl rand -hex 32`) |
| `DEMO_OPERATOR_SECRET` (≥32 chars) | `/opt/tavyra/.env` | Generated during deployment; required for institutional demo logins in production |
| `POSTGRES_ADMIN_PASSWORD` | `/opt/tavyra/.env` | Generated during deployment; used only by migrate/backup |
| `APP_DB_PASSWORD` | `/opt/tavyra/.env` | Generated during deployment; runtime role `tavyra_app` (RLS-enforced) |
| Postgres schema + RLS | `deploy/hetzner` migrate profile | `prisma migrate deploy` → `tenant-rls.sql` → `bootstrap-app-role.mjs` |
| `NEXT_PUBLIC_DEMO_OPERATOR_ENABLED` | build arg | `false` by default; set `true` only if publishing a controlled demo access code |

## 2. Needed for the full feature set (fill when available)

| Config | Enables | Current state |
|---|---|---|
| `RESEND_API_KEY` + `RESEND_FROM` | Free signup email verification and account recovery | **Operator must supply a rotated Resend key.** Without it signup returns 503; the read-only tour still works |
| `TAVYRA_GEOCODE_ENABLED=true` | Nominatim geocoding on intake and live geocoded Living Relay dataset | Off by default; no key required, outbound network from container required |
| `WORKORDER_DISPATCH_URL` + `WORKORDER_DISPATCH_SECRET` | Real signed work-order dispatch webhook | Blank = explicit simulation adapter (labelled) |
| `LLM_PROVIDER` + `LLM_OPENAI_API_KEY` / `LLM_ANTHROPIC_API_KEY` (+ model) | Optional LLM adapters behind the deterministic pipeline | `none` default; deterministic core works without keys |
| `TAVYRA_RATE_LIMIT_STORE=db` | Shared Postgres rate-limit buckets | Set in compose (`db`); use `memory` only for single-instance dev |
| `ETH_RPC_HTTP_URL`, `SOL_RPC_HTTP_URL`, signer refs, `CHAIN_ANCHOR_ENABLED` | Proof Relay anchoring | Keep `CHAIN_ANCHOR_ENABLED=false`; contracts/programs are not deployed to mainnet |
| `DEMO_OPERATOR_SECRET` / `NEXT_PUBLIC_DEMO_OPERATOR_ENABLED=true` | Judges/investors entering institutional demo roles with an access code | Default off; use one-click tour publicly, or share the code privately with judges |

## 3. Infrastructure / ops

- [x] Hetzner VPS (`hetzner-hermes`, `135.181.83.101`) running `tavyra` compose stack.
- [x] Cloudflare DNS `tavyra.aiazimara.com` proxied A record → Hetzner IP; SSL Full (strict).
- [x] Coolify Traefik reverse proxy with Let's Encrypt certificate resolver.
- [x] Postgres 17 persistent volume; runtime role subject to RLS.
- [x] `/api/health` readiness probe + Docker `HEALTHCHECK`.
- [ ] Cron backup (`pg_dump -Fc`) + off-host copy retention.
- [ ] Uptime monitor pointed at `https://tavyra.aiazimara.com/api/health`.
- [ ] Rotate Resend key in dashboard before enabling signup.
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
- [ ] Production demo rehearsal with the deployed URL; keep demo video as backup.
- [ ] Decide whether to enable a controlled `DEMO_OPERATOR_SECRET` login for judges.

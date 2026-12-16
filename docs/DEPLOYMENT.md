# TAVYRA — Hetzner VPS Deployment

Canonical URL: **https://tavyra.aiazimara.com**

## Topology

| Layer | Where | Notes |
|---|---|---|
| DNS + TLS edge | Cloudflare zone `aiazimara.com` | Proxied A record `tavyra` → `135.181.83.101`; SSL mode **Full (strict)** |
| Public reverse proxy | `hetzner-hermes` (`135.181.83.101`) | Coolify Traefik (`coolify-proxy`) owns `:80/:443`; routes by Docker labels on the external `coolify` network; Let's Encrypt HTTP-01 resolver `letsencrypt` |
| Application | Docker container `deploy/tavyra` in `/opt/tavyra` | Next.js standalone server on port 3000; internal only, no host port published |
| Database | Docker container `deploy/tavyra-db` (`postgres:17-alpine`) | Private compose network; persistent volume `deploy_tavyra-db` |
| Database role | `tavyra_app` (non-owner, RLS enforced) | Password in `/opt/tavyra/.env`; role default `app.tenant_id = 'tavyra-default'`; migrations/RLS run as `tavyra_admin` |

## Files in this repo

- `deploy/hetzner/docker-compose.yml` — app + Postgres + one-shot `migrate` profile + Traefik labels.
- `deploy/hetzner/env.example` — production env template.
- `scripts/bootstrap-app-role.mjs` — creates/updates `tavyra_app`, grants, tenant GUC default.
- `scripts/prod-smoke.mjs` — post-deploy health/guard/SSR smoke checks.

## First deploy (on the VPS)

```bash
git clone https://github.com/BROCKUGANDA/tavyra.git /opt/tavyra
cd /opt/tavyra
cp deploy/hetzner/env.example .env
# Fill .env: generate SESSION_SECRET, DEMO_OPERATOR_SECRET and DB passwords with:
#   openssl rand -hex 32
chmod 600 .env

docker compose -f deploy/hetzner/docker-compose.yml --env-file .env build app migrate
docker compose -f deploy/hetzner/docker-compose.yml --env-file .env up -d db
docker compose -f deploy/hetzner/docker-compose.yml --env-file .env run --rm migrate
docker compose -f deploy/hetzner/docker-compose.yml --env-file .env up -d app
```

The `migrate` service runs:

1. `prisma migrate deploy` (admin connection)
2. `prisma db execute --file prisma/postgres/tenant-rls.sql` (RLS policies + default Tenant row)
3. `scripts/bootstrap-app-role.mjs` (runtime role, grants, role-level tenant GUC)

## DNS and certificate

```bash
# Cloudflare DNS record for tavyra must be:
#   A  tavyra  -> 135.181.83.101  (proxied)
cf dns records list -z aiazimara.com | jq '.[] | select(.name=="tavyra.aiazimara.com")'
```

Traefik obtains the certificate via HTTP-01 for `tavyra.aiazimara.com`. Cloudflare SSL/TLS mode must be **Full (strict)** once the origin certificate is issued. First request may take a few seconds while Traefik provisions the cert.

> **ACME / WAF note (applied 16 Dec 2026):** the zone WAF custom rule
> "Block .env/.git/wp probes" originally also blocked
> `/.well-known/acme-challenge`, which prevented HTTP-01 issuance while
> Cloudflare was proxied. That clause was removed and the certificate was
> issued with the record temporarily DNS-only, then the record returned to
> proxied. For renewals, keep `/.well-known/acme-challenge/*` unblocked in
> WAF (verified through Cloudflare: the path reaches the origin instead of a
> 403 challenge page).

## Verify

```bash
node scripts/prod-smoke.mjs https://tavyra.aiazimara.com
curl -sS https://tavyra.aiazimara.com/api/health
docker logs tavyra-app-1 --tail 100
```

Expected health payload: `{"status":"ok","database":"ok",...}`, `chainPublishingEnabled:false`.

## Updates

```bash
cd /opt/tavyra
git pull --ff-only
docker compose -f deploy/hetzner/docker-compose.yml --env-file .env build app migrate
docker compose -f deploy/hetzner/docker-compose.yml --env-file .env up -d db
docker compose -f deploy/hetzner/docker-compose.yml --env-file .env run --rm migrate
docker compose -f deploy/hetzner/docker-compose.yml --env-file .env up -d app
```

## Backups

On the VPS (or via cron):

```bash
docker exec tavyra-db-1 pg_dump -U tavyra_admin -Fc tavyra > /var/backups/tavyra-$(date +%Y%m%d%H%M%S).dump
```

Keep at least 14 daily dumps off-host (e.g. Hetzner Storage Box / S3). The app's `bun run db:backup` uses `pg_dump` with `DATABASE_URL`; in containers run the equivalent `docker exec` command above.

## Rollback

Keep the previous image tag or `git` commit; rebuild/recreate `app` only. The DB migration is additive (`Case.latitude/longitude`), and the database volume is preserved across container recreation.

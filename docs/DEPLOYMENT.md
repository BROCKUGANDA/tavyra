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
- `deploy/hetzner/backup-postgres.sh` — nightly `pg_dump -Fc` with 14-day local retention (installed as `/usr/local/bin/tavyra-backup.sh`).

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
>
> **API mutation WAF note (applied 16 Dec 2026):** the zone custom rule
> "Allow only GET/POST/HEAD/OPTIONS" blocked `PATCH`, `PUT` and `DELETE`
> requests to `https://tavyra.aiazimara.com/api/*` at the Cloudflare edge
> (HTML 403 "Attention Required" with no origin hit). The rule now exempts
> `http.host eq "tavyra.aiazimara.com"` paths starting with `/api/` so
> Relay Workspace PATCH/DELETE endpoints reach the origin; all other
> hostnames keep the method restriction. Verified: `PATCH /api/cases/:id`
> returns 200 from production after the change.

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

Installed on `hetzner-hermes` as `/usr/local/bin/tavyra-backup.sh`, run daily at
**02:25 UTC** by root cron. It dumps `tavyra-db-1` with `pg_dump -Fc` into
`/var/backups/tavyra/`, verifies non-empty output, keeps 14 days locally, then
uploads to **Cloudflare R2** (`tavyra-backups`, prefix `production/postgres/`)
and prunes R2 objects older than 30 days. First dump was verified with
`pg_restore --list` (252 TOC entries) and an R2 copy was downloaded and verified
with `pg_restore --list` (262 TOC lines) on 16 Dec 2026.

R2 credentials live only on the host in `/etc/tavyra-r2.env` (root, mode 600):
`R2_ENDPOINT`, `R2_BUCKET=tavyra-backups`, `R2_ACCESS_KEY_ID`,
`R2_SECRET_ACCESS_KEY`, `R2_REGION=auto`. The app container does not receive
them. The bucket is managed with `scripts/r2-backup.mjs` (`upload`, `list`,
`prune`, `check`); the repo source is `deploy/hetzner/backup-postgres.sh`.

```bash
# Manual run
/usr/local/bin/tavyra-backup.sh
# Verify the newest dump
LATEST=$(ls -t /var/backups/tavyra/tavyra-*.dump | head -1)
docker exec -i tavyra-db-1 pg_restore --list < "$LATEST" | head
```

**Off-host copy is active (16 Dec 2026):** Cloudflare R2 bucket
`tavyra-backups` receives every nightly dump under `production/postgres/`
and keeps 30 days. Verify objects with:

```bash
set -a; . /etc/tavyra-r2.env; set +a
node /opt/tavyra/scripts/r2-backup.mjs list production/postgres/
node /opt/tavyra/scripts/r2-backup.mjs prune --prefix production/postgres/ --days 30
```

Restore verification (download newest object and list its TOC):

```bash
KEY=$(node /opt/tavyra/scripts/r2-backup.mjs list production/postgres/ | head -1 | awk '{print $3}')
curl -sS --aws-sigv4 "aws:amz:auto:s3" --user "$R2_ACCESS_KEY_ID:$R2_SECRET_ACCESS_KEY" \
  "$R2_ENDPOINT/$R2_BUCKET/$KEY" -o /tmp/tavyra-restore.dump
docker exec -i tavyra-db-1 pg_restore --list < /tmp/tavyra-restore.dump | head
```

Never upload unencrypted dumps to the public repository. Rotate the R2 access
key if `/etc/tavyra-r2.env` or a dump is exposed.

## Uptime monitoring

Cloudflare Worker `tavyra-uptime` (`deploy/uptime-worker/`) runs on a
`*/5 * * * *` Workers cron. It checks `/api/health` (`status: ok`,
`database: ok`) and `/` (200), records state in KV `TAVYRA_UPTIME`, and sends
Resend email alerts to `otemaach@gmail.com` (6-hour dedupe, plus a recovery
email). Manual check:

```bash
curl -sS https://tavyra-uptime.otemaach.workers.dev/check
```

Deploy/source: `deploy/uptime-worker/wrangler.toml` + `index.js`; Resend key
is stored as the Worker secret `RESEND_API_KEY`. GitHub Actions CI is
currently locked by a GitHub account billing issue, so uptime does not depend
on it.

## Rollback

Keep the previous image tag or `git` commit; rebuild/recreate `app` only. The DB migration is additive (`Case.latitude/longitude`), and the database volume is preserved across container recreation.

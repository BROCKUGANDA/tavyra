# Hetzner deployment (TAVYRA)

Runbook: [`docs/DEPLOYMENT.md`](../../docs/DEPLOYMENT.md).

Quick commands (on the VPS, `/opt/tavyra`):

```bash
cp deploy/hetzner/env.example .env   # fill secrets, chmod 600
docker compose -f deploy/hetzner/docker-compose.yml --env-file .env build app migrate
docker compose -f deploy/hetzner/docker-compose.yml --env-file .env up -d db
docker compose -f deploy/hetzner/docker-compose.yml --env-file .env run --rm migrate
docker compose -f deploy/hetzner/docker-compose.yml --env-file .env up -d app
```

Smoke check from any machine:

```bash
node scripts/prod-smoke.mjs https://tavyra.aiazimara.com
```

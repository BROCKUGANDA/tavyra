# Eligibility & Submission Checklist — Create AI Agents Championship

Target: **Best Societal AI Agent**. Official source: Dubai Chamber of Digital
Economy (https://www.dubaichamberdigital.com/en/create-ai-agents). Verify
every item against the participant platform after registering — public pages
have shown a December 2026 vs January 2027 registration-close discrepancy.

## Registration & team

- [ ] Register on the official championship platform (do not rely on
      third-party summaries; capture the exact closing date/time + timezone
      from the platform and plan to the earlier date).
- [ ] Team of ≤ 6 members recorded; one named lead applicant.
- [ ] Lead-applicant age confirmed: under 21 at registration only matters for
      the Youth category — this entry is Best Societal, but record the fact
      anyway so eligibility is never ambiguous.
- [ ] All submission materials in **English**.
- [ ] Confirm finalist logistics: physical attendance in Dubai, security
      clearance, participation costs borne by the team.

## Submission assets

- [x] Working agent prototype — live build (canonical URL below) + one-click
      read-only tour that needs no account, email or RPC.
- [x] Canonical deployment URL recorded here: **https://tavyra.aiazimara.com**
      (the HTTPS origin from `NEXT_PUBLIC_SITE_URL`; redeployed **16 Dec 2026**
      on the Hetzner VPS `135.181.83.101` behind Cloudflare Traefik +
      Let's Encrypt, Postgres 17 with RLS; `/api/health` 200 `status: ok`,
      `database: ok`, production smoke 5/5).
- [x] Source repository: **https://github.com/BROCKUGANDA/tavyra** (public),
      source-available commercial licence (`LICENSE`, all sale/distribution
      rights retained; commercial use requires a written licence). Main
      branch includes the 16 Dec 2026 design-system + Hetzner deployment
      update and CI workflow. The previous local history contained tracked
      secrets (`.env`, `db/custom.db`); rotate `SESSION_SECRET` /
      `RESEND_API_KEY` / `DEMO_OPERATOR_SECRET` — values from the old history
      are compromised by definition. Production `SESSION_SECRET` and
      `DEMO_OPERATOR_SECRET` were regenerated on Hetzner. A dedicated Resend
      key (`tavyra-production-2026-12-16`, sending access scoped to
      `aiazimara.com`) was created via the Resend API on 16 Dec 2026 and
      configured on the server; live signup returned 200 and sent email. The
      old shared key was not revoked because other projects may use it.
- [x] Pitch deck — `submission/TAVYRA_Pitch_Deck.pptx` (regenerate with
      `python scripts/build-pitch-deck.py`).
- [x] Demo video — `submission/TAVYRA_Pitch_Demo.mp4` (52s lifecycle
      recording, generated 5 Dec 2026 via `bun scripts/record-demo.mjs`;
      rehearse the live version as fallback — judges may probe live).
- [x] Summary report — `submission/SUMMARY_REPORT.md` (convert to PDF if the
      platform requires a fixed format; fill all bracketed fields).
- [ ] Field-study results inserted into the deck + summary report with
      measured/estimated/proposed labels (protocol:
      `docs/FIELD_VALIDATION_PROTOCOL.md`). If the study slips, submit with
      honest pending labels rather than invented numbers.

## Rules posture

- [x] Original solution (see Summary Report §9); OSS foundations declared.
- [x] Not a fully commercialized solution — functional prototype; any
      existing business context is a new agent capability.
- [x] Data protection by design (Summary Report §4); secrets rotated before
      any repo sharing; `.env`/`db` untracked.
- [ ] Winner-readiness: Dubai-based company / valid Dubai trade licence plan
      in place **before** finals (required to receive the grant —
      AED 550,000 / USD 150,000 per category; confirm current terms on the
      platform, including any disbursement conditions).
- [ ] IP position recorded: who owns the code/brand, open-source licences
      inventory filed (inventory and a source-available commercial licence are
      in `docs/IP_POSITION.md` + `LICENSE`; the legal entity still needs to
      confirm ownership).

## Pre-flight (48h before submitting)

- [x] Fresh build passes from a clean source copy — the production Docker
      images (`tavyra-app`, `tavyra-migrate`) were built on the Hetzner VPS
      from the public GitHub main branch (no reliance on the developer
      machine's `node_modules` or `.next`), 16 Dec 2026.
- [x] `bun run build:tokens && bun run typecheck && bun run lint && bun run test`
      green (**315 tests**, 40 files after the 16 Dec Relay Workspace release);
      `bun run test:e2e` green (**70 tests**);
      production smoke on the live build 16 Dec 2026: `/` 200 (SSR, no
      canvas), `/api/health` 200 `status: ok` version 1.1.0 `database: ok`,
      unauth `/api/cases` → 401, `/api/relay/dataset` → 401; one-click tour
      reaches `/app/overview`; `/design-system` redirects anonymous users.
- [x] Demo accounts rehearsed in **production mode** — one-click tour verified
      16 Dec 2026; `NEXT_PUBLIC_DEMO_OPERATOR_ENABLED=true` rebuilt and the
      controlled `Amara Okonjo` admin login rehearsed in browser to
      `/app/overview` using the production `DEMO_OPERATOR_SECRET` (stored only
      in `/opt/tavyra/.env`, share privately with judges).
- [x] Recurring Postgres backups installed — `/usr/local/bin/tavyra-backup.sh`
      on Hetzner daily 02:25 UTC, 14-day local retention, first dump verified
      with `pg_restore --list`. **Off-host copy still pending** storage
      credentials (S3/R2/Storage Box; none found in memory/past chats).
- [x] Uptime monitoring — Cloudflare Worker `tavyra-uptime`
      (`https://tavyra-uptime.otemaach.workers.dev`) every 5 minutes; checks
      `/api/health` (`status: ok`, `database: ok`) and landing 200; Resend
      email alerts to `otemaach@gmail.com` with 6-hour dedupe + recovery.
      `/check` verified live. GitHub Actions CI is currently blocked by a
      GitHub account billing lock (fix billing to resume CI).
- [x] Production feature config verified — geocoding enabled
      (`Nairobi, Kenya` → `-1.2890, 36.8173`); LLM assist enabled via Gemini
      OpenAI-compatible endpoint (`gemini-3-flash-preview`) and verified in a
      production AgentRun (239 input / 109 output tokens, clarification
      questions drafted). Work-order dispatch remains simulated (no endpoint
      found); chain anchoring remains off.
- [x] Pitch numbers proofread for labels: every figure tagged measured
      (field/synthetic), estimated, or proposed; test counts refreshed to
      296 unit / 70 E2E (16 Dec 2026) — deck/report still show some older
      178/2/2 figures where marked as v1.1.0 history.

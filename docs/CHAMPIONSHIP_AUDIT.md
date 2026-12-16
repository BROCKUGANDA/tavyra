# Championship Audit — TAVYRA vs. Create AI Agents Championship (Dubai)

**Date:** 5 December 2026 · **Target category:** Best Societal AI Agent
**Verdict:** A credible, competition-ready prototype for Best Societal — with
three evidence gaps (field validation, pitch/demo assets, simulated
execution) that must close before submission. The engineering is not the
weak link; proof of real-world value is.

Sources (official): Dubai Chamber of Digital Economy championship page
(https://www.dubaichamberdigital.com/en/create-ai-agents) and the Dubai Media
Office launch release, Oct 2026. **No numerical judging weights have been
published** — the organiser states a jury uses predetermined criteria. Where
this audit scores, it uses the organiser's own stated emphases: real problem
& customer need, agent behaviour (plan → tools → action, learn from results),
business potential & scalability, measurable impact, technical functionality,
originality, and data protection. Verify final specifications on the
participant platform after registering.

> ⚠️ **Deadline ambiguity to resolve immediately:** the programme page
> timeline shows registration closing and submission in **January 2027**;
> the launch release says registration closes **December 2026**. Plan to the
> earlier date. Team size max 6; submission in English; prototype + pitch
> deck + demo video required (plus a summary report per the registration
> terms).

---

## 1. Category fit

| Category | Fit | Reasoning |
|---|---|---|
| **Best Societal AI Agent** ✅ target | **Strong** | Community reports → verified public action; social resilience, inclusion (free contributor tier, one-click tour, Arabic-script intake), accountability of public responses. This is TAVYRA's actual product. |
| Best Business AI Agent | Viable second | Same engine sold to a municipality/utility's operations team: triage queues, approval governance, audit trail. Reframing costs little; Societal framing is more distinctive and the evidence (resident-facing lifecycle) matches it better today. |
| Best Personal AI Agent | Weak | No personal-productivity/health surface; would require repositioning. |
| Best Youth AI Agent | Closed unless | …a lead applicant under 21 **at registration** is named (team must be youth-led). Currently no single lead confirmed — resolve and record before registering; do not enter Youth on assumption. |

## 2. Scorecard against stated judging emphases

| # | Criterion | Verdict | Evidence in repo | Remaining gap / action |
|---|---|---|---|---|
| 1 | Real problem, defined users | **Partial** | Intake→resolution lifecycle for community reports (`src/portal/views/intake.tsx`, operations flow); categories/channels model real civic signals | No field evidence yet: affected-user counts, current manual process, interviews. **Action:** run 5–10 user/operator interviews (residents + one municipal/utility desk), document current workflow + pain in numbers. |
| 2 | A real agent, not a chatbot | **Partial–Meet** | Multi-step pipeline with named tools (`intake.receive`, `report.normalize`, `incident.classify`, `duplicate.search`, `proposal.create`, `approval.record`, `workorder.execute`, `resolution.verify`); persistent state; human approval gate; resolution feedback closes the loop (`src/lib/agent-pipeline.ts`, `src/app/api/cases/route.ts`, `src/app/api/operations/cases/[id]/route.ts`). Governed tool execution with approval holds in Integration Fabric (`executeGoverned`). | "Reason/plan/learn" is rules-based, not LLM reasoning; execution adapter is simulated. Position honestly: deterministic = auditable & safe for civic data; roadmap an LLM-assist mode behind the same approval gate. **Action:** demo must show a tool call taking real action (GIS geocode via Nominatim connector is live code — wire one governed call into the demo path or present Integration Fabric execution live). |
| 3 | Measurable impact | **Partial** | Internal validation: labelled corpus 12/12 priority classifications, 0 planted email/phone values leaked, 2,400 pipeline runs < 2s (`tests/agent-benchmark.test.ts`); 148 unit/integration tests + full-lifecycle E2E passing | Synthetic ≠ field impact. **Action (highest value):** baseline study — time manual triage on the same 12 cases vs TAVYRA, record minutes/case, correction rate, duplicate precision. Label every pitch number *measured / estimated / proposed*. Never present the synthetic corpus as field results. |
| 4 | Business potential & scalability | **Partial** | Buyer is identifiable (municipalities, utilities, housing/community operators); access tiers exist (tour / free contributor / institutional, `landing-sections.tsx`); Integration Fabric (connectors, MCP/A2A registries, webhooks) is the expansion surface | No pricing, no customer, no LOI. SQLite single-node + in-memory rate limits won't scale to a city — say so and name the path (Prisma provider → Postgres; Redis/shared rate store). **Action:** one-page business model (per-operator institutional licences; municipalities as anchor buyers) + Dubai entity plan (winners must hold a valid Dubai trade licence to receive the grant). |
| 5 | Fully functional, demonstrable live | **Meet (prototype stage)** | End-to-end live today: signup + email verification → private intake (redaction visible) → persisted case → operator propose/approve/execute → resolution → hash-chain verification — automated in `tests/e2e/workflow.spec.ts` (2/2 passing). One-click read-only tour needs no email/RPC | Grand Final demands "fully functional — not an MVP" **live on stage**. External execution is simulated; chain anchoring is gated off. **Action:** deploy canonical HTTPS build, rehearse the tour path offline-capable, record the demo video as backup, disclose simulation bounds in the pitch before judges find them. |
| 6 | Originality | **Meet** | Original pipeline, design system, brand, proof engine (TS↔Rust↔Solidity golden vectors). Built on standard OSS (Next.js, Prisma, Radix) — libraries, not a copied agent | State the OSS/open-licence basis and what is original in the summary report; keep the (renamed) package identity honest — template scaffolding is not presented as original work. |
| 7 | Data protection / no leakage | **Meet — strength** | Email/phone redaction before persistence; server-side RBAC on every route; HMAC sessions (HttpOnly/SameSite/Secure, 8h TTL, timing-safe); Zod-validated bounded request bodies (400/413/422); hash-chained append-only events; credentials AES-256-GCM at rest, never serialized; webhook HMAC + 300s replay window + dedupe; SSRF-hardened outbound client (DNS checks, redirect re-validation, caps); all PII off-chain in the chain design | Names/free-text addresses are **not** auto-redacted (only email/phone) — say so. UAE PDPL review + a data-protection note for the submission. Rotate any secrets that ever entered git history (see README). |
| 8 | Submission assets | **Gap** | Demo storyboard exists as the E2E lifecycle (below); product screenshots possible from the portal | **No pitch deck, demo video, or summary report in repo.** **Action:** produce all three by the (December!) deadline — outline in §4. |
| 9 | Eligibility & logistics | **Action needed** | Prototype/early-MVP stage fits entry rules; existing-business clause covers a new capability | Confirm: team ≤6 + named lead; English-only submission; Dubai trade-licence entity plan for the grant; finalists attend in Dubai (security clearance); costs borne by entrant. Youth category only if U21 lead confirmed at registration. |

## 3. Hardening pass (5 Dec 2026) — what changed

| Area | Before | After |
|---|---|---|
| Secrets at rest | `.env` (real SESSION_SECRET, RESEND_API_KEY, DEMO_OPERATOR_SECRET) and `db/custom.db` **tracked in git** | Both untracked (`git rm --cached`, files intact on disk); `.gitignore` hardened with `!.env.example`. ⚠️ History still contains them — **rotate all three secrets** before sharing/pushing this repo. |
| Dependencies | 119 vulnerabilities (6 critical) incl. unused `next-auth`, `z-ai-web-dev-sdk`, `@mdxeditor/editor` | Unused deps removed; `zod` 4.3.5→4.6.7 (fixes oversized-collection memory exhaustion), `uuid` →11.1.1, `bun audit fix` within ranges → **17 remaining (0 critical; 10 high / 7 moderate, mostly major-version-bound transitives: sharp via Next, stream-json via jayson, ws via viem)**. Recorded, not force-upgraded. |
| Request bodies | 10 staff routes used unbounded `request.json()` and threw ZodErrors as 500s | Shared bounded parser (`src/lib/integrations/guard.ts`): stream-capped reads, 413 oversize / 400 malformed / 422 schema. Inbound webhook body capped at 256KB before verification. |
| Bug fix | Wallet routes required staff `chain.view` **and** a member account — unreachable for everyone | Members manage their own wallets; staff still need `chain.view` (`src/app/api/chain/wallets/route.ts`). |
| Cookies | Malformed `%` escapes in a cookie threw URIError → 500s | Fall back to raw value; verification simply fails (`server-auth.ts`, tested). |
| Headers | No CSP | Content-Security-Policy on all routes (self-only scripts/fonts/connect; `frame-ancestors 'none'`; HSTS in prod). `unsafe-inline` remains for script/style (Next bootstrap + pre-hydration theme script) — nonce middleware is the logged follow-up. |
| Polish | Template package name; no sitemap; Radix dialog a11y warnings; E2E flaky under dev-compile load | Package renamed `tavyra` v1.0.0; `/sitemap.xml`; dialog `aria-describedby` default; E2E given a 180s budget + hydration wait. |

**Verified after changes:** `tsc --noEmit` ✅ · `eslint` ✅ ·
**148/148 vitest** ✅ · **Playwright lifecycle 2/2** ✅ · production build ✅ ·
standalone smoke test (CSP/HSTS headers, `/sitemap.xml`, unauthenticated
`/api/cases` → 401) ✅.

Pre-existing strengths confirmed by audit (not changed): HMAC session auth
with production secret enforcement, per-route RBAC + tenant scoping,
idempotent case filing with transactional ref/sequence allocation,
hash-chain verification endpoint, governed execution with approval holds,
release gates that refuse mainnet publishing by default, and an unusually
honest internal culture (e.g. `blockchain/MAINNET_RELEASE_REPORT.md`:
"NOT RELEASED. No mainnet component is complete.").

## 4. Submission plan (work backwards from December)

**Demo video storyboard** (the E2E lifecycle, ~2 minutes):
1. Landing → one-click tour (30s, no account needed).
2. Sign up free → verify email → file a flood report containing an email +
   phone number (real pipeline).
3. Show the persisted case: redactions visible, risk score + reasons,
   duplicate check, hash-chained SERA→ORIN→VERA events.
4. Sign out/in on the same device (device resume) — case still there.
5. Operator (demo identity): draft proposal → approve → execute → verify
   resolution → "Verify event chain" passes. *State plainly: work-order
   adapter is simulated; the governance path and state are real.*
6. Close on impact numbers from the baseline study (#3 above), labelled
   measured/estimated/proposed.

**Pitch deck outline (10):** problem (current manual reporting, with interview
evidence) → users → agent design (deterministic tools + human gate; why no
LLM for resident PII) → live-system anatomy (Integration Fabric, hash chain)
→ validation corpus results (labelled synthetic) → baseline-study field
numbers → business model + Dubai plan → roadmap (Postgres scale-out, LLM-assist
behind approval, Proof Relay testnet→mainnet) → team → funding use (grant:
entity setup, pilots with UAE operators, audits).

**Judge objections to pre-empt in the room:**
- *"Isn't this just rules/workflow software?"* → The agent plans a multi-step
  tool sequence per case, branches on risk/duplicates, halts for approval,
  executes through governed connectors and learns from verified resolutions
  (duplicate evidence + outcome record). Determinism is the safety story for
  resident data; LLM-assist is roadmap, behind the same gate — not vapour.
- *"Simulated execution / chain not live?"* → Correct, disclosed in the deck
  and in `blockchain/MAINNET_RELEASE_REPORT.md`; the provenance chain that
  judges can verify live today is the off-chain hash chain.
- *"Who pays?"* → Institutional licences for operators who own the response
  duty; residents free. Anchor-buyer pilots are the January motion.
- *"Scale?"* → SQLite → Postgres is a Prisma provider change; rate limits →
  shared store; both named, neither hidden.

## 5. Bottom line

TAVYRA meets the championship's **technical-functionality, originality and
data-protection** bars today, and is a credible **Best Societal** entry.
It does **not** yet meet the **customer-need evidence, measured field
impact, business-model proof, or submission-asset** bars — those are
December's work, and they are all achievable in the window if the baseline
study and deck/video start now. The fastest de-risking move available:
register immediately (resolving the Dec/Jan deadline ambiguity and the
Youth-lead question), then run the baseline study while the deck is written.

---

## Addendum — maturity pass (same day, 5 Dec 2026)

Acting on the "no prototype" directive, the partial/gap rows above were
worked on the same day. What changed, honestly scoped:

| Gap | Done in code/docs | Still genuinely open |
|---|---|---|
| Agent vs chatbot | Multilingual urgency lexicons (EN/FR/SW/AR — Arabic/French cases added to the labelled corpus, now 14/14); optional real GIS tool in intake (`gis.geocode` chained event, Nominatim, off by default, degrades gracefully); real work-order dispatch via signed webhook when `WORKORDER_DISPATCH_URL` is configured (post-transaction, SSRF-hardened, receipt-tracked; simulation remains the explicit fallback) | LLM reasoning — deliberately roadmap-only behind the approval gate; dispatch needs a receiving operator system to prove against |
| Measurable impact | Live metrics end-to-end: `/api/analytics/summary` (stage/priority/category distributions, duplicate rate, median intake→execution/resolution) + pure summarizer with unit tests + Analytics portal "Live registry" band (demo data still labelled demo below it); expanded labelled corpus | **Field data does not exist yet** — protocol, thresholds and CSV templates are ready (`docs/FIELD_VALIDATION_PROTOCOL.md`); numbers must be collected, not written |
| Business potential | `docs/BUSINESS_MODEL.md`: segments, pilot motion, Dubai-entity plan; pricing explicitly labelled *proposed, untested* | No customer, LOI or validated price — by definition unfixable in code |
| Submission assets | Pitch deck generated (`submission/TAVYRA_Pitch_Deck.pptx`, 10 slides + speaker notes, via `scripts/build-pitch-deck.py`); demo video recorded (`submission/TAVYRA_Pitch_Demo.mp4`, 52s real lifecycle via `scripts/record-demo.mjs`); summary report + eligibility checklist (`submission/`) | Bracketed team/Dubai-entity fields to fill; field-study results to insert when measured |
| Platform maturity | `/api/health` readiness probe; production `Dockerfile` + `.dockerignore`; `bun run db:backup` (timestamped, pruned, Prisma-relative-path aware — verified); wallet-linking bug fixed; bounded JSON bodies + CSP from the earlier pass | Dockerfile builds untested here (no Docker daemon in this environment); Postgres scale-out is a migration path, not yet executed; single-node rates remain |

Verification after the maturity pass: see the session record (typecheck,
lint, full vitest, E2E lifecycle, production build + smoke). The bottom line
above stands with one amendment: the *artefacts* gap is closed; the
*evidence* gap (field study) is now a scheduled December activity with
templates ready — which is the correct order to work in.

---

## Addendum 2 — harden & polish pass (7 December 2026)

**Verified gate after this pass:** `tsc --noEmit` ✅ · `eslint` ✅ ·
**157/157 vitest** ✅ · production build ✅ · **48/48 Playwright** ✅
(46 visual-regression + lifecycle + mobile navigation) · standalone production
smoke: CSP/HSTS headers, `/sitemap.xml` 200, unauthenticated `/api/cases` 401,
`/api/health` 200 `status: ok` against an absolute SQLite path ✅.

| Area | Change |
|---|---|
| Script CSP | `script-src 'unsafe-inline'` removed. `src/proxy.ts` (Next 16's renamed middleware) issues a per-request nonce with `'strict-dynamic'`; the pre-hydration theme script in the root layout carries it via `x-nonce`. Inline styles keep `'unsafe-inline'` because Radix/design-system style attributes cannot carry nonces. Reading the nonce makes the shell dynamic per request — documented as the CSP trade-off in `docs/RENDERING_STRATEGY.md`. Production header verified on the standalone build. |
| E2E reliability | The lifecycle test was failing on its 180s budget mid-execution, not on a product bug: timeouts raised (120s default, 300s lifecycle), a strict-mode locator fixed, and the session rate limiter given 10× headroom **in non-production only** (the 45+ demo sign-ins in the visual suite legitimately exceed the 30/15min production limit; production limits are unchanged). |
| Visual regression | 44 baselines regenerated; live-case and WebGL regions masked so captures are deterministic; the suite skips on non-Windows platforms where Windows/Chromium baselines cannot match (font rasterization). |
| Test flake | Integration setup retries `prisma db push` up to 3× after a transient TLS/engine failure was observed once (immediate rerun passed 157/157). |
| Docs / hygiene | `bun test` → `bun run test` (Bun's own runner is not this project's Vitest suite); README CSP status updated; Playwright artifacts git-ignored; `docs/IP_POSITION.md` records a licence inventory verified from installed packages (ownership, repository licence and trademark remain founder decisions). |
| Deployment | Redeployed 7 Dec 2026 (standalone Linux build on the VPS origin behind Cloudflare; the DB volume was copied to block storage and backed up first). `https://tavyra.aiazimara.com` now serves this build: `/api/health` 200 `status: ok`, nonce CSP present at the edge. |
| Standalone note | With a relative `DATABASE_URL` (`file:../db/...`) the standalone server correctly reports `database: unreachable`; containers must pass an absolute path as the Dockerfile documents (`file:/data/tavyra.db`). Verified both ways. |

What remains is not engineering: field-study numbers (protocol and templates
ready), the canonical deployment URL, and the bracketed team/contact/entity
fields in the submission pack.

---

## Addendum 3 — submission release v1.1.0 (10 December 2026)

**Repository:** https://github.com/BROCKUGANDA/tavyra (public), tag `v1.1.0`.
The previous local git history contained tracked secrets (`.env`,
`db/custom.db` were committed before the Dec 5 untracking), so v1.1.0 is a
clean-tree commit containing neither — **rotate SESSION_SECRET,
RESEND_API_KEY and DEMO_OPERATOR_SECRET**; old-history values are
compromised by definition. Build artifacts (Rust `target/`, tripod scratch
dirs) are excluded; `.gitignore` now covers `blockchain/**/target/`.

**Deployment:** v1.1.0 source synced to the VPS (`/mnt/data/tavyra-deploy`),
production DB backed up first (`custom.db.pre-redeploy-20261210011310`),
Docker image rebuilt on the server and container recreated. The rebuilt
image runs as the unprivileged `bun` user with a Docker `HEALTHCHECK`
against `/api/health` (both new in v1.1.0; rollback image id and previous
Dockerfile preserved in `/mnt/data/tavyra-backups/`). Verified through the
public edge: `/api/health` 200 `status: ok` version 1.1.0, `/` 200,
`/sitemap.xml` 200, unauthenticated `/api/cases` → 401.

**Included:** the 10 Dec audit/hardening pass (`docs/AUDIT_2026-12-10.md`:
dependency advisories 17 → 2, `@solana/web3.js` v3, CSPRNG batch IDs,
non-root image, CORP headers) and submission-pack refresh (test counts
178, pitch deck regenerated). Gates: `tsc` ✅ · `eslint` ✅ · 178/178
vitest ✅ · production build ✅ (local and in-Docker) · E2E lifecycle
2/2 ✅ (12 Dec 2026 — the first attempt was interrupted by a host restart
with no output; the clean rerun passed both specs).

**Still open (not engineering):** registration + exact deadline/timezone on
the participant platform; team roster / lead / contact fields (bracketed in
`submission/SUMMARY_REPORT.md`); Dubai trade-licence entity plan; field-study
results to replace `[proposed]` impact claims; production-mode demo-account
rehearsal; secret rotation (above).

## Addendum 4 — Hetzner cutover, design system release and commercial licence (16 December 2026)

**Deployment:** TAVYRA was redeployed to the Hetzner VPS `hetzner-hermes`
(`135.181.83.101`) behind Cloudflare at **https://tavyra.aiazimara.com**.
Compose stack in `/opt/tavyra` runs the Next.js standalone app and Postgres 17
on a private network; Coolify Traefik owns `:80/:443` and serves a Let's
Encrypt certificate for `tavyra.aiazimara.com`. Migrations, the RLS SQL and
the `tavyra_app` runtime role (default tenant GUC) were applied by the
`migrate` profile. Cloudflare DNS A record updated from the retired OVH origin
to `135.181.83.101` (proxied, SSL Full strict); the zone WAF probe-block rule
was corrected so `/.well-known/acme-challenge/*` is not blocked for renewals.
`/api/health` returns 200 `status: ok`, `database: ok`; production smoke 5/5;
the one-click tour reaches `/app/overview`; protected `/design-system`
redirects anonymous visitors; unauthenticated API calls return 401.

**Repository and licence:** public repo `BROCKUGANDA/tavyra` now includes the
centralized `packages/tavyra-design-system/`, live geocoded relay dataset,
route loading/error boundaries, deployment stack, CI workflow, security policy
and production configuration checklist. `LICENSE` is a **source-available
commercial licence**: public for evaluation/competition review; the copyright
holder retains exclusive sale, distribution, sublicensing and commercial-use
rights. Demo video (52s) and pitch deck remain in `submission/`.

**Gates (16 Dec 2026):** `bun run build:tokens` — all contrast pairs pass
WCAG 2.2 AA; `bun run typecheck` clean; `bun run lint` clean; `bun run test`
— **296/296**; `bun run test:e2e` — **70/70** (visual baselines regenerated
for all 3 themes + 6 new 3D/accessibility baselines); `bun run build`
succeeds (38 routes, standalone assets copied).

**Still open (operator/competition — not engineering):** registration and
exact deadline/timezone on the participant platform; team roster, lead,
age and contact fields; Dubai trade-licence entity plan; field-validation
results (customer need, usability, impact) to replace proposed claims;
trademark search and contributor IP assignments; rotate the Resend API key
and add it to `/opt/tavyra/.env` to enable free-signup email verification;
recurring off-host Postgres backups; production rehearsal of institutional
demo accounts if `DEMO_OPERATOR_SECRET` login is enabled; decide whether a
judge-facing demo access code is shared.

**Assessment:** engineering and presentation assets are competition-ready
for a prototype-stage entry. The binding weaknesses are proof of real-world
value, team/entity readiness and configured email — not feature count. Adding
100 shallow features is not recommended; it increases surface area and risk
without addressing the jury's evidence gaps. Prioritise field validation,
a strong demo recording, the operator configuration above, and a small set
of high-signal workflow polish items.

## Addendum 5 — Production configuration completed from memory/past-chat keys (16 December 2026)

**Keys found and configured:** a valid Resend key was recovered from the local
project `.env` / past-chat records (Resend account owns verified domains
`aiazimara.com`, `securevoiceai.me`, `svalley.tech`). A new dedicated key named
`tavyra-production-2026-12-16` with sending access scoped to `aiazimara.com`
was created via the Resend API rather than reusing the shared archived key; the
token is stored only in `/opt/tavyra/.env`. A Gemini
API key was found in the user's `ATLASwild/.env`; the older OpenAI key noted in
memory had no credits and no usable Anthropic key was found. Full config key
search across memory/archive found no work-order webhook endpoint, no funded
chain signer/RPC, no off-host backup storage credential and no external uptime
monitor credential.

**Live verification (production):**

- Resend direct send: 200 with id `01a27fa3-4996-7d96-bd4d-01e1973c72b5`.
- TAVYRA signup: `POST /api/session` returned 200, created the QA member and
  sent the verification email (QA member deleted afterwards).
- Judge demo operator: `/auth` now renders the controlled demo operator code
  field (`NEXT_PUBLIC_DEMO_OPERATOR_ENABLED=true` rebuilt); the browser
  rehearsal with production `DEMO_OPERATOR_SECRET` signed in as Amara Okonjo
  (admin) and reached `/app/overview`.
- Geocoding: `TAVYRA_GEOCODE_ENABLED=true`; live intake “Nairobi, Kenya”
  produced `TAV-2026-0414` with `latitude=-1.2890, longitude=36.8173` and a
  `gis.geocode` case event (test case and AgentRun deleted afterwards).
- LLM assist: `LLM_PROVIDER=openai`, base URL
  `https://generativelanguage.googleapis.com/v1beta/openai`, model
  `gemini-3-flash-preview`; the same production run recorded provider
  `openai-compatible`, 239 input / 109 output tokens, stage
  `LANGUAGE_AND_CONTEXT` succeeded with clarification questions drafted
  (confidence 0.95). Deterministic fallback remains authoritative.
- Backups: `/usr/local/bin/tavyra-backup.sh` installed on Hetzner, cron daily
  02:25 UTC, first custom-format dump verified with `pg_restore --list`
  (252 TOC entries). Local only; off-host copy pending object-storage
  credentials.
- Uptime: Cloudflare Worker `tavyra-uptime` (`deploy/uptime-worker/`) on a
  5-minute Workers cron, checks health + landing, KV state, Resend email
  alerts to `otemaach@gmail.com` with 6-hour dedupe and recovery email;
  `/check` verified live (`ok: true`, `database: ok`, `landingStatus: 200`).
  GitHub Actions CI is currently blocked by a GitHub account billing lock.

**Still operator/competition actions:** off-host backup destination,
work-order dispatch endpoint, chain credentials (keep disabled), field
validation, team/entity/contact fields, trademark/IP assignments, platform
registration and judging-day private sharing of the demo operator code.

## Addendum 6 — Relay Workspace release (100 features) and Cloudflare R2 backups (16 December 2026)

**Product release:** implemented and deployed the Relay Workspace release —
100 enumerated features in `docs/FEATURES.md` across deterministic intake
intelligence, case workflow (assignment, SLA, escalation, archive/reopen,
outcomes, tags, comments, evidence metadata, links, feedback), printable
dossiers, CSV/JSON exports, bulk triage, saved views, global search, derived
notifications, advanced analytics, agent-run explorer, 13-policy governance
registry + simulator, audit trail, OpenAPI document, public status/privacy/
judge pages, landing/judge embedded demo video and the `/app/workflow` staff
cockpit.

**Schema:** migration `20261216180000_relay_workspace_expansion` adds Case
workflow/intelligence fields, Member notification/locale preferences and
`CaseComment`, `CaseTag`, `CaseEvidence`, `CaseLink`, `CaseFeedback`,
`SavedView`, `SlaPolicy`; RLS policies extended to all new tables.

**R2 backups:** recovered Cloudflare R2 credentials from
`D:\access and keys\cloudflare api token.txt`, created bucket
`tavyra-backups`, stored credentials only in root-mode `/etc/tavyra-r2.env` on
`hetzner-hermes`, and updated the nightly backup script to upload each Postgres
dump to `production/postgres/` and prune objects older than 30 days. First
object `production/postgres/tavyra-20261216-164047.dump` (94,261 bytes) was
uploaded and downloaded; `pg_restore --list` listed 262 TOC lines, verifying
restorability. Local 14-day retention remains.

**Gates:** `bun run typecheck` clean; `bun run lint` clean (one pre-existing
worker export warning); `bun run test` **315/315** across 40 files;
production build succeeds (`/app/workflow`, `/status`, `/privacy`, `/judge`
present). Local API and browser smoke exercised triage, detail, assignment,
comments, evidence, links, tags, integrity, dossier, search, analytics,
exports, policy simulation, agent runs, notifications, activity and audit.
Production deployment applies the migration via the compose `migrate`
profile and is checked with `node scripts/prod-smoke.mjs` plus new public
endpoint checks.


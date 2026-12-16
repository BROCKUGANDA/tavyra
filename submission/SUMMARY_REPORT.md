# TAVYRA — Summary Report
## Create AI Agents Championship · Best Societal AI Agent

> Fill the bracketed fields before submitting. Every quantitative claim in
> this report is labelled **[measured]**, **[synthetic]**, **[estimated]** or
> **[proposed]**. Demo/synthetic data is never presented as field results.

**Team:** [TEAM NAME — up to 6 members; lead applicant NAME, email, country;
state explicitly whether the lead is under 21 at registration (Youth
category) or not (this entry: Best Societal)]
**Contact:** [email / phone / Dubai presence plan]

---

## 1. The problem

When a resident reports a burst pipe, a flooded road or a broken streetlight,
the report typically enters through a phone call, a WhatsApp message or a
paper form. It gets written down somewhere, handled by whoever picks it up,
and — when the resident asks *"what happened to my report?"* — there is
usually no durable, shared, tamper-evident answer. Reports are lost between
channels and shifts, duplicates dispatch crews twice, personal contact
details sit unprotected in notebooks and chat threads, and nobody can prove
what was decided, by whom, or when. **[proposed — to be evidenced by Study 1
interviews, see §7]**

The affected people are residents (especially those without a-desk-friendly
channels) and the operators who carry institutional memory in their heads.

## 2. The solution: an accountable civic agent

TAVYRA is an AI-agent platform that turns a community report into a
persistent, private, accountable case — and keeps a verifiable record of
every step until a verified resolution.

**One-click demo:** https://tavyra.aiazimara.com · **Demo video:** `TAVYRA_Pitch_Demo.mp4`

### How the agent works (per case)

| Step | Agent tool | What it does |
|---|---|---|
| Receive | `intake.receive` | Files the report under the reporter's account with a SHA-256 checksum and permanent reference (e.g. TAV-2026-0414) |
| Normalize & protect | `report.normalize` | Unicode/whitespace normalization; redacts email and phone values when privacy protection is on |
| Classify | `incident.classify` | Transparent risk score (0–100) from multilingual urgency signals (English, French, Swahili, Arabic) → routine / elevated / critical, with human-readable reasons |
| Locate (optional) | `gis.geocode` | When enabled, resolves the location via OpenStreetMap Nominatim and records coordinates/jurisdiction |
| Verify duplicates | `duplicate.search` | Checks the reporter's recent records for checksum/title matches and flags likely duplicates for human review |
| Propose | `proposal.create` | Drafts a response proposal (operator-editable) |
| Approve | `approval.record` | A named human must approve before anything executes — the agent cannot self-authorize |
| Execute | `workorder.execute` | Dispatches a signed work order to the operator's system when configured (`webhook.workorder.v1`); otherwise an explicit simulation adapter that says so |
| Verify | `resolution.verify` | Records the verified resolution; the append-only hash chain proves the trail was not altered |

**Why deterministic, not an LLM, at intake?** Community reports contain
personal data and safety-critical content. A deterministic pipeline is
reproducible, explainable ("risk 80: fire or explosion risk; explicit
urgency; safety category"), auditable event-by-event, and leaks nothing to
an external model. An LLM-assist summarizer behind the same human-approval
gate is on the roadmap (§8) — positioned as assistance, never as the record.

## 3. Beyond intake: the Integration Fabric

Agent tool calls execute only through a governed Integration Fabric:
policy-checked connector commands with idempotent receipts; consequential
actions held for recorded human approval; AES-256-GCM encrypted credentials
(never serialized to clients); signed webhooks with replay windows; an
SSRF-hardened HTTP client; MCP and A2A agent registries. Live connectors
include OpenStreetMap geocoding and Resend email; a generic REST connector
and a synthetic municipal ITSM adapter complete the set. This is how TAVYRA
plugs into the systems an operator already runs instead of replacing them.

## 4. Data protection

- Personal contact details are redacted **before persistence** (email/phone;
  names and exact addresses are minimised by product guidance — stated
  plainly as a current limit).
- Server-side role-based access on every route; HMAC-signed HttpOnly
  sessions; schema-validated, size-bounded inputs everywhere.
- Append-only hash-chained case events — tampering breaks verification
  (publicly verifiable per case).
- Work-order payloads are minimal by design (reference, category, location,
  priority — no report text, no reporter data).
- Blockchain proof anchoring (Ethereum + Solana) is built and locally
  tested but **not yet deployed**; all personal data stays off-chain by
  design, with only hashes anchored. We disclose this rather than imply
  mainnet readiness. **[measured — code + tests; deployment: not done]**

## 5. Validation results

**Synthetic corpus [measured, synthetic]:** a 14-case labelled benchmark
(English/French/Arabic, planted duplicates and PII): priority classification
14/14; zero planted email/phone values survived into stored records;
2,400 pipeline runs complete in under 2 seconds. This validates internal
correctness — it is **not** field impact.

**End-to-end lifecycle [measured]:** automated browser test covers signup →
email verification → private intake → persistence across sessions → operator
propose/approve/execute → verified resolution → hash-chain verification
(2/2 passing, production build verified).

**Field impact [proposed]:** the pre-registered study in
`docs/FIELD_VALIDATION_PROTOCOL.md` (interviews + timed manual-vs-TAVYRA
baseline, thresholds fixed in advance) runs in December 2026–January 2027.
Results will be inserted here with sample sizes and failures included, or
honestly reported as pending/null — not rounded into marketing.

## 6. Business potential

Residents report and track free; institutions pay for the operational layer
(operator seats, governance, connectors, audit) — **[proposed]** pricing in
`docs/BUSINESS_MODEL.md`. The buyer owns a legal duty to respond to reports;
TAVYRA sells the accountable record of that response. Expansion path:
additional operator desks → additional connectors (utilities, housing) →
additional cities from the same registry core. A Dubai entity and valid
trade licence will be in place to receive the grant. **[proposed]**

## 7. Why Best Societal

TAVYRA's user is the community, its outcome is social resilience: reports
that don't vanish, responses that can be questioned and verified, personal
data that isn't exposed in the process, and free resident access with
English/French/Swahili/Arabic-script intake. Inclusion is architectural
(free tier, one-click tour, multilingual triage), not a campaign.

## 8. Roadmap (funding use)

| Horizon | Milestone |
|---|---|
| Grant months 1–3 | Field study completion; one paid-pilot desk in the UAE; Postgres-backed scale-out; security review of intake/redaction |
| Months 4–6 | LLM-assist summarization behind approval gate (opt-in, no PII to provider by default); Proof Relay testnet deployment with third-party check |
| Months 7–12 | Second operator segment (utilities/housing); PDPL programme; mainnet anchoring only after independent review |

**Proposed grant allocation [proposed]:** 35% product engineering & scale-out ·
25% pilot deployments & operator onboarding · 15% security/privacy review ·
15% Dubai entity, compliance & operations · 10% contingency.

## 9. Originality & eligibility

TAVYRA's agent pipeline, design system, brand and proof engine are original
work built for this venture on standard open-source foundations (Next.js,
Prisma, Radix UI, OpenStreetMap) under their open licences; no part of the
agent was copied from an existing repository. The solution is at
functional-prototype stage and is not a fully commercialized product.
Team of [N ≤ 6]; lead applicant [name, age-confirmed status]; submission in
English; finalists able to attend in Dubai.

## 10. Honest limitations

Deterministic (non-LLM) intake reasoning; work-order execution is real only
where an operator configures the dispatch webhook (simulation adapter
otherwise, labelled as such); blockchain anchoring undeployed; single-node
Postgres 17 deployment with RLS on Hetzner today (tavyra_app runtime role);
keyword urgency is lexicon-based (improving via the evaluation corpus);
names/exact addresses are not auto-redacted. The Relay Workspace adds 100
enumerated features (`docs/FEATURES.md`: SLA triage, assignments, evidence
metadata, comments, feedback, printable dossiers, bulk actions, saved views,
policy simulation, advanced analytics, agent-run explorer, audit trail) and
nightly backups replicate to Cloudflare R2 with a verified restore.
Each limitation has a funded roadmap item above rather than a footnote.

# TAVYRA — Judge-Ready Submission Pack

**Competition:** Create AI Agents Championship (Dubai Chamber of Digital Economy)  
**Target category:** Best Societal AI Agent  
**Status:** Draft for product owner review; replace every bracketed field and re-check competition-platform requirements before submission.

## 0. Live deliverables (verified 16 Dec 2026)

| Deliverable | Location |
|---|---|
| Live application | **https://tavyra.aiazimara.com** (Hetzner VPS + Cloudflare; Postgres 17 with RLS; `/api/health` 200 `status: ok`) |
| Public source repository | **https://github.com/BROCKUGANDA/tavyra** (public, source-available commercial licence — all sale/distribution rights retained) |
| Demo video (52s) | [`TAVYRA_Pitch_Demo.mp4`](TAVYRA_Pitch_Demo.mp4) · [`TAVYRA_Pitch_Demo.webm`](TAVYRA_Pitch_Demo.webm) |
| Pitch deck | [`TAVYRA_Pitch_Deck.pptx`](TAVYRA_Pitch_Deck.pptx) |
| Written submission | [`SUMMARY_REPORT.md`](SUMMARY_REPORT.md) |
| Production ops | [`docs/DEPLOYMENT.md`](../docs/DEPLOYMENT.md) · [`docs/PRODUCTION_CONFIG.md`](../docs/PRODUCTION_CONFIG.md) |
| Judge briefing | **https://tavyra.aiazimara.com/judge** (embedded 52s video + guided links) |
| System status | **https://tavyra.aiazimara.com/status** |
| Privacy & retention | **https://tavyra.aiazimara.com/privacy** |
| 100-feature release | [`docs/FEATURES.md`](../docs/FEATURES.md) · Relay Workspace `/app/workflow` for staff roles |
| API reference | [`docs/API_REFERENCE.md`](../docs/API_REFERENCE.md) · OpenAPI at `/api/openapi` |

Production visit verified: landing SSR has no `<canvas>`, one-click tour
reaches `/app/overview`, protected `/design-system` redirects anonymous users,
and unauthenticated `/api/cases` + `/api/relay/dataset` return 401. Production
email verification is configured with a dedicated Resend key for `aiazimara.com`
(live signup returned 200 and sent the verification email); institutional demo
operator login is enabled and was rehearsed in a browser with the controlled
code (`AMARA OKONJO` → `/app/overview`). The controlled code is stored only in
`/opt/tavyra/.env` and must be shared privately with judges, never published.

## 1. Entry summary

TAVYRA is a civic-response agent that turns a community report into a private, traceable case and follows it through triage, accountable assignment, and verified resolution. It is designed for residents who need a clear way to report local service problems and for institutional service desks that need an auditable way to process them.

**Problem:** Residents may report issues such as flooded roads, burst pipes, or broken streetlights through disconnected channels. Reports can be hard to track, prioritize, and verify after handoff.

**Agent outcome:** A report receives a durable case reference; personal contact details are redacted before persistence; the agent classifies urgency, detects likely duplicates, routes the case through governed integrations, and records the evidence and approvals associated with each step.

**Category fit:** Best Societal AI Agent. The intended public benefit is more accountable community issue handling, with accessible reporting and improved visibility into resolution. This is a product thesis, not yet a measured societal-impact claim.

## 2. What the prototype demonstrates

The current submission materials describe an end-to-end case lifecycle, deterministic intake reasoning, policy-checked integration commands, human approval for consequential actions, and a read-only demo tour. The prototype uses a synthetic demo corpus. Work-order dispatch is simulated unless an operator configures a dispatch webhook; blockchain anchoring is not represented as deployed. Present these boundaries in the demo and pitch.

Do not describe synthetic benchmark outcomes as field results. Do not claim measured customer demand, deployed municipal use, or measured time/cost savings until those have been collected and documented.

## 3. Suggested 8-slide pitch deck

1. **The missed report:** Show a familiar civic issue and the resident's uncertainty after reporting it. Avoid unsupported prevalence statistics.
2. **Who feels the problem:** Residents and service-desk operators. State which group is the first pilot user and why.
3. **TAVYRA's promise:** One accountable case from intake to verified resolution, with privacy protection and a visible trail.
4. **The agent in action:** Show the report, privacy transformation, risk/duplicate reasoning, proposed routing, approval gate, and resolution evidence.
5. **What works today:** Separate live prototype behavior, synthetic-data demonstrations, configured integrations, and simulated steps.
6. **Validation and impact:** Report only observed interview, usability, and pilot results with sample size, date, method, and limitations. Until then, label targets as proposed.
7. **Business path:** Proposed institutional buyer and pilot model from `docs/BUSINESS_MODEL.md`; clearly label pricing and willingness-to-pay as hypotheses.
8. **What the grant unlocks:** Field validation, a controlled UAE pilot, security review, and scale-out milestones. Close with a specific pilot request.

### 90-second pitch draft

When a resident reports a flooded road or a broken streetlight, the hard part often starts after the report is sent: where did it go, who owns it, and was it fixed? TAVYRA gives each community report an accountable path. It protects contact details before they are stored, classifies urgency, checks for likely duplicates, and prepares the next action through governed integrations. Consequential actions can wait for a human approval, and each step leaves a trace that can be reviewed. Our prototype demonstrates this lifecycle using synthetic cases; dispatch is simulated unless a service desk configures its connector. We are targeting civic service desks, with free resident reporting and an institutional operating layer. The next step is to validate the workflow with residents and municipal operators, then run a measured pilot that tracks handling time, successful routing, verified resolution, and privacy incidents. TAVYRA aims to make community reports easier to follow and harder to lose.

## 4. Two-minute live demo storyboard

Use a clean demo account and synthetic data. Keep a backup recording available, but show the live product first.

| Time | Screen/action | Narration / evidence |
|---|---|---|
| 0:00–0:15 | Open the public landing page and launch the read-only tour. | “This is the civic-report workflow; the tour uses synthetic records.” |
| 0:15–0:35 | Submit a sample flood/road hazard report with clearly fictional contact details. | Explain the resident's task and the case outcome. |
| 0:35–0:55 | Show the created case and privacy-redacted stored record. | Point out the case reference and demonstrate that the planted email/phone are absent from persisted content. |
| 0:55–1:15 | Show classification, priority, duplicate check, and reasons in the execution trace. | Explain the deterministic decision and its limits; do not imply an LLM if none is used. |
| 1:15–1:35 | Show routing through the integration fabric and the approval gate. | Identify which connector is synthetic and which action requires operator approval. |
| 1:35–1:50 | Show status update and resolution evidence/proof timeline. | Explain what the audit trail establishes and what it does not establish. |
| 1:50–2:00 | Close on the analytics/dashboard and next pilot measure. | “We will measure handling time, routing success, verified resolution, and privacy incidents in field validation.” |

If the configured build cannot perform an action live, label that step as simulated or show it as a planned integration. Never stage a fake customer or municipal outcome.

## 5. Evidence to attach or capture

- Live canonical URL and a dated screen recording of the demo flow.
- Screenshots or a short trace showing intake, redaction, classification, approval, integration receipt, and resolution evidence.
- Benchmark command, version/commit, synthetic dataset description, sample size, results, and known limitations.
- Data-flow and privacy explanation, including retention, access controls, deletion, and external connector boundaries.
- Field-study protocol plus completed, consented interview/usability records when available.
- Business-model assumptions, pilot scope, and any buyer-interest evidence, clearly distinguishing commitments from conversations.
- Team roster, category eligibility, originality/IP statement, and open-source notices.

## 6. Field-validation plan before making impact claims

Run the existing `docs/FIELD_VALIDATION_PROTOCOL.md` with residents and service-desk operators. Record recruitment criteria, consent, dates, sample size, task completion, observed failures, and participant feedback. For any operational pilot, agree on a baseline and compare the same measures before and during the pilot:

- Median time from report to acknowledged assignment.
- Share of reports routed to the correct service owner on first attempt.
- Share of cases with independently verified resolution evidence.
- Duplicate rate and duplicate-handling outcomes.
- Privacy incidents and count of planted contact details surviving into persisted records.
- Resident and operator task completion and satisfaction, with sample sizes reported.

Do not invent baselines or extrapolate pilot results beyond the observed sample. Publish negative and inconclusive findings alongside positive ones.

## 7. Submission readiness gates

- [ ] Confirm category, team size (maximum six), eligibility, and exact deadline/time zone in the participant platform.
- [x] Rehearse the institutional demo account on the live URL — one-click tour and controlled `Amara Okonjo` admin login verified 16 Dec 2026; production demo operator flag is enabled and the code is in `/opt/tavyra/.env` (share privately).
- [x] Off-host backups — Cloudflare R2 bucket `tavyra-backups`, nightly upload + 30-day pruning, restore verified with `pg_restore --list`.
- [x] Relay Workspace release deployed — 100 features in `docs/FEATURES.md`, staff cockpit at `/app/workflow`, judge briefing at `/judge`.
- [ ] Replace all bracketed or stale values in `submission/SUMMARY_REPORT.md` and this pack.
- [ ] Reconcile every security, privacy, benchmark, and functionality claim with current code and dated evidence.
- [ ] Complete field validation or state plainly that customer need and impact remain unvalidated.
- [x] Pitch deck and 52s demo video exist in `submission/` (inspect/refresh narration before final upload if needed).
- [ ] Check originality, third-party components, licenses, and any required disclosures.
- [ ] Run the repository's documented preflight commands from a clean checkout before final delivery.

## 8. Official requirements reference

The official championship page says entries should identify a real challenge and affected users, define how the agent reasons/plans/uses tools/takes action, and validate customer need, business potential, and measurable impact. It calls for an agent prototype, pitch deck, and demo video; the Grand Final requires a fully functional working agent shown live. The page also states that entries must be original and protect personal, confidential, and organizational data. The public page provides category descriptions and timeline information but no detailed weighted scoring rubric; verify the participant platform for updated submission instructions.

Source: [Create AI Agents Championship — Dubai Chamber of Digital Economy](https://myhub.dubaichamber.com/en/web/dubai-chamber-of-digital-economy/create-ai-agents) (reviewed 10 December 2026).

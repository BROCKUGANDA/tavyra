# Field Validation Protocol

How TAVYRA earns the right to its impact claims. **No field results exist
yet** — every number in this repository today is either (a) synthetic-corpus
validation, or (b) clearly labelled demo data. This protocol defines the
study that replaces (a) with measured evidence before any external claim.
Pre-registering the measures below (before data collection) is deliberate:
it prevents cherry-picking after the fact.

## Study 1 — Problem & willingness interviews (December 2026)

**Sample:** 8–12 residents who reported an issue to an authority in the past
year (include Arabic-first and low-digital-literacy participants; interview
in the participant's language) + 5–8 operators/desk staff at one or two
organisations (municipality, utility or community operator).

**Guide (residents):** walk me through the last issue you reported — channel,
how long it took, what happened next, how you found out, what you wish had
happened. **Guide (operators):** where reports arrive today, where they get
lost, duplicate handling, what an auditable trail would change, what a pilot
would need to prove.

**Record:** `docs/validation-templates/interviews.csv` — one row per
participant; verbatim quotes only with recorded consent.

**Consent script (read aloud, translated as needed):**
> "I'm building a tool that turns community reports into tracked,
> accountable cases. I'm not selling anything and this isn't an official
> channel. With your permission I'd like to note what you say about how
> reporting works today. You can skip anything or stop at any time. I won't
> record your name or contact details in my notes."

## Study 2 — Timed baseline: manual desk vs TAVYRA (December 2026–January 2027)

**Design:** within-subjects. 3–5 operators each process the same set of
**synthetic** cases (start from the 14-case labelled corpus in
`tests/agent-benchmark.test.ts`, extend with 6 planted near-duplicates and
6 new cases) twice: once with their current manual process (spreadsheet/
paper/phone as applicable), once with TAVYRA. Order counterbalanced.
Synthetic cases only — no real resident data enters the study.

**Pre-registered measures** (`docs/validation-templates/timing-study.csv`):

| Measure | Definition | Pre-registered success threshold |
|---|---|---|
| Triage minutes per case | intake→classified-and-queued wall time | ≥40% median reduction vs manual |
| Priority accuracy | % matching the labelled priority | ≥ manual baseline, target ≥85% |
| Duplicate detection | precision/recall vs planted duplicates | precision ≥80% (false flags are costlier) |
| PII leakage | planted email/phone values surviving into stored record | **0** (TAVYRA) |
| Operator corrections | edits needed after agent proposal | reported, no threshold (feeds roadmap) |

**Analysis:** report medians with ranges, per-operator and pooled. Publish
failures in the same table as successes. Any number quoted externally must
carry its source label: *measured (field study, n=…)*, *measured (synthetic
corpus)*, *estimated*, or *proposed*.

## Study 3 — Live pilot (post-submission, if a desk agrees)

90-day single-desk pilot using the real deployment: metrics from
`/api/analytics/summary` (case mix, duplicate rate, intake→execution and
intake→resolution medians) compared against the Study-2 manual baseline
from the same desk. Exit criteria agreed with the desk **before** launch.

## Ethics & data handling

- Synthetic cases for Studies 1–2 tooling tests; real people only as
  interviewed participants with consent, never as test data.
- Interview notes: pseudonymous IDs only; no contact details stored.
- Operators in Study 2 are timed on synthetic work — tell them the purpose
  up front; timing is about the process, not the person.

## Timeline

| When | Milestone |
|---|---|
| Mid-Dec 2026 | Recruit interviewees + one operator desk; freeze case set and thresholds (this document) |
| Late Dec 2026 | Study 1 interviews complete; themes coded |
| Early Jan 2027 | Study 2 timed sessions complete; analysis written into pitch/summary report with labels |
| Jan 2027 | Submit championship pack with measured results (or honest nulls) |

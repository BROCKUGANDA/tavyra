# Business Model — TAVYRA

**Status: proposed, pre-revenue.** No pricing below has been market-tested;
figures are planning hypotheses for the championship business case, to be
validated (or revised) by the field study in
[`FIELD_VALIDATION_PROTOCOL.md`](FIELD_VALIDATION_PROTOCOL.md). Nothing here
is presented as achieved traction — there is no customer yet.

## Who pays, and why

| Segment | Budget owner | Pain TAVYRA removes | Anchor use-case |
|---|---|---|---|
| Municipal service desks (Dubai/UAE municipalities, departments) | Operations / smart-city programme | Reports lost, unauditable triage, no provenance when a resident asks "what happened to my report?" | Intake → verified resolution with a public-grade audit trail |
| Utilities & infrastructure operators (water, power, roads) | Network operations | Field reports arrive by phone/WhatsApp with no durable case identity; duplicates double-dispatch crews | Duplicate-aware case registry + governed work-order dispatch |
| Housing / community managers | Facilities management | Community complaints scattered across channels; handover between shifts loses context | Single case record surviving staff/channel changes |
| NGOs / community organisations | Programme leads | Reporting on behalf of vulnerable residents without exposing their data | Privacy-redacted intake with accountable follow-through |

Residents and reporters are **free by design** (the societal mission and the
data supply both depend on it). Institutions pay for the operational layer:
operator seats, governance, integrations and auditability.

## Proposed pricing (hypotheses to validate)

| Tier | Proposed price | Includes |
|---|---|---|
| Reporter (free) | AED 0 | Submit reports, follow own cases end-to-end |
| Pilot | Free for 90 days, one desk | Deployment, operator onboarding, baseline measurement (the field study) |
| Professional | AED 350 / operator seat / month (annual) | Operations workspace, approvals, Integration Fabric connectors, analytics |
| Enterprise / Government | Custom annual licence | SSO, dedicated tenancy, custom connectors/webhooks, SLA, PDPL support pack |

Rationale: priced against the cost of one mis-dispatched crew visit or one
unresolved resident escalation ticket, not against generic SaaS. The pilot
exists to measure that value before asking for money — success criteria are
pre-registered in the validation protocol.

## Go-to-market motion (next 6 months)

1. **December 2026:** validation study (interviews + timed baseline) with
   residents and 1–2 operator desks; artefact: numbers for the pitch.
2. **January 2027:** championship submission; approach 2–3 UAE operator
   organisations for paid-pilot LOIs (non-binding letters are evidence;
   do not over-claim commitments).
3. **Post-championship:** convert one pilot desk to Professional tier;
   Dubai entity + trade licence (required to receive the grant — see
   [`ELIGIBILITY_CHECKLIST`](../submission/ELIGIBILITY_CHECKLIST.md)); first
   named reference customer.

## Unit economics — stated assumptions (all to be measured)

- Hosting: single-node Hetzner VPS container today with Postgres 17 + RLS
  (`tavyra_app` runtime role); horizontal scale-out and managed Postgres are
  a configuration path costed in the roadmap.
- Email: Resend free/low tier covers verification volume at pilot scale.
- Chain anchoring: **zero spend by design until gates pass**; Merkle batching
  amortises any future anchoring cost across all cases in a batch.
- Support: founder-led during pilots; institutional SLA only in Enterprise.

## Why this wins (and what would kill it)

Wins if: public-sector buyers value *accountable* resolution more than raw
speed (the hash-chain + approval record is the differentiator), and if
residents actually report through it (channel partnerships matter more
than features).

Kill risks: municipalities may already have incumbent CRM/311 systems
(integration, not replacement, is then the sale — hence the Integration
Fabric); procurement cycles are slow (pilot motion must start in parallel
with the championship, not after); a single high-profile privacy incident
in civic tech poisons the category (hence redaction-first architecture and
the honest simulated-execution disclosure over capability theatre).

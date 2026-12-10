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
      (the HTTPS origin from `NEXT_PUBLIC_SITE_URL`; `/api/health` returns
      `status: ok` — verified 7 Dec 2026 through Cloudflare).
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
      inventory filed (inventory and a proprietary default licence are in
      `docs/IP_POSITION.md` + `LICENSE`; the legal entity still needs to confirm
      ownership).

## Pre-flight (48h before submitting)

- [ ] Fresh-clone build passes (`bun install && bun run build`) — no reliance
      on the developer machine's `node_modules` or `.next`.
- [ ] `bun run typecheck && bun run lint && bun run test && bun run test:e2e`
      green; production smoke (`/`, `/sitemap.xml`, `/api/health`, unauth
      `/api/cases` → 401).
- [ ] Demo accounts rehearsed in **production mode** (institutional demo
      identities require `DEMO_OPERATOR_SECRET`; tour always works).
- [ ] Backup of the demo database taken (`bun run db:backup`).
- [ ] Pitch numbers proofread for labels: every figure tagged measured
      (field/synthetic), estimated, or proposed.

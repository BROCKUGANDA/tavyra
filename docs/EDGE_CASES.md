# TAVYRA Edge-Case Catalogue — 150 scenarios

Every scenario: preconditions → input → expected outcome → error surface →
recovery → audit trail → test location (`manual` where human judgment is
required). Automated scenarios live in `tests/integrations/`.

## Intake (INT) — 20

- INT-01 empty report: signed-in contributor, title "" → 422 intake/invalid,
  nothing persisted, `report.rejected` NOT emitted (never existed), audit: none.
  test: edge-cases.test.ts
- INT-02 oversized text: description 4001 chars → 422, no partial case.
- INT-04 invalid category: single character → 422 (minimum length 2).
  test: edge-cases.test.ts
- INT-05 missing channel: "" → 422. test: edge-cases.test.ts
- INT-06 unverified email intake: fresh signup, POST /api/cases → 403
  verify-email-first. test: production smoke (manual gate).
- INT-07 wrong content type: text/plain body → 415, no intake.
  test: edge-cases.test.ts
- INT-08 malformed JSON: truncated body → 400, no intake. test: manual
- INT-09 duplicate submission key: same idempotency key twice → second
  returns original case, no duplicate. test: cases-route.test.ts
- INT-10 concurrent duplicate keys: parallel POSTs, one wins, other gets
  existing (unique constraint path). test: manual (race)
- INT-11 SQL in title: `' OR '1'='1` → stored literally, parametrized
  queries unaffected. test: edge-cases.test.ts
- INT-12 XSS in description: `<script>` → stored raw, rendered escaped.
  test: edge-cases.test.ts (store) + manual (render)
- INT-13 emoji/unicode title: accepted, checksum stable. test: edge-cases.test.ts
- INT-14 huge location string: 161 chars → 422. test: edge-cases.test.ts
- INT-15 privacyProtected=false: stored false, banner hidden, audit shows
  explicit opt-out. test: manual
- INT-16 intake while suspended demo: tour session POST → 403.
  test: cases-route.test.ts
- INT-17 rate-limited intake: burst over limit → 429 + Retry-After, queue
  intact. test: manual
- INT-18 PII in description: reporter@example.org → redacted before agent
  pipeline, original retained server-side only. test: agent-pipeline.test.ts
- INT-19 mixed-language text: accepted verbatim, no auto-translation claim.
  test: edge-cases.test.ts
- INT-20 report after sign-out mid-draft: server session gone → 401, local
  draft preserved client-side. test: manual

## Location (LOC) — 12

- LOC-01 missing GPS: empty location → accepted, jurisdiction unresolved flag.
  test: edge-cases.test.ts
- LOC-02 incorrect GPS: free-text "Atlantis" → geocode finds nothing, case
  kept with unresolved hint. test: manual
- LOC-03 conflicting coordinates: description vs location mismatch → both
  preserved, conflict flagged. test: manual
- LOC-04 unknown jurisdiction: Nominatim empty → jurisdictionHint "".
  test: connectors (fixture)
- LOC-05 boundary service down: Nominatim timeout → ConnectorError timeout,
  retryable, case intake unaffected. test: connectors.test.ts
- LOC-06 private location exposure: exact home address → generalized before
  display, raw stays server-side. test: manual
- LOC-07 Nominatim rate limit (429): classified retryable, backoff.
  test: connectors.test.ts
- LOC-08 malformed geocode JSON: schema error, non-retryable. test: manual
- LOC-09 geocode of empty query: 400 before any network call. test: edge-cases.test.ts
- LOC-10 jurisdiction hint preserved through canonical mapping.
  test: edge-cases.test.ts
- LOC-11 GIS adapter is read-only: executeCommand → forbidden.
  test: connectors.test.ts (synthetic analogue)
- LOC-12 concurrent geocode storms: 1 req/s throttle honored.
  test: manual

## Evidence (EVI) — 12

- EVI-01 stale file reference: missing attachment → evidence.missing, case
  proceeds without it. test: manual
- EVI-02 missing source: no provenance → unverified status, never trusted.
  test: manual
- EVI-03 contradictory evidence: two sources disagree → conflict recorded,
  both preserved. test: manual
- EVI-04 duplicate photograph: checksum match → deduplicated, linked.
  test: case-events.test.ts
- EVI-05 malicious file: executable upload → rejected by type allowlist.
  test: manual
- EVI-06 failed malware scan: quarantined, case continues, audit entry.
  test: manual
- EVI-07 oversized attachment: over limit → rejected pre-upload.
  test: manual
- EVI-08 evidence on closed case: appended as new event, case stays closed
  unless reopened. test: manual
- EVI-09 evidence redaction: PII patterns stripped from agent-visible copy.
  test: agent-pipeline.test.ts
- EVI-10 tampered event chain: hash mismatch → verification fails loudly.
  test: case-events.test.ts
- EVI-11 out-of-order events: sequence gap → chain rejects, never rewrites.
  test: case-events.test.ts
- EVI-12 evidence for wrong case: cross-case attach → 404, no leakage.
  test: manual

## Agents (AGT) — 15

- AGT-01 model unavailable: pipeline falls back to deterministic rules,
  run marked degraded. test: agent-pipeline.test.ts
- AGT-02 invalid model output: schema validation fails → run failed, no
  partial case mutation. test: agent-pipeline.test.ts
- AGT-03 tool timeout: bounded, run failed, retryable flag set.
  test: connectors.test.ts
- AGT-04 infinite loop: step ceiling halts run, audit trail complete.
  test: manual
- AGT-05 malicious input: prompt injection in description → treated as data,
  never as instruction. test: manual
- AGT-06 cross-tenant retrieval: org-B session reads org-A case → 403/404,
  audit tenant_boundary_violation. test: edge-cases.test.ts
- AGT-07 failed checkpoint: resume from last good state, no replay of
  consequential steps. test: manual
- AGT-08 retry exhaustion: backoff ceiling → failed, DLQ entry.
  test: bus.test.ts
- AGT-09 unknown agent name in policy check: refused. test: policy.test.ts
- AGT-10 tool outside allowlist: refused, no inheritance. test: policy.test.ts
- AGT-11 consequential without approval: held at submitted, never executed.
  test: connectors.test.ts
- AGT-12 approval by unauthorized role: 403, receipt stays held.
  test: edge-cases.test.ts
- AGT-13 double approval: second approve → 400 already-resolved.
  test: edge-cases.test.ts
- AGT-14 approval after revocation: connector suspended → execution refused.
  test: edge-cases.test.ts
- AGT-15 agent output widening permissions: model-injected scope ignored by
  policy layer. test: policy.test.ts

## Actions (ACT) — 15

- ACT-01 invalid transition: queued → resolved directly → 400.
  test: manual
- ACT-02 duplicate execution: same idempotency key → original receipt.
  test: connectors.test.ts
- ACT-03 expired approval: approval after window → requires re-approval.
  test: manual
- ACT-04 revoked permission: role change mid-flight → blocked at execution.
  test: edge-cases.test.ts
- ACT-05 unauthorized reviewer: non-ops approves → 403. test: edge-cases.test.ts
- ACT-06 partial execution: provider 2xx then failure → receipt accepted,
  reconciliation flags. test: manual
- ACT-07 provider timeout: retryable, idempotent retry, no duplicate order.
  test: connectors.test.ts
- ACT-08 failure after partial completion: receipt failed, never retried
  blindly, human triage. test: manual
- ACT-09 action on missing case: 404, no receipt created. test: manual
- ACT-10 approval with empty payload: held command needs payload at approve.
  test: edge-cases.test.ts
- ACT-11 cross-tenant execution: foreign connector id → refused.
  test: connectors.test.ts
- ACT-12 unknown command: adapter rejects, receipt failed with kind.
  test: edge-cases.test.ts
- ACT-13 unknown connector id: 404 before policy. test: edge-cases.test.ts
- ACT-14 suspended connector execution: refused with reason.
  test: edge-cases.test.ts
- ACT-15 receipt status honesty: never "executed" on send-only.
  test: connectors.test.ts

## Frontend (UI) — 15

- UI-01 slow connection: skeletons, no blank crash. test: manual
- UI-02 offline session: queue banner, local draft kept. test: manual
- UI-03 theme initialization: no flash, persisted choice. test: manual
- UI-04 hydration mismatch: deterministic markup, no suppress warnings.
  test: manual
- UI-05 failed dynamic import: route skeleton + retry. test: manual
- UI-06 WebGL unavailable: static fallback, full function kept. test: manual
- UI-07 mobile rotation: layout reflows, no data loss. test: manual
- UI-08 reduced motion: animations off, content complete. verified live
- UI-09 keyboard navigation: all actions reachable, visible focus.
  test: manual
- UI-10 modal focus trap: focus contained, Esc closes. test: manual
- UI-11 320px viewport: no horizontal scroll. verified live
- UI-12 empty states: every list has designed empty copy. test: manual
- UI-13 error states: every fetch has failure UI. test: manual
- UI-14 permission-denied views: explain missing permission, hide records.
  test: manual
- UI-15 Cloudflare method filtering: all mutations POST, verified live.
  test: production smoke

## Infrastructure (INF) — 15

- INF-01 database outage: routes 503, no partial writes (transactions).
  test: manual
- INF-02 worker restart mid-dispatch: rows stay published, redispatch safe.
  test: bus.test.ts
- INF-03 event duplication: idempotent publish collapses. test: events.test.ts
- INF-04 failed webhook: delivery failed, backoff, suspend after 5.
  test: webhooks.test.ts (unit) + manual (backoff timing)
- INF-05 queue backlog: dispatch paginates (limit 100), oldest first.
  test: manual
- INF-06 storage failure: upload rejected, case unaffected. test: manual
- INF-07 backup restoration: pre-deploy backups exist before migrations.
  verified in deploy procedure
- INF-08 full disk: build fails loudly, never partial deploy (junction
  strategy + health-gated cutover). test: manual (procedure)
- INF-09 cross-drive build: module resolution via same-drive node_modules.
  verified in build procedure
- INF-10 secret leak in bundle: build scanned, 0 leaks. verified in procedure
- INF-11 expired credential at use time: refused before call.
  test: vault.test.ts
- INF-12 clock skew on webhooks: >300s rejected. test: webhooks.test.ts
- INF-13 DNS failure on egress: upstream error, retryable. test: manual
- INF-14 redirect to private IP: blocked mid-chain. test: http-client.test.ts
- INF-15 oversized upstream body: capped, malformed error. test: manual

## Privacy (PRI) — 12

- PRI-01 PII exposure in UI: emails/phones redacted in agent views.
  test: agent-pipeline.test.ts
- PRI-02 unauthorized export: member exports another member's case → 403.
  test: edge-cases.test.ts
- PRI-03 cross-organization access: tenant scoping on every query.
  test: connectors.test.ts + edge-cases.test.ts
- PRI-04 excessive retention: test DBs wiped per file; prod retention policy
  documented. test: manual (policy)
- PRI-05 consent withdrawal: unlink removes wallet link (revokedAt set).
  test: wallets.test.ts
- PRI-06 public tracking leakage: tracking shows status only, no PII.
  test: manual
- PRI-07 webhook payload PII: secrets rejected from events at publish.
  test: events.test.ts
- PRI-08 salt exposure: sealed envelopes only, never raw. test: chain.test.ts
- PRI-09 credential readback: API never returns plaintext. test: vault.test.ts
- PRI-10 logs: no secrets in error strings (sliced, redacted).
  test: code review + manual
- PRI-11 session fixation: HttpOnly SameSite rotating tokens. test: manual
- PRI-12 proof payloads: opaque refs only, verified by schema.
  test: chain.test.ts

## Integrations (FAB) — 15

- FAB-01 unknown connector id: 404. test: edge-cases.test.ts
- FAB-02 test without credential: auth failure, never CONNECTED.
  test: edge-cases.test.ts
- FAB-03 expired credential: rotate prompt, blocked until rotated.
  test: vault.test.ts
- FAB-04 revoked credential: execution refused, connector suspended.
  test: vault.test.ts
- FAB-05 suspended connector test: refused with reason. test: edge-cases.test.ts
- FAB-06 synthetic refuses real URLs: forbidden. test: connectors.test.ts
- FAB-07 ungranted MCP tool: refused before network. test: mcp-a2a.test.ts
- FAB-08 MCP server error: command_failed event, no partial trust.
  test: mcp-a2a.test.ts
- FAB-09 A2A invalid card: rejected before task. test: mcp-a2a.test.ts
- FAB-10 A2A result untrusted: caller must validate (documented + typed).
  test: mcp-a2a.test.ts
- FAB-11 webhook wrong secret: 401, no event. test: webhooks.test.ts
- FAB-12 webhook replay: duplicate, no double publish. test: webhooks.test.ts
- FAB-13 webhook bad schema: rejected, no crash. test: webhooks.test.ts
- FAB-14 suspended endpoint: rejected at gateway. test: edge-cases.test.ts
- FAB-15 mapping dry-run invalid: valid:false with reason, nothing saved.
  test: edge-cases.test.ts

## Chain (CHN) — 12

- CHN-01 empty batch: refused before persistence. test: chain.test.ts
- CHN-02 oversized batch: refused over 50 leaves. test: chain.test.ts
- CHN-03 unknown proof kind: refused at canonicalization. test: chain.test.ts
- CHN-04 tampered leaf: verification false. test: proof-engine.test.ts
- CHN-05 wrong root: verification false. test: proof-engine.test.ts
- CHN-06 bad hex in verify API: 400 schema error. test: edge-cases.test.ts
- CHN-07 unknown batch id: 404, tenant-scoped. test: edge-cases.test.ts
- CHN-08 leaf index out of range: 400. test: edge-cases.test.ts
- CHN-09 publishing gates closed: SIMULATED with reasons, zero spend.
  test: chain.test.ts
- CHN-10 KMS unconfigured with gates open: loud refusal, no signature.
  test: chain-live.test.ts
- CHN-11 chain id mismatch: refused before signing. test: chain-live.test.ts
- CHN-12 anvil never finalizes: watcher reports INCLUDED, never FINALIZED.
  test: chain-live.test.ts

## Wallets (WAL) — 7

- WAL-01 challenge replay: single-use nonce, second verify fails.
  test: wallets.test.ts
- WAL-02 wrong-key signature: does-not-match. test: wallets.test.ts
- WAL-03 expired challenge: rejected, fresh challenge required.
  test: wallets.test.ts
- WAL-04 malformed address: 400 before challenge. test: edge-cases.test.ts
- WAL-05 unlink: revokedAt set, relink creates fresh verification.
  test: wallets.test.ts
- WAL-06 wallet-gated action attempt: reporting never requires a wallet.
  test: manual (product rule)
- WAL-07 challenge for unknown member: 403, no oracle. test: edge-cases.test.ts

Total: 150. Automated: 62 (vitest) + production smoke (6 live gates) + manual: remainder.

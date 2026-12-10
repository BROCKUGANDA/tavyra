# TAVYRA Proof Format

One commitment scheme across TypeScript, Solidity and Rust. Any party can
recompute every value from the documented construction plus the golden
vectors in `tests/integrations/proof-engine.test.ts` (TS),
`blockchain/ethereum/test/` (Solidity) and `blockchain/shared/hashing-rs/tests/`
(Rust). All three suites assert the same constants.

## Canonicalization — RFC 8785 (JSON Canonicalization Scheme)

- UTF-8, no whitespace outside strings.
- Object keys sorted by UTF-16 code units.
- Numbers: integers plain; floats shortest round-trip (`Number.toString`
  semantics; `e+` exponent form).
- Strings: `"` `\` `\b` `\f` `\n` `\r` `\t` escapes; other control
  characters as `\u00xx`. Lone surrogates are escaped, never emitted raw.
- `undefined`, functions, symbols, BigInt and non-finite numbers are
  rejected — they have no canonical form.

## Versioned payloads

Every payload carries `schema: "1.0.0"`. Covered kinds (`PROOF_KINDS`):

CaseSubmitted, EvidenceAttached, EvidenceVerified, IncidentCorrelated,
JurisdictionResolved, ActionProposed, ActionApproved, ActionExecuted,
ResolutionSubmitted, ResolutionVerified, CaseClosed.

Payloads contain opaque references only (`ref`, `by`, `at`). Never
names, contacts, coordinates, contents, credentials or salts.

## Commitments

A fresh 32-byte salt is generated per leaf (`randomBytes`) and AES-256-GCM
sealed into the leaf's `saltRef`. Only the hash is stored with the batch.

```text
leaf   = SHA256(0x00 || schema_version || salt || canonical_payload)
parent = SHA256(0x01 || left || right)
```

- Domain bytes separate leaves from internal nodes.
- Odd layers duplicate the last node (documented, deterministic).
- Proofs carry orientation: `{ sibling, siblingIsLeft }`.
- Verification recomputes from leaf to root and compares in one step.

## Anchoring hierarchy

```text
Event payload → leaf → Solana batch proof → batch root
    → daily checkpoint inclusion proof → Ethereum checkpoint root
```

This proves inclusion relationships between independently anchored
commitments. It is NOT a trustless cross-chain bridge and must never be
described as one.

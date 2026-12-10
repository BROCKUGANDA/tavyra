# TAVYRA Mainnet Deployment Procedure

This is the procedure — not a deployment record. Nothing below has been
executed. Each stage requires its listed approval before the next begins.

## Stage 1 — Local development [COMPLETE]

- Shared hashing engine (TS + Rust) with identical golden vectors.
- Solidity registry + 15 Foundry tests (unit, access, duplicate, pause,
  events, fuzz).
- Anchor program source; `cargo check` clean.
- Proof builder, dry-run publisher, dev-mode API + UI.
- Contract tests: `tests/integrations/chain.test.ts`.

## Stage 2 — Ethereum test deployment [BLOCKED]

Needs: Sepolia RPC, Sepolia ETH, deployer key in KMS, Etherscan key,
independent review slot, written deployment approval.

1. `forge script Deploy --rpc-url $SEPOLIA --broadcast --verify`
2. Access-control, duplicate, pause and fork tests against Sepolia.
3. Independent explorer verification of source.
4. Record: contract address, deployment tx, chain id, compiler version.

## Stage 3 — Solana devnet deployment [BLOCKED]

Needs: Anchor CLI + Solana toolchain on the build host, devnet SOL,
Squads devnet governance, written deployment approval.

1. `anchor build --verifiable`, record verifiable build hash.
2. Deploy to devnet, initialize Config PDA, set publisher.
3. PDA derivation, publisher, pause and upgrade-authority tests.
4. Record: program id, deployment signature, IDL.

## Stage 4 — Dual-network integration [BLOCKED on 2+3]

Anchor identical commitments through both stacks; verify both roots
match; exercise failure/retry; validate the event-to-checkpoint path.

## Stage 5 — Security review [BLOCKED]

Independent contract review, Solana program review, fuzz + invariant
suites, key-management review, multisig validation, privacy inspection,
RPC failover drills, budget validation. Unresolved high/critical
findings block release — no exceptions.

## Stage 6 — Mainnet preparation [BLOCKED]

Acquiring mainnet ETH/SOL, production deployer, 3-of-N Safe admin,
publisher permissions, cost estimates, deployment simulation, written
deployment approval. Program upgrade authority moves to Squads BEFORE
any mainnet transaction.

## Stage 7 — Mainnet deployment [BLOCKED]

Publish: contract address, deployment tx, chain id, compiler version,
source verification, Safe admin, publisher config; program id,
deployment signature, version, IDL, verifiable build, upgrade authority,
Squads address. NEVER invent these values.

## Stage 8 — Mainnet smoke tests [BLOCKED]

One explicitly approved low-value anchor; verify all 12 checks in the
spec (network, signer, broadcast, receipt, root match, indexer,
finality ×2, backend records, frontend links, proof verification,
no duplicate).

## Stage 9 — Controlled rollout [BLOCKED]

Limited event types, low volume, daily caps, monitoring, alerts,
reconciliation, emergency pause. Scale only on measured behavior.

## Treasury

Out of scope for the Proof Relay release. Separate contracts, approvals
and audits. No token.

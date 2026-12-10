# TAVYRA Chain Architecture

## Networks

| Network | Chain / cluster | Registry | Status |
|---|---|---|---|
| Ethereum Mainnet | chain id 1 | `TavyraProofRelayRegistry` (Solidity + OpenZeppelin) | Source + Foundry tests; NOT deployed |
| Solana Mainnet-beta | mainnet-beta | `tavyra-proof-relay` (Anchor) | Source + `cargo check`; NOT deployed |

Network selection is centralized in `src/lib/chain/config.ts`. No network
is inferred from frontend state. Publishing stays disabled unless every
release gate passes (explicit enablement + RPC + deployed address +
signer reference).

## Components

- `blockchain/shared/proof-engine.ts` — canonicalization, commitments,
  Merkle trees, proofs, verification (TypeScript).
- `blockchain/shared/hashing-rs/` — the same engine in Rust with golden
  vector tests (`cargo test` green).
- `blockchain/ethereum/` — Foundry project; registry contract + 15 tests
  (golden vectors, access control, duplicates, pause, fuzz).
- `blockchain/solana/programs/tavyra-proof-relay/` — Anchor program
  (Config + Batch PDAs, publisher roles, pause, events). Compiles with
  `cargo check`. Full `anchor build`/`anchor test` requires the Anchor
  CLI + Solana toolchain (Stage 6 blocker).
- `src/lib/chain/proof-builder.ts` — event → canonical payload → salted
  leaf → batch + sealed salts + per-network anchor jobs.
- `src/lib/chain/publisher.ts` — coordinator state machine; advances to
  SIMULATED with honest dry-run receipts in development. The broadcast
  path throws until Stage 6/7 lands.
- `src/lib/chain/config.ts` — env parsing + release gates.
- API: `/api/chain/networks`, `/health`, `/proofs` (list/build/proof/
  verify), `/anchor` (advance), `/fees`, `/reconciliation`.
- UI: `#/chain` — networks, gates, batches, proof fetch + verify, fees.

## Data

`ChainNetwork`, `ChainContract`, `ProofBatch`, `ProofBatchLeaf`
(hash + sealed salt reference only), `ChainAnchor` (QUEUED → … →
FINALIZED state machine), `WalletAccount`, `ChainFeeRecord`,
`ChainHealthCheck`. No private keys anywhere.

## What is deliberately absent

Mainnet/testnet deployments, RPC providers, funded signers, KMS, Safe/
Squadrats governance, Etherscan verification, audits, wallet
authentication, treasury. See MAINNET_DEPLOYMENT.md (procedure) and
MAINNET_RELEASE_REPORT.md (status: NOT released, blockers listed).

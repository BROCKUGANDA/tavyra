# MAINNET RELEASE REPORT — TAVYRA Proof Relay

**Status: NOT RELEASED. No mainnet component is complete.**

## What is verified and working

| Claim | Evidence |
|---|---|
| TS proof engine canonicalizes, commits, proves, verifies | `tests/integrations/proof-engine.test.ts` — 8/8, golden vectors |
| Rust engine reproduces TS vectors byte-for-byte | `cargo test -p tavyra-proof-hashing` — 3/3 |
| Solidity registry enforces policy | `forge test` — 15/15 (golden vectors, access, duplicates, pause, fuzz) |
| Anchor program compiles | `cargo check` clean (warnings only) |
| Batches build from real resolutions with sealed salts | `tests/integrations/chain.test.ts` — 8/8 |
| Ethereum broadcast path works end to end on a local chain | anvil deploy → sign → broadcast → receipt → independent on-chain read |
| Release gates refuse unsigned mainnet action | KMS-blocked advance, chain-id mismatch refusal |
| Wallets link/verify/unlink with real signatures | SIWE + ed25519, 5/5 tests |
| Live mainnet reads with zero spend | chain id, USDC contract, epoch, system account |
| 150-scenario edge catalogue, high-value subset automated | `docs/EDGE_CASES.md` + `tests/integrations/edge-cases.test.ts` — 30/30 |

## What does NOT exist (blockers)

1. No contract deployed anywhere — no address, no tx hash, no verification.
   Attempted: fresh throwaway deployer `0xC012…D4B5` generated (testnet-only);
   permissionless Sepolia funding exhausted (authenticated faucets need a
   human account; PoW faucet needs hours of CPU mining). Runbook:
   `blockchain/docs/DEPLOY_SEPOLIA.md` — fires in one step once funded.
2. No program deployed anywhere — placeholder ID `9AUML…x2mt` is unowned.
   Attempted: Solana CLI 4.4.1 installed (WSL); devnet + testnet RPC
   airdrops rate-limited/closed for this environment; faucet.solana.com
   explicitly declines automated agents and asks for a human claim.
   Runbook: `blockchain/docs/DEPLOY_DEVNET.md`.
3. No RPC providers configured (all production endpoints empty).
4. No funded publisher wallets; no KMS/HSM; no Safe/Squads governance.
5. No independent security review (contract, program, keys, privacy).
6. No Etherscan API key (human signup; Sourcify path needs no key and is
   wired into the deploy script via `--verify --verifier sourcify`).
7. No mainnet smoke test, no rollout, no treasury module (explicitly future work).

## Acceptance criteria status (§N)

1–4. Reads: DONE (live mainnet chain-id, contract reads, epoch, accounts — zero spend, tested). Writes: NOT DONE (no deployments to write to; anvil proves the path).
5–6. Real deployed identifiers + verified artifacts: NOT DONE.
7. Identical cross-language commitments: DONE — TS↔Rust↔Solidity golden vectors (`proof-engine`, `cargo test`, `forge test`).
8. Independently checkable inclusion proofs: DONE locally (verify endpoint + UI + 8/8 tests).
9. Safe publishing backend: DONE against a local EVM (anvil: deploy → sign → broadcast → receipt → independent on-chain verification → honest non-finality). KMS unimplemented — mainnet broadcast refused by design.
10. Wallet connectivity: DONE server-side + UI (SIWE via viem, Solana via ed25519; single-use nonces, unlink/revoke). Optional; never gates reporting.
11. No ETH/SOL required to report: DONE (wallets optional; reads use free public RPCs).
12. All PII off-chain: DONE (hashes + sealed salts only; catalogue PRI section).
13–18. Chain-state honesty, finality, recovery, isolation, budgets: DONE in code and proven on anvil where possible (indexer cursors, finalized-tag gating, reconciliation job); no live chain to track yet.
19. Roles protected: DONE in code (AccessControl, publisher roles, pause, Safe-ready admin); UNVALIDATED on-chain.
20. Budgets enforced: DONE in code (daily caps, fee ceilings, retry ceilings, spend ledger); UNFUNDED in reality.
21. On-chain verification visible in app: DONE against local batches (proof viewer + verify tab); no mainnet links to show.
22. End-to-end real-mainnet demonstration: NOT DONE — blocked on funds, keys, RPC, audit.

**Nothing in this repository should be read as mainnet readiness. The
working Proof Relay core is real; every chain touchpoint beyond it is
explicitly gated and documented above.**

# Solana Devnet Deployment Runbook — tavyra-proof-relay

Status: READY TO FIRE. Program compiles (`cargo check` clean), Solana CLI
4.4.1 installed in WSL, golden vectors proven. Only missing input: devnet
SOL in the throwaway program keypair (public RPC faucets are closed or
rate-limited for this environment).

## 0. Prerequisites (one-time, human)

1. Fund the throwaway devnet keypair (testnet only, zero value):
   `DUp4eTuF2sv1AYk1gwk2EaoDo9yarUuGHZCkTNHUpJm1`
   `solana airdrop 2 <address> --url devnet` (retry after rate-limit reset)
   or faucet.solana.com (declines automated agents; a human claim works).
2. Replace the placeholder program id everywhere with the funded keypair's
   pubkey: `declare_id!` in `lib.rs` + `Anchor.toml` + tests + docs.

## 1. Build

Anchor CLI is not installed; build with the platform tools directly:

```bash
# inside WSL with the solana toolchain on PATH
cd blockchain/solana/programs/tavyra-proof-relay
cargo build-bpf --verifier docker  # verifiable build; record the hash
```

## 2. Deploy

```bash
solana program deploy target/deploy/tavyra_proof_relay.so \
  --url devnet --program-id <KEYPAIR>.json
solana program show --programs <PROGRAM_ID> --url devnet
```

## 3. Initialize + anchor one batch

```bash
# initialize_config(admin=<squads-or-test-admin>, publisher=<publisher>)
# anchor_batch(<batch_id>, <root>, 1, <leaf_count>)
# via the app: build batch, then advance the solana anchor (Stage 6 signer)
```

Record: program id, deployment signature, slot, IDL (generate from the
Anchor source with `anchor idl build` once the CLI is installed, or hand
the audited source + `anchor expand` output as the interface reference).

## 4. Notes

- Upgrade authority stays with the deploy keypair on devnet; mainnet
  MUST move it to Squads before any real anchor.
- The faucet at faucet.solana.com explicitly declines automated agents;
  budget a human click or a funded keypair for every devnet round.

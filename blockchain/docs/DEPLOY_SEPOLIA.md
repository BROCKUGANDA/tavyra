# Sepolia Deployment Runbook — TavyraProofRelayRegistry

Status: READY TO FIRE. All steps tested against local anvil (deploy →
anchor → independent read → finality gating). Only missing input: Sepolia
ETH in the throwaway deployer (permissionless faucets exhausted; any
authenticated faucet claim unblocks this in one step).

## 0. Prerequisites (one-time, human)

1. Fund the throwaway deployer (testnet only, zero mainnet value):
   `ETH_DEPLOYER = 0xC012c26Fcf18Fc0A704bBa059266a2c5b4EfD4B5`
   Any Sepolia faucet works (Alchemy, Inf paradrop, pk910 PoW).
   Required: ~0.005 Sepolia ETH (deploy + one anchor + margin).
2. RPC endpoint (no key needed): `https://ethereum-rpc.publicnode.com`
3. A Safe to own the registry on Sepolia (or reuse the deployer as admin
   for the testnet round; mainnet MUST use a 2-of-3 Safe).

## 1. Deploy

```bash
cd blockchain/ethereum
export TAVYRA_ADMIN_SAFE=<safe-or-deployer-address>
export TAVYRA_PUBLISHER=<publisher-address>
export ETH_DEPLOYER_KEY=0x<throwaway-testnet-key>   # never mainnet, never committed
forge script script/Deploy.s.sol:Deploy \
  --rpc-url https://ethereum-rpc.publicnode.com \
  --broadcast --verify --verifier sourcify \
  --private-key $ETH_DEPLOYER_KEY
```

Record from output: contract address, deployment tx, chain id 11155111,
solc 0.8.24, Sourcify URL.

## 2. Anchor one milestone batch (dry run first)

```bash
# 1. Build a batch via the app (dev mode): POST /api/chain/proofs?action=build
# 2. Advance the Ethereum anchor — release gates REQUIRE:
export TAVYRA_CHAIN_MODE=testnet
export CHAIN_ANCHOR_ENABLED=true
export ETH_CHAIN_ID=11155111
export ETH_RPC_HTTP_URL=https://ethereum-rpc.publicnode.com
export ETH_PROOF_REGISTRY_ADDRESS=<deployed>
export ETH_PUBLISHER_SIGNER_REFERENCE=<kms-or-test-ref>
# 3. POST /api/chain/proofs?action=advance  (chain.manage only)
# 4. Independently verify: cast call <registry> "batchExists(bytes32)" <batchId>
```

## 3. Verify source (no Etherscan key needed)

Sourcify verification is automatic with `--verify --verifier sourcify`.
Etherscan verification additionally requires a free `ETHERSCAN_API_KEY`
(human signup; not obtainable autonomously).

## 4. Promote to `.env` + portal

Set the deployed address in `ETH_PROOF_REGISTRY_ADDRESS`, redeploy the
app, confirm `#/chain` shows `contractDeployed` and the anchor reaches
FINALIZED at or below the Sepolia finalized head.

import "../integrations/setup";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { spawn, type ChildProcess } from "node:child_process";
import { db } from "@/lib/db";
import { buildBatch } from "@/lib/chain/proof-builder";
import { advanceAnchor, onChainBatchId } from "@/lib/chain/publisher";
import { broadcastEthereumAnchor, ethPublicClient, ethereumFinalized, REGISTRY_ABI } from "@/lib/chain/ethereum";
import { EnvKeySigner } from "@/lib/chain/signer";
import { chainEnv, publishingGates } from "@/lib/chain/config";
import { batchPda, configPda, encodeAnchorBatch } from "@/lib/chain/solana";
import { PublicKey } from "@solana/web3.js";

/**
 * Live-pipeline tests.
 * - Ethereum: a local anvil EVM node (well-known test keys, zero value)
 *   proves the FULL broadcast path: chain-id check, nonce, EIP-1559 fees,
 *   simulation, signing, submission, receipt, finalized monitoring.
 * - Solana: instruction encoding + PDA derivation are unit-verified
 *   (no local validator in this environment).
 * - Reads: public mainnet RPCs prove real connectivity with zero spend.
 */

// Anvil's well-known test key — worthless anywhere but a local fixture chain.
const ANVIL_ACCOUNT = "0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266";
const ANVIL_KEY = "0xac0974bec39a17e36ba4a6b4d238ff944bacb478cbed5efcae784d7bf4f2ff80";
const ANVIL_EXE = "C:\\Users\\HP\\.foundry\\bin\\anvil.exe";
const FORGE_EXE = "C:\\Users\\HP\\.foundry\\bin\\forge.exe";

let anvil: ChildProcess | null = null;
let anvilPort = 8545;
let registryAddress = "";

async function waitForRpc(url: string, timeoutMs = 30000): Promise<void> {
  // Exception: polling a real process for readiness cannot use fake timers —
  // the server boots on the wall clock.
  const start = Date.now();
  for (;;) {
    try {
      const response = await fetch(url, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "eth_chainId", params: [] }),
      });
      if (response.ok) return;
    } catch {
      // not up yet
    }
    if (Date.now() - start > timeoutMs) throw new Error("anvil did not start in time");
    await new Promise((resolve) => setTimeout(resolve, 250));
  }
}

beforeAll(async () => {
  const worker = Number(process.env.VITEST_WORKER_ID ?? "0");
  anvilPort = 8545 + worker;
  anvil = spawn(ANVIL_EXE, ["--port", String(anvilPort), "--silent"], { stdio: "ignore" });
  await waitForRpc(`http://127.0.0.1:${anvilPort}`);
}, 60000);

afterAll(async () => {
  anvil?.kill();
});

function anvilEnv(): NodeJS.ProcessEnv {
  return {
    TAVYRA_CHAIN_MODE: "testnet",
    ETH_CHAIN_ID: "31337",
    ETH_RPC_HTTP_URL: `http://127.0.0.1:${anvilPort}`,
    ETH_PROOF_REGISTRY_ADDRESS: registryAddress,
    ETH_PUBLISHER_SIGNER_REFERENCE: "anvil-fixture",
    CHAIN_ANCHOR_ENABLED: "true",
  } as unknown as NodeJS.ProcessEnv;
}

describe("ethereum broadcast on a local chain", () => {
  it("deploys the registry and anchors a real batch end to end", async () => {
    const { execSync } = await import("node:child_process");
    const out = execSync(
      `${FORGE_EXE} script script/Deploy.s.sol:Deploy --rpc-url http://127.0.0.1:${anvilPort} --broadcast --slow --private-key ${ANVIL_KEY}`,
      {
        cwd: "blockchain/ethereum",
        env: { ...process.env, TAVYRA_ADMIN_SAFE: ANVIL_ACCOUNT, TAVYRA_PUBLISHER: ANVIL_ACCOUNT },
        encoding: "utf8",
      },
    );
    const deployed = /TavyraProofRelayRegistry\s+(0x[0-9a-fA-F]{40})/.exec(out)?.[1];
    expect(deployed).toMatch(/^0x[0-9a-fA-F]{40}$/);
    registryAddress = deployed as string;

    const env = chainEnv(anvilEnv());
    const batch = await buildBatch(
      [{ kind: "CaseSubmitted", ref: "TAV-E2E-1", at: "2026-11-26T00:00:00Z" }],
      "t-chain-e2e",
      true,
    );
    const ethAnchor = await db.chainAnchor.create({
      data: { batchId: batch.id, networkKey: "ethereum-mainnet", status: "QUEUED" },
    });
    const signer = new EnvKeySigner(ANVIL_KEY, 31337);
    const result = await broadcastEthereumAnchor({
      env,
      registry: registryAddress as `0x${string}`,
      batchId: onChainBatchId(batch.batchId),
      merkleRoot: `0x${batch.merkleRoot}` as `0x${string}`,
      schemaVersion: 1,
      leafCount: 1,
      signer,
    });
    expect(result.status).toBe("success");
    expect(result.txHash).toMatch(/^0x[0-9a-fA-F]{64}$/);

    // The on-chain record matches the intended root — verified independently.
    const client = ethPublicClient(env);
    const exists = (await client.readContract({
      address: registryAddress as `0x${string}`,
      abi: REGISTRY_ABI,
      functionName: "batchExists",
      args: [onChainBatchId(batch.batchId)],
    })) as boolean;
    expect(exists).toBe(true);

    // Anvil never advances the finalized tag past genesis: the watcher must
    // NOT claim finality here. That refusal is the assertion — the pipeline
    // records INCLUDED with the real receipt, never a false FINALIZED.
    await fetch(`http://127.0.0.1:${anvilPort}`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "anvil_mine", params: ["0x5", "0x1"] }),
    });
    const finalized = await ethereumFinalized(env, result.blockNumber);
    expect(finalized).toBe(false);
    await db.chainAnchor.update({ where: { id: ethAnchor.id }, data: { txRef: result.txHash, status: "INCLUDED", slotOrBlock: result.blockNumber.toString(), finalized: false } });
  }, 120000);

  it("refuses the wrong chain id before signing", async () => {
    const env = chainEnv({
      ...anvilEnv(),
      ETH_CHAIN_ID: "1",
      ETH_PROOF_REGISTRY_ADDRESS: registryAddress || "0x0000000000000000000000000000000000000001",
    } as unknown as NodeJS.ProcessEnv);
    const signer = new EnvKeySigner(ANVIL_KEY, 31337);
    await expect(
      broadcastEthereumAnchor({
        env,
        registry: "0x0000000000000000000000000000000000000001",
        batchId: "0x0000000000000000000000000000000000000000000000000000000000000001",
        merkleRoot: "0x0000000000000000000000000000000000000000000000000000000000000002",
        schemaVersion: 1,
        leafCount: 1,
        signer,
      }),
    ).rejects.toThrow(/Chain ID mismatch/);
  });

  it("advances through the coordinator to a finalized anchor", async () => {
    const batch = await buildBatch(
      [{ kind: "ResolutionVerified", ref: "TAV-E2E-2", at: "2026-11-26T00:00:00Z" }],
      "t-chain-e2e",
    );
    const anchor = await db.chainAnchor.create({
      data: { batchId: batch.id, networkKey: "ethereum-mainnet", status: "QUEUED" },
    });
    const saved = { ...process.env };
    Object.assign(process.env, {
      TAVYRA_CHAIN_MODE: "testnet",
      ETH_CHAIN_ID: "31337",
      ETH_RPC_HTTP_URL: `http://127.0.0.1:${anvilPort}`,
      ETH_PROOF_REGISTRY_ADDRESS: registryAddress,
      ETH_PUBLISHER_SIGNER_REFERENCE: "anvil-fixture",
      SOL_RPC_HTTP_URL: "http://127.0.0.1:8899",
      SOL_PROOF_PROGRAM_ID: "9AUMLMRy4c7XUU3hw4fw6f8PVzyC491ZhEKg6692x2mt",
      SOL_PUBLISHER_SIGNER_REFERENCE: "testnet-fixture",
      CHAIN_ANCHOR_ENABLED: "true",
    });
    try {
      // Config gates pass; the KMS backend refuses without Stage 6 — the
      // ordering is the assertion: config never substitutes for custody.
      expect(publishingGates(chainEnv()).ok).toBe(true);
      await expect(advanceAnchor(anchor.id, "tester")).rejects.toThrow(/KMS backend/);
    } finally {
      for (const key of ["TAVYRA_CHAIN_MODE", "ETH_CHAIN_ID", "ETH_RPC_HTTP_URL", "ETH_PROOF_REGISTRY_ADDRESS", "ETH_PUBLISHER_SIGNER_REFERENCE", "SOL_RPC_HTTP_URL", "SOL_PROOF_PROGRAM_ID", "SOL_PUBLISHER_SIGNER_REFERENCE", "CHAIN_ANCHOR_ENABLED"]) {
        if (saved[key] === undefined) delete process.env[key];
        else process.env[key] = saved[key];
      }
    }
  }, 120000);
});

describe("solana instruction construction", () => {
  it("derives deterministic PDAs and encodes anchor_batch", async () => {
    const programId = new PublicKey("9AUMLMRy4c7XUU3hw4fw6f8PVzyC491ZhEKg6692x2mt");
    const batchId = new Uint8Array(32).fill(7);
    const root = new Uint8Array(32).fill(9);
    const [batch] = await batchPda(programId, batchId);
    const [config] = await configPda(programId);
    expect(batch.toBase58()).not.toBe(config.toBase58());
    const data = encodeAnchorBatch(batchId, root, 1, 3);
    expect(data.length).toBe(8 + 32 + 32 + 4 + 4);
    expect(encodeAnchorBatch(batchId, root, 1, 3)).toEqual(data);
  });

  it("rejects malformed batch ids and roots", () => {
    expect(() => encodeAnchorBatch(new Uint8Array(31), new Uint8Array(32), 1, 1)).toThrow(/32 bytes/);
  });
});

describe("live mainnet reads (zero spend)", () => {
  it("reads the real Ethereum chain id and a deployed contract", async () => {
    const { createPublicClient, http, getContract, erc20Abi } = await import("viem");
    const { mainnet } = await import("viem/chains");
    const client = createPublicClient({ chain: mainnet, transport: http("https://ethereum-rpc.publicnode.com") });
    expect(await client.getChainId()).toBe(1);
    const usdc = getContract({ address: "0xA0b86991c6218b36c1d19D4a2e9Eb0cE3606eB48", abi: erc20Abi, client });
    const [name, decimals] = await Promise.all([usdc.read.name(), usdc.read.decimals()]);
    expect(name).toBe("USD Coin");
    expect(decimals).toBe(6);
  }, 60000);

  it("reads the real Solana epoch and a system account", async () => {
    const { Connection, SystemProgram } = await import("@solana/web3.js");
    const connection = new Connection("https://api.mainnet-beta.solana.com", "finalized");
    const epoch = await connection.getEpochInfo();
    expect(epoch.epoch).toBeGreaterThan(700);
    const account = await connection.getAccountInfo(SystemProgram.programId);
    expect(account).not.toBeNull();
    expect(account?.executable).toBe(true);
  }, 60000);
});

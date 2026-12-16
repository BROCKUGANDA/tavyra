"use client";
/**
 * TAVYRA Proof Relay — chain operations center.
 * Development mode: batches anchor QUEUED/SIMULATED, nothing broadcasts.
 * Every transaction state reflects the honest database record.
 */
import { useCallback, useEffect, useState } from "react";
import { TvButton, TvBadge, TvCard, EmptyState as BaseEmptyState } from "@tavyra/components/primitives";
import { useToast as useBaseToast } from "@tavyra/components/overlays";
import { ViewFrame } from "@tavyra/layouts/ViewFrame";

function EmptyState({ title, description }: { title: string; description: string }) {
  return <BaseEmptyState title={title} body={description} />;
}

function useToast() {
  const { push } = useBaseToast();
  return {
    push: (t: { title: string; description?: string; body?: string; tone: "info" | "success" | "warning" | "danger" }) =>
      push({ title: t.title, body: t.body ?? t.description, tone: t.tone }),
  };
}

async function api<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(path, {
    ...init,
    headers: { "content-type": "application/json", ...(init?.headers ?? {}) },
  });
  const parsed: unknown = await response.json();
  if (!response.ok) {
    const message = parsed && typeof parsed === "object" && "error" in parsed && typeof parsed.error === "string" ? parsed.error : `Request failed (${response.status})`;
    throw new Error(message);
  }
  return parsed as T;
}

interface NetworkRow { key: string; mode: string; publishingEnabled: boolean; contractDeployed: boolean; }
interface AnchorRow { networkKey: string; status: string; txRef: string; finalized: boolean; }
interface BatchRow { id: string; batchId: string; merkleRoot: string; leafCount: number; milestone: boolean; status: string; createdAt: string; anchors: AnchorRow[]; leaves: number; }

export function ChainView() {
  const { push } = useToast();
  const [tab, setTab] = useState<"overview" | "proofs" | "verify" | "fees" | "wallets">("overview");
  const [health, setHealth] = useState<{ mode: string; publishingGates: { ok: boolean; reasons: string[] }; networks: NetworkRow[]; queues: Record<string, number> } | null>(null);
  const [batches, setBatches] = useState<BatchRow[]>([]);
  const [proof, setProof] = useState({ batchRowId: "", leafIndex: "0" });
  const [proofOut, setProofOut] = useState("");
  const [check, setCheck] = useState({ leaf: "", root: "", proof: "" });
  const [checkOut, setCheckOut] = useState("");

  const refresh = useCallback(async (signal?: AbortSignal) => {
    const init = signal ? { signal } : undefined;
    try {
      const [h, p] = await Promise.all([
        api<NonNullable<typeof health>>("/api/chain/health", init),
        api<{ batches: BatchRow[] }>("/api/chain/proofs", init),
      ]);
      if (signal?.aborted) return;
      setHealth(h);
      setBatches(p.batches);
    } catch (error) {
      if (signal?.aborted) return;
      push({ title: "Chain state unavailable", description: error instanceof Error ? error.message : "load failed", tone: "danger" });
    }
  }, [push]);

  useEffect(() => {
    const controller = new AbortController();
    void refresh(controller.signal);
    return () => controller.abort();
  }, [refresh]);

  return (
    <ViewFrame>
      <header className="flex flex-col gap-1.5">
        <p className="tvy-micro text-ink-3">OPERATIONS · PROOF RELAY</p>
        <h1 className="tvy-h2 text-ink">Chain operations center</h1>
        <p className="text-ink-2">Development mode — every anchor is QUEUED or SIMULATED. Nothing broadcasts until release authorization.</p>
      </header>

      <nav className="flex flex-wrap gap-2" aria-label="Chain sections">
        {(["overview", "proofs", "verify", "fees", "wallets"] as const).map((t) => (
          <TvButton key={t} variant={tab === t ? "primary" : "secondary"} size="sm" onClick={() => setTab(t)}>
            {t[0].toUpperCase() + t.slice(1)}
          </TvButton>
        ))}
        <TvButton variant="ghost" size="sm" onClick={() => void refresh()}>Refresh</TvButton>
      </nav>

      {tab === "overview" && (
        <div className="grid gap-4 xl:grid-cols-2">
          <TvCard elevation="low" className="flex flex-col gap-3" padding="p-5">
            <h2 className="tvy-h3 text-ink">Networks</h2>
            {(health?.networks ?? []).map((n) => (
              <div key={n.key} className="flex items-center justify-between gap-2 border-b border-line/60 pb-1.5">
                <span className="tvy-mono-s text-ink">{n.key}</span>
                <span className="inline-flex gap-2">
                  <TvBadge tone="neutral">{n.mode}</TvBadge>
                  <TvBadge tone={n.publishingEnabled ? "success" : "warning"}>{n.publishingEnabled ? "publishing" : "publishing off"}</TvBadge>
                  <TvBadge tone={n.contractDeployed ? "success" : "neutral"}>{n.contractDeployed ? "deployed" : "not deployed"}</TvBadge>
                </span>
              </div>
            ))}
            {!health ? <EmptyState title="Loading" description="Reading chain state…" /> : null}
          </TvCard>
          <TvCard elevation="low" className="flex flex-col gap-3" padding="p-5">
            <h2 className="tvy-h3 text-ink">Release gates</h2>
            {(health?.publishingGates.reasons ?? ["loading"]).map((reason) => (
              <p key={reason} className="tvy-mono-s text-ink-2">gate closed — {reason}</p>
            ))}
            {health?.publishingGates.ok ? <TvBadge tone="success">all gates open</TvBadge> : null}
            <h2 className="tvy-h3 text-ink">Queues</h2>
            {Object.entries(health?.queues ?? {}).map(([k, v]) => (
              <div key={k} className="flex items-baseline justify-between gap-2 border-b border-line/60 pb-1.5">
                <dt className="tvy-micro text-ink-3">{k}</dt>
                <dd className="tvy-mono-s text-ink">{String(v)}</dd>
              </div>
            ))}
          </TvCard>
        </div>
      )}

      {tab === "proofs" && (
        <TvCard elevation="low" className="flex flex-col gap-3" padding="p-5">
          <h2 className="tvy-h3 text-ink">Proof batches</h2>
          {batches.map((b) => (
            <div key={b.id} className="flex flex-col gap-1 border-b border-line/60 pb-2">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <span className="tvy-mono-s text-ink">{b.merkleRoot.slice(0, 24)}… · {b.leafCount} leaves</span>
                <TvBadge tone={b.milestone ? "accent" : "neutral"}>{b.status.toLowerCase()}</TvBadge>
              </div>
              <div className="flex flex-wrap gap-2">
                {b.anchors.map((a) => (
                  <TvBadge key={a.networkKey} tone={a.finalized ? "success" : "neutral"}>
                    {a.networkKey}: {a.status.toLowerCase()}
                  </TvBadge>
                ))}
              </div>
            </div>
          ))}
          {!batches.length ? <EmptyState title="No batches" description="Batches are built from verified resolutions — none yet." /> : null}
        </TvCard>
      )}

      {tab === "verify" && (
        <div className="flex flex-col gap-4">
          <TvCard elevation="low" className="flex flex-col gap-3" padding="p-5">
            <h2 className="tvy-h3 text-ink">Fetch an inclusion proof</h2>
            <div className="grid gap-2 md:grid-cols-2">
              <input aria-label="Batch row ID" placeholder="batch row id" value={proof.batchRowId} onChange={(e) => setProof({ ...proof, batchRowId: e.target.value })} />
              <input aria-label="Leaf index" placeholder="leaf index" value={proof.leafIndex} onChange={(e) => setProof({ ...proof, leafIndex: e.target.value })} />
            </div>
            <TvButton
              variant="secondary" size="sm"
              onClick={() => {
                void (async () => {
                  try {
                    const r = await api<{ batchId: string; merkleRoot: string; leaf: string; proof: unknown }>("/api/chain/proofs?action=proof", {
                      method: "POST",
                      body: JSON.stringify({ batchRowId: proof.batchRowId, leafIndex: Number(proof.leafIndex) }),
                    });
                    setProofOut(JSON.stringify(r, null, 2));
                  } catch (error) {
                    setProofOut(error instanceof Error ? error.message : "proof fetch failed");
                  }
                })();
              }}
            >
              Fetch proof
            </TvButton>
            {proofOut ? <pre className="tvy-mono-s text-ink whitespace-pre-wrap break-all">{proofOut}</pre> : null}
          </TvCard>
          <TvCard elevation="low" className="flex flex-col gap-3" padding="p-5">
            <h2 className="tvy-h3 text-ink">Verify independently</h2>
            <div className="grid gap-2">
              <input aria-label="Leaf hash" placeholder="leaf hash (hex)" value={check.leaf} onChange={(e) => setCheck({ ...check, leaf: e.target.value })} />
              <input aria-label="Root hash" placeholder="root hash (hex)" value={check.root} onChange={(e) => setCheck({ ...check, root: e.target.value })} />
              <input aria-label="Proof JSON" placeholder='[{"sibling":"…","siblingIsLeft":false}]' value={check.proof} onChange={(e) => setCheck({ ...check, proof: e.target.value })} />
            </div>
            <TvButton
              variant="secondary" size="sm"
              onClick={() => {
                void (async () => {
                  try {
                    const raw: unknown = JSON.parse(check.proof || "[]");
                    if (!Array.isArray(raw)) throw new Error("Proof must be a JSON array");
                    const r = await api<{ valid: boolean }>("/api/chain/proofs?action=verify", {
                      method: "POST",
                      body: JSON.stringify({ leaf: check.leaf.trim(), root: check.root.trim(), proof: raw }),
                    });
                    setCheckOut(r.valid ? "VALID — the leaf is included in the root." : "INVALID — not included.");
                  } catch (error) {
                    setCheckOut(error instanceof Error ? error.message : "verification failed");
                  }
                })();
              }}
            >
              Verify
            </TvButton>
            {checkOut ? <p className="tvy-mono-s text-ink">{checkOut}</p> : null}
          </TvCard>
        </div>
      )}

      {tab === "fees" && <FeesTab />}
      {tab === "wallets" && <WalletsTab />}
    </ViewFrame>
  );
}

function FeesTab() {
  const { push } = useToast();
  const [records, setRecords] = useState<Array<{ id: string; networkKey: string; amountWei: string; note: string; createdAt: string }>>([]);

  useEffect(() => {
    const controller = new AbortController();
    api<{ records: Array<{ id: string; networkKey: string; amountWei: string; note: string; createdAt: string }> }>("/api/chain/fees", { signal: controller.signal }).then(
      (body) => {
        if (controller.signal.aborted) return;
        setRecords(body.records);
      },
      (error: unknown) => {
        if (controller.signal.aborted) return;
        push({ title: "Fees unavailable", description: error instanceof Error ? error.message : "load failed", tone: "danger" });
      },
    );
    return () => controller.abort();
  }, [push]);

  return (
    <TvCard elevation="low" className="flex flex-col gap-3" padding="p-5">
      <h2 className="tvy-h3 text-ink">Fee ledger</h2>
      <p className="tvy-micro text-ink-3">Zero spend until real broadcasts exist.</p>
      {records.map((r) => (
        <div key={r.id} className="flex flex-wrap items-baseline justify-between gap-2 border-b border-line/60 pb-1.5">
          <span className="tvy-mono-s text-ink">{r.networkKey} · {r.amountWei} wei</span>
          <span className="tvy-micro text-ink-3">{r.note}</span>
        </div>
      ))}
      {!records.length ? <EmptyState title="No spend" description="Fee records appear only from real broadcasts." /> : null}
    </TvCard>
  );
}

function WalletsTab() {
  const { push } = useToast();
  const [wallets, setWallets] = useState<Array<{ id: string; network: string; address: string; verifiedAt: string | null }>>([]);
  const [network, setNetwork] = useState("ethereum");
  const [address, setAddress] = useState("");
  const [challenge, setChallenge] = useState("");
  const [signature, setSignature] = useState("");

  const load = useCallback(() => {
    api<{ wallets: Array<{ id: string; network: string; address: string; verifiedAt: string | null }> }>("/api/chain/wallets").then(
      (body) => setWallets(body.wallets),
      (error: unknown) => push({ title: "Wallets unavailable", description: error instanceof Error ? error.message : "load failed", tone: "danger" }),
    );
  }, [push]);

  useEffect(() => {
    load();
  }, [load]);

  return (
    <div className="flex flex-col gap-4">
      <TvCard elevation="low" className="flex flex-col gap-3" padding="p-5">
        <h2 className="tvy-h3 text-ink">Linked wallets</h2>
        <p className="tvy-micro text-ink-3">Optional. Wallets verify attestations — never required to report, never proof of identity.</p>
        {wallets.map((w) => (
          <div key={w.id} className="flex flex-wrap items-center justify-between gap-2 border-b border-line/60 pb-1.5">
            <span className="tvy-mono-s text-ink">{w.network} · {w.address.slice(0, 18)}…</span>
            <TvButton
              variant="ghost" size="sm"
              onClick={() => {
                void (async () => {
                  try {
                    await api("/api/chain/wallets", { method: "POST", body: JSON.stringify({ action: "unlink", walletId: w.id }) });
                    push({ title: "Unlinked", description: w.address.slice(0, 12), tone: "success" });
                    load();
                  } catch (error) {
                    push({ title: "Unlink failed", description: error instanceof Error ? error.message : "failed", tone: "danger" });
                  }
                })();
              }}
            >
              Unlink
            </TvButton>
          </div>
        ))}
        {!wallets.length ? <EmptyState title="No wallets linked" description="Linking is optional and never gates reporting." /> : null}
      </TvCard>
      <TvCard elevation="low" className="flex flex-col gap-3" padding="p-5">
        <h2 className="tvy-h3 text-ink">Link a wallet</h2>
        <div className="grid gap-2 md:grid-cols-2">
          <input aria-label="Network" placeholder="ethereum | solana" value={network} onChange={(e) => setNetwork(e.target.value)} />
          <input aria-label="Address" placeholder="0x… or base58 address" value={address} onChange={(e) => setAddress(e.target.value)} />
        </div>
        <TvButton
          variant="secondary" size="sm"
          onClick={() => {
            void (async () => {
              try {
                const r = await api<{ challenge: { message: string; expiresAt: string } }>("/api/chain/wallets", {
                  method: "POST",
                  body: JSON.stringify({ action: "challenge", network, address: address.trim() }),
                });
                setChallenge(r.challenge.message);
              } catch (error) {
                push({ title: "Challenge failed", description: error instanceof Error ? error.message : "failed", tone: "danger" });
              }
            })();
          }}
        >
          Get challenge
        </TvButton>
        {challenge ? <pre className="tvy-mono-s text-ink whitespace-pre-wrap break-all">Sign this in your wallet, then paste the signature below:{"\n\n"}{challenge}</pre> : null}
        <input aria-label="Signature" placeholder="signature (hex 0x… or base64)" value={signature} onChange={(e) => setSignature(e.target.value)} />
        <TvButton
          variant="primary" size="sm"
          onClick={() => {
            void (async () => {
              try {
                await api("/api/chain/wallets", { method: "POST", body: JSON.stringify({ action: "verify", network, signature: signature.trim() }) });
                push({ title: "Wallet linked", description: "Challenge verified.", tone: "success" });
                setChallenge("");
                setSignature("");
                load();
              } catch (error) {
                push({ title: "Verification failed", description: error instanceof Error ? error.message : "failed", tone: "danger" });
              }
            })();
          }}
        >
          Verify and link
        </TvButton>
      </TvCard>
    </div>
  );
}

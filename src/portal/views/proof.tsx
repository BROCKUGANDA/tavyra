"use client";
/**
 * TAVYRA — Proof ledger & integrations.
 *
 * The institutional truth surface: chain anchors, the Merkle commitment for
 * the loaded batch, connector health and the webhook inspector. Everything
 * here is verifiable state — batch references, transaction hashes, finality —
 * presented exactly as the platform recorded it.
 */
import { useState } from "react";
import {
  ChainIdentity, ConnectorCard, FinalityIndicator, MerkleProofViewer, ProofAnchorCard,
  TransactionTimeline, WebhookInspector,
} from "@tavyra/components/domain";
import { TvBadge, TvCard, TvSegmented } from "@tavyra/components/primitives";
import { TavyraIcon } from "@tavyra/icons";
import { useHaptics } from "@tavyra/haptics";
import { DEMO_CONNECTORS, DEMO_MERKLE, DEMO_PROOF_BATCHES, DEMO_WEBHOOK, DEMO_DATA_LABEL } from "@/lib/demo-data";
import { ViewFrame } from "@tavyra/layouts/ViewFrame";

type ProofTab = "anchors" | "merkle" | "connectors" | "webhook";

const TABS: Array<{ value: ProofTab; label: string }> = [
  { value: "anchors", label: "Chain anchors" },
  { value: "merkle", label: "Merkle commitment" },
  { value: "connectors", label: "Connector health" },
  { value: "webhook", label: "Webhook inspector" },
];

const TRANSACTIONS = [
  { hash: "0x7c41…9b2e", kind: "Proof batch anchor · PRB-2026-1125-A", at: "09:41", state: "confirmed" },
  { hash: "0x22aa…71c9", kind: "Proof batch anchor · PRB-2026-1124-C", at: "yesterday", state: "finalized" },
  { hash: "0x9f2c…a41", kind: "Custody record · SERA intake", at: "12:02", state: "sealed" },
  { hash: "0x3d8e…f07", kind: "Custody record · ATLAS proposal", at: "12:15", state: "sealed" },
];

export function ProofView() {
  const { haptic } = useHaptics();
  const [tab, setTab] = useState<ProofTab>("anchors");

  return (
    <ViewFrame>
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-[var(--tvy-radius-md)] border border-warn-line bg-warn-bg px-4 py-2.5">
        <div className="flex items-center gap-2.5">
          <TvBadge tone="warning" dot>{DEMO_DATA_LABEL}</TvBadge>
          <p className="text-[12.5px] text-ink">Batch references, hashes and finality states are synthetic demonstration values — the ledger contract is the product.</p>
        </div>
        <TvBadge tone="neutral" icon="chain-merkle">Proof Relay v2</TvBadge>
      </div>

      {/* Ledger summary strip */}
      <section className="grid grid-cols-1 gap-4 md:grid-cols-3">
        <TvCard elevation="low" padding="p-5" className="flex flex-col gap-2">
          <span className="flex h-10 w-10 items-center justify-center rounded-[var(--tvy-radius-lg)] border border-line bg-[var(--tvy-color-surface-workspace)] text-accent-text">
            <TavyraIcon name="chain-block" size={20} />
          </span>
          <p className="tvy-num text-[22px] font-semibold text-ink">3 batches</p>
          <p className="tvy-micro text-ink-3">anchored this week across 2 chains</p>
        </TvCard>
        <TvCard elevation="low" padding="p-5" className="flex flex-col gap-2">
          <span className="flex h-10 w-10 items-center justify-center rounded-[var(--tvy-radius-lg)] border border-line bg-[var(--tvy-color-surface-workspace)] text-accent-text">
            <TavyraIcon name="chain-hash" size={20} />
          </span>
          <p className="tvy-num text-[22px] font-semibold text-ink">4 records</p>
          <p className="tvy-micro text-ink-3">committed to the current Merkle root</p>
        </TvCard>
        <TvCard elevation="low" padding="p-5" className="flex flex-col gap-2">
          <span className="flex h-10 w-10 items-center justify-center rounded-[var(--tvy-radius-lg)] border border-line bg-[var(--tvy-color-surface-workspace)] text-accent-text">
            <TavyraIcon name="sec-shield-check" size={20} />
          </span>
          <p className="tvy-num text-[22px] font-semibold text-ink">0 rewrites</p>
          <p className="tvy-micro text-ink-3">corrections enter as new evidence, never silently</p>
        </TvCard>
      </section>

      <TvSegmented label="Proof ledger sections" options={TABS} value={tab} onChange={(v) => { setTab(v); haptic("selection"); }} />

      {tab === "anchors" && (
        <section className="grid grid-cols-1 gap-4 xl:grid-cols-3">
          <TvCard elevation="low" className="flex flex-col gap-3 xl:col-span-2">
            <h3 className="tvy-h4">Proof batch anchors</h3>
            <p className="tvy-body-s max-w-[72ch] text-ink-2">
              Evidence commitments are anchored to public chains in batches. A batch is only citable once its
              finality state is explicit — the platform never presents a submitted batch as settled.
            </p>
            <div className="flex flex-col gap-2.5">
              {DEMO_PROOF_BATCHES.map((b) => <ProofAnchorCard key={b.batch} {...b} />)}
            </div>
          </TvCard>
          <div className="flex flex-col gap-4">
            <TvCard elevation="low" className="flex flex-col gap-3">
              <h3 className="tvy-h4">Chain identity</h3>
              <ChainIdentity chain="ethereum" address="0x7c41…9b2e · Sepolia testnet (demo)" protocol="Proof Relay v2" />
            </TvCard>
            <TvCard elevation="low" className="flex flex-col gap-3">
              <h3 className="tvy-h4">Finality — active batch</h3>
              <FinalityIndicator state="confirmed" confirmations={15} required={24} />
            </TvCard>
          </div>
        </section>
      )}

      {tab === "merkle" && (
        <section className="grid grid-cols-1 gap-4 xl:grid-cols-3">
          <TvCard elevation="low" className="flex flex-col gap-3 xl:col-span-2">
            <h3 className="tvy-h4">Merkle commitment — PRB-2026-1125-A</h3>
            <p className="tvy-body-s max-w-[72ch] text-ink-2">
              Each record in a batch commits to the same root. Holding any leaf plus its sibling path proves
              inclusion without revealing the rest of the batch — the verification primitive behind public audit.
            </p>
            <MerkleProofViewer root={DEMO_MERKLE.root} leaves={DEMO_MERKLE.leaves} path={DEMO_MERKLE.path} />
          </TvCard>
          <TvCard elevation="low" className="flex flex-col gap-3">
            <h3 className="tvy-h4">Recent transactions</h3>
            <TransactionTimeline txs={TRANSACTIONS} />
          </TvCard>
        </section>
      )}

      {tab === "connectors" && (
        <section className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          <TvCard elevation="low" className="flex flex-col gap-3 lg:col-span-2">
            <h3 className="tvy-h4">Connector health</h3>
            <p className="tvy-body-s max-w-[72ch] text-ink-2">
              Institutional integrations run under explicit state contracts. Degraded and expired states are
              surfaced, never smoothed over — an operator can always see what the relay currently trusts.
            </p>
            <div className="grid grid-cols-1 gap-2.5 lg:grid-cols-2">
              {DEMO_CONNECTORS.map((c) => <ConnectorCard key={c.name} {...c} />)}
            </div>
          </TvCard>
        </section>
      )}

      {tab === "webhook" && (
        <section className="grid grid-cols-1 gap-4 xl:grid-cols-3">
          <TvCard elevation="low" className="flex flex-col gap-3 xl:col-span-2">
            <h3 className="tvy-h4">Webhook inspector</h3>
            <WebhookInspector {...DEMO_WEBHOOK} />
          </TvCard>
          <TvCard elevation="low" className="flex flex-col gap-3">
            <h3 className="tvy-h4">Delivery contract</h3>
            <p className="tvy-body-s leading-[1.6] text-ink-2">
              Every inbound event is signature-verified and tenant-matched before it can touch a case. The
              inspector keeps the raw payload beside the verification verdict, so an auditor reads both the
              claim and the check that admitted it.
            </p>
            <TvBadge tone="success" icon="sec-shield-check">signature verified · tenant matched</TvBadge>
            <TvBadge tone="neutral" icon="evidence-chain">payload retained with the case record</TvBadge>
          </TvCard>
        </section>
      )}
    </ViewFrame>
  );
}

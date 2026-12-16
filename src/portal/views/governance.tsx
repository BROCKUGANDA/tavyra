"use client";
/**
 * TAVYRA — Jurisdictional governance & policy registry.
 *
 * The layer that keeps the relay lawful: district scopes, authority mandates
 * and the policy set that constrains what agents may see and do. Authority is
 * enforced at the platform layer — a policy without enforcement is decoration.
 */
import { DataGrid, type GridColumn } from "@tavyra/components/data";
import { TvBadge, TvCard, TvButton } from "@tavyra/components/primitives";
import { TavyraIcon } from "@tavyra/icons";
import { RelayGlyph } from "@tavyra/glyphs";
import { useToast } from "@tavyra/components/overlays";
import { useHaptics } from "@tavyra/haptics";
import { DEMO_JURISDICTIONS, DEMO_POLICIES, DEMO_DATA_LABEL, type DemoJurisdiction } from "@/lib/demo-data";
import { ViewFrame } from "@tavyra/layouts/ViewFrame";

const KIND_META: Record<DemoJurisdiction["kind"], { icon: string; label: string }> = {
  municipality: { icon: "juris-district", label: "Municipality" },
  district: { icon: "juris-boundary", label: "District" },
  corridor: { icon: "juris-directory", label: "Corridor" },
};

export function GovernanceView() {
  const { push } = useToast();
  const { haptic } = useHaptics();

  const policyCols: GridColumn<(typeof DEMO_POLICIES)[number]>[] = [
    { key: "id", header: "Policy ID", render: (r) => <span className="tvy-mono-s text-ink">{r.id}</span>, sortValue: (r) => r.id },
    { key: "name", header: "Policy", render: (r) => <span className="text-ink-2">{r.name}</span> },
    { key: "scope", header: "Scope", render: (r) => <span className="tvy-mono-s text-ink-3">{r.scope}</span> },
    {
      key: "risk", header: "Risk class",
      render: (r) => <TvBadge tone={r.risk === "consequential" ? "danger" : r.risk === "reversible" ? "warning" : "neutral"} dot={r.risk === "consequential"}>{r.risk}</TvBadge>,
      sortValue: (r) => r.risk,
    },
    { key: "requiresApproval", header: "Human gate", render: (r) => r.requiresApproval ? <TvBadge tone="pending" dot>required</TvBadge> : <TvBadge tone="neutral">not required</TvBadge> },
    { key: "version", header: "Version", render: (r) => <span className="tvy-mono-s text-ink-2">{r.version}</span> },
    { key: "lastReview", header: "Last review", render: (r) => <span className="tvy-body-s text-ink-3">{r.lastReview}</span>, sortValue: (r) => r.lastReview },
  ];

  return (
    <ViewFrame>
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-[var(--tvy-radius-md)] border border-warn-line bg-warn-bg px-4 py-2.5">
        <div className="flex items-center gap-2.5">
          <TvBadge tone="warning" dot>{DEMO_DATA_LABEL}</TvBadge>
          <p className="text-[12.5px] text-ink">Districts, authorities and policies are demonstration records of the governance model.</p>
        </div>
        <TvBadge tone="neutral" icon="juris-scale">platform-enforced</TvBadge>
      </div>

      {/* Jurisdiction cards */}
      <section className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
        {DEMO_JURISDICTIONS.map((j) => {
          const kind = KIND_META[j.kind];
          return (
            <TvCard key={j.id} as="article" elevation="low" padding="p-5" className="flex flex-col gap-3">
              <div className="flex items-center justify-between gap-2">
                <span className="flex h-10 w-10 items-center justify-center rounded-[var(--tvy-radius-lg)] border border-line bg-[var(--tvy-color-surface-workspace)] text-accent-text">
                  <TavyraIcon name={kind.icon} size={20} />
                </span>
                <TvBadge tone={j.status === "active" ? "success" : j.status === "provisioning" ? "info" : "warning"} dot>{j.status}</TvBadge>
              </div>
              <div className="flex flex-col gap-1">
                <p className="tvy-micro text-ink-3">{kind.label.toUpperCase()}</p>
                <h3 className="tvy-h4 text-ink">{j.name}</h3>
                <p className="tvy-body-s text-ink-2">Authority: {j.authority}</p>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {j.mandates.map((m) => <TvBadge key={m} tone="neutral">{m}</TvBadge>)}
              </div>
              <div className="mt-auto flex items-center justify-between border-t border-line-subtle pt-3">
                <span className="tvy-micro text-ink-3">{j.casesOpen} open cases · {j.policyCount} policies</span>
                <TvButton
                  variant="ghost"
                  size="sm"
                  iconEnd="nav-route"
                  onClick={() => { haptic("selection"); push({ title: `${j.name}`, body: "District drill-down opens in the operations workspace for institutional roles (demo).", tone: "info" }); }}
                >
                  Detail
                </TvButton>
              </div>
            </TvCard>
          );
        })}
      </section>

      {/* Policy registry */}
      <section className="flex flex-col gap-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="tvy-h3">Policy registry</h3>
            <p className="tvy-body-s mt-1 max-w-[80ch] text-ink-2">
              Every consequential tool call resolves against this registry at execution time. If a policy
              requires the human gate, the relay stops and waits — the approval panel is the policy made
              tangible.
            </p>
          </div>
          <TvBadge tone="neutral" icon="gov-policy">{DEMO_POLICIES.length} active policies</TvBadge>
        </div>
        <DataGrid
          ariaLabel="Policy registry"
          caption="Synthetic policy registry (read-only)"
          columns={policyCols}
          rows={DEMO_POLICIES}
          density="compact"
          empty={{ title: "No policies match" }}
        />
      </section>

      {/* Enforcement contract */}
      <TvCard elevation="low" padding="p-5" className="tvy-mat-atmos flex flex-col gap-3">
        <div className="flex items-center gap-2.5">
          <span className="flex h-8 w-8 items-center justify-center rounded-full border border-line text-accent-text">
            <RelayGlyph glyph="juris" size={16} />
          </span>
          <h3 className="tvy-h4">Enforced, not advisory</h3>
        </div>
        <p className="tvy-body-s max-w-[90ch] leading-[1.6] text-ink-2">
          Jurisdiction is not metadata on a case — it is a constraint the platform applies. Agents resolve the
          responsible authority before proposals are drafted; proposals outside their granted district scope
          fail closed. Approvals, disclosures and connector writes all walk the same registry, so &ldquo;who may
          do what, where&rdquo; has exactly one answer the whole platform reads.
        </p>
        <div className="flex flex-wrap gap-2">
          <TvBadge tone="success" icon="gov-approval">fail-closed scoping</TvBadge>
          <TvBadge tone="info" icon="gov-audit">registry versioned and reviewed</TvBadge>
          <TvBadge tone="neutral" icon="sec-lock">policies read at execution time</TvBadge>
        </div>
      </TvCard>
    </ViewFrame>
  );
}

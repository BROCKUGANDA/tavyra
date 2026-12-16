"use client";
/**
 * TAVYRA — Access control (commandant administration).
 *
 * The identity directory and the permission matrix in one governance surface.
 * Roles are the platform's contract: what each role can open is declared once
 * and enforced everywhere. Registered member accounts appear alongside the
 * demonstration directory exactly as production would merge IdP principals.
 */
import { useMemo, useState } from "react";
import { DataGrid, type GridColumn } from "@tavyra/components/data";
import { TvBadge, TvButton, TvCard } from "@tavyra/components/primitives";
import { TavyraIcon } from "@tavyra/icons";
import { RelayGlyph } from "@tavyra/glyphs";
import { useToast } from "@tavyra/components/overlays";
import { useHaptics } from "@tavyra/haptics";
import {
  listAccounts, ROLE_META, ROLE_ORDER, ROLE_PERMISSIONS, PERMISSION_LABELS, TIER_LABELS,
  type TavyraPermission, type TavyraRole,
} from "@/lib/rbac";
import { ViewFrame } from "@tavyra/layouts/ViewFrame";

interface DirectoryRow {
  id: string;
  name: string;
  role: TavyraRole;
  org: string;
  email: string;
  glyph: string;
  registered: boolean;
  focus: string;
}

export function AccessControlView() {
  const { push } = useToast();
  const { haptic } = useHaptics();
  const [refresh, setRefresh] = useState(0);

  const rows = useMemo<DirectoryRow[]>(() => {
    void refresh; // re-read the local account store when the view refreshes
    return listAccounts().map((a) => ({
      id: a.id, name: a.name, role: a.role, org: a.org, email: a.email,
      glyph: a.glyph, registered: a.registered === true, focus: a.focus,
    }));
  }, [refresh]);

  const perms = Object.keys(PERMISSION_LABELS) as TavyraPermission[];

  const cols: GridColumn<DirectoryRow>[] = [
    {
      key: "name", header: "Identity",
      render: (r) => (
        <span className="flex items-center gap-2.5">
          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-line text-accent-text">
            <RelayGlyph glyph={r.glyph} size={15} />
          </span>
          <span className="min-w-0">
            <span className="block truncate text-[13px] font-medium text-ink">{r.name}</span>
            <span className="tvy-micro block truncate text-ink-3">{r.email}</span>
          </span>
        </span>
      ),
      sortValue: (r) => r.name,
    },
    { key: "role", header: "Role", render: (r) => <TvBadge tone={r.role === "admin" ? "accent" : r.role === "demo" ? "neutral" : "info"} icon="sec-shield">{ROLE_META[r.role].name.toLowerCase()}</TvBadge>, sortValue: (r) => r.role },
    { key: "tier", header: "Tier", render: (r) => <span className="tvy-body-s text-ink-2">{TIER_LABELS[ROLE_META[r.role].tier]}</span> },
    { key: "org", header: "Organization", render: (r) => <span className="text-ink-2">{r.org}</span> },
    { key: "origin", header: "Origin", render: (r) => r.registered ? <TvBadge tone="success" icon="sec-shield-check">self-serve</TvBadge> : <TvBadge tone="neutral">demo directory</TvBadge> },
    { key: "focus", header: "Focus", render: (r) => <span className="tvy-micro text-ink-3">{r.focus}</span> },
  ];

  return (
    <ViewFrame>
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="tvy-micro text-ink-3">ADMINISTRATION · IDENTITY AUTHORITY</p>
          <h1 className="tvy-h2 text-ink">Access control</h1>
          <p className="tvy-body-s mt-1 max-w-[76ch] text-ink-2">
            The single source of truth for who can open what. Roles grant permission sets; routes re-verify
            permission at render; sessions expire on schedule. This surface is reserved for the commandant.
          </p>
        </div>
        <TvBadge tone="accent" icon="sec-lock">commandant only</TvBadge>
      </header>

      {/* Role × permission matrix */}
      <TvCard elevation="low" className="flex flex-col gap-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h3 className="tvy-h4">Permission matrix</h3>
          <TvBadge tone="neutral" icon="gov-hierarchy">{ROLE_ORDER.length} roles × {perms.length} grants</TvBadge>
        </div>
        <div className="tvy-scrollbox overflow-x-auto">
          <table className="w-full border-collapse text-left">
            <caption className="sr-only">Granted permissions per role</caption>
            <thead>
              <tr>
                <th scope="col" className="tvy-micro sticky left-0 z-[1] bg-panel px-3 py-2 text-ink-3">PERMISSION</th>
                {ROLE_ORDER.map((role) => (
                  <th key={role} scope="col" className="tvy-micro px-3 py-2 text-center text-ink-3">
                    {ROLE_META[role].name.toUpperCase()}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {perms.map((p) => (
                <tr key={p} className="border-t border-line-subtle">
                  <th scope="row" className="sticky left-0 z-[1] bg-panel px-3 py-2.5 text-[12.5px] font-medium text-ink">
                    {PERMISSION_LABELS[p]}
                  </th>
                  {ROLE_ORDER.map((role) => {
                    const granted = ROLE_PERMISSIONS[role].includes(p);
                    return (
                      <td key={role} className="px-3 py-2.5 text-center">
                        {granted ? (
                          <TavyraIcon name="sys-dot-ok" size={15} label="granted" className="mx-auto text-success" />
                        ) : (
                          <TavyraIcon name="sec-lock" size={13} label="not granted" className="mx-auto text-ink-3" />
                        )}
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="tvy-body-s text-ink-2">
          Grants are additive within a tier and enforced at the route guard — hiding a nav item is never the
          security boundary, only the affordance.
        </p>
      </TvCard>

      {/* Identity directory */}
      <section className="flex flex-col gap-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h3 className="tvy-h4">Identity directory</h3>
          <div className="flex items-center gap-2.5">
            <TvBadge tone="neutral" icon="sec-shield">{rows.length} identities</TvBadge>
            <TvButton
              variant="secondary"
              size="sm"
              icon="int-sync"
              onClick={() => { haptic("selection"); setRefresh((n) => n + 1); push({ title: "Directory refreshed", body: "Re-read the local account store — registered members included (demo).", tone: "info" }); }}
            >
              Refresh
            </TvButton>
          </div>
        </div>
        <DataGrid
          ariaLabel="Identity directory"
          caption="Demo directory plus self-serve registrations (read-only in this build)"
          columns={cols}
          rows={rows}
          density="compact"
          empty={{ title: "No identities" }}
        />
        <p className="tvy-body-s text-ink-3">
          Production deployments replace this directory with the institutional IdP (OIDC/SAML) sync; the
          permission model and this surface stay unchanged.
        </p>
      </section>
    </ViewFrame>
  );
}

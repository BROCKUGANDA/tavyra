/**
 * TAVYRA — live Living Relay dataset builder.
 *
 * Pure mapping from real persisted cases (that carry structured geocode
 * coordinates) to the Living Relay node/link contract. No fabricated
 * coordinates and no simulated activity: a case without geocode never enters
 * the dataset, and links only connect existing cases that share a category.
 */
import type { RelayDataset, RelayLink, RelayNode } from "@tavyra/3d/contracts";

export interface GeoCaseRow {
  id: string;
  ref: string;
  title: string;
  category: string;
  stage: string;
  priority: string;
  riskScore: number;
  latitude: number;
  longitude: number;
}

const MAX_LINKS = 40;

function nodeKind(stage: string): RelayNode["kind"] {
  if (stage === "resolved") return "resolved";
  if (stage === "executed" || stage === "approved") return "verified";
  return "incident";
}

export function buildLiveRelayDataset(cases: readonly GeoCaseRow[]): RelayDataset {
  const nodes: RelayNode[] = cases.map((row) => ({
    id: `case-${row.id}`,
    label: row.title.slice(0, 80),
    kind: nodeKind(row.stage),
    lat: row.latitude,
    lon: row.longitude,
    weight: Math.min(1, Math.max(0.1, row.riskScore / 100)),
  }));

  const links: RelayLink[] = [];
  const lastByCategory = new Map<string, string>();
  for (const row of cases) {
    const nodeId = `case-${row.id}`;
    const previous = lastByCategory.get(row.category);
    if (previous && links.length < MAX_LINKS) {
      links.push({ id: `link-${previous}-${nodeId}`, from: previous, to: nodeId, kind: "evidence" });
    }
    lastByCategory.set(row.category, nodeId);
  }

  return {
    source: "live",
    label: "LIVE CASE REGISTRY",
    generatedAt: new Date().toISOString(),
    nodes,
    links,
  };
}

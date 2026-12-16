/**
 * TAVYRA Living Relay — renderer data contract.
 * Pure types + CSS-variable map: no three.js / React imports so server code
 * and the geometry worker can consume the same contract.
 */

export interface RelayNode {
  id: string;
  label: string;
  kind: "incident" | "verified" | "resolved" | "organization" | "agent";
  lat: number;
  lon: number;
  weight?: number;
}

export interface RelayLink {
  id: string;
  from: string;
  to: string;
  kind: "route" | "evidence" | "proof";
}

export const NODE_KIND_COLOR_VAR: Record<RelayNode["kind"], string> = {
  incident: "--tvy-color-signal-incoming",
  verified: "--tvy-color-signal-verified",
  resolved: "--tvy-color-signal-resolved",
  organization: "--tvy-color-signal-action",
  agent: "--tvy-color-signal-ai",
};

/** A dataset handed to the Living Relay. `source` makes honesty explicit. */
export interface RelayDataset {
  source: "live" | "synthetic";
  label: string;
  generatedAt?: string;
  nodes: RelayNode[];
  links: RelayLink[];
}

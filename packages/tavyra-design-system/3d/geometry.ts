import type { RelayLink, RelayNode } from "./contracts";

/**
 * TAVYRA Living Relay — pure geometry builder.
 * Shared by the main thread (small datasets / fallback) and the geometry
 * Worker (large datasets). Deterministic: identical input → identical output.
 */

export type Vec3 = [number, number, number];

export function latLonToVec3(lat: number, lon: number, r: number): Vec3 {
  const phi = ((90 - lat) * Math.PI) / 180;
  const theta = ((lon + 180) * Math.PI) / 180;
  return [
    -r * Math.sin(phi) * Math.cos(theta),
    r * Math.cos(phi),
    r * Math.sin(phi) * Math.sin(theta),
  ];
}

export interface RelayGeometryArc {
  id: string;
  from: string;
  to: string;
  kind: RelayLink["kind"];
  start: Vec3;
  end: Vec3;
  mid: Vec3;
}

export interface RelayGeometry {
  positions: Record<string, Vec3>;
  arcs: RelayGeometryArc[];
}

/** Build world positions (sphere radius × 1.02) and bezier arc control points. */
export function buildRelayGeometry(
  nodes: readonly RelayNode[],
  links: readonly RelayLink[],
  radius: number,
): RelayGeometry {
  const positions: Record<string, Vec3> = {};
  const basePositions: Record<string, Vec3> = {};
  for (const n of nodes) {
    basePositions[n.id] = latLonToVec3(n.lat, n.lon, radius * 1.01);
    positions[n.id] = latLonToVec3(n.lat, n.lon, radius * 1.02);
  }

  const arcs: RelayGeometryArc[] = [];
  for (const l of links) {
    const a = basePositions[l.from];
    const b = basePositions[l.to];
    if (!a || !b) continue;
    const sx = a[0] + b[0], sy = a[1] + b[1], sz = a[2] + b[2];
    const halfLen = Math.hypot(sx, sy, sz) / 2;
    const dx = a[0] - b[0], dy = a[1] - b[1], dz = a[2] - b[2];
    const distance = Math.hypot(dx, dy, dz);
    const scale = halfLen > 0 ? (radius * (1.18 + distance * 0.06)) / halfLen : radius * 1.18;
    arcs.push({
      id: l.id,
      from: l.from,
      to: l.to,
      kind: l.kind,
      start: a,
      end: b,
      mid: [sx * 0.5 * scale, sy * 0.5 * scale, sz * 0.5 * scale],
    });
  }

  return { positions, arcs };
}

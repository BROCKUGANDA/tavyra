import type { RelayLink, RelayNode } from "./contracts";
import { buildRelayGeometry, type RelayGeometry } from "./geometry";

export interface RelayGeometryRequest {
  requestId: number;
  nodes: RelayNode[];
  links: RelayLink[];
  radius: number;
}

export interface RelayGeometryResponse {
  requestId: number;
  geometry: RelayGeometry;
}

declare const self: {
  onmessage: ((event: MessageEvent<RelayGeometryRequest>) => void) | null;
  postMessage: (message: RelayGeometryResponse) => void;
};

self.onmessage = (event: MessageEvent<RelayGeometryRequest>) => {
  const { requestId, nodes, links, radius } = event.data;
  self.postMessage({ requestId, geometry: buildRelayGeometry(nodes, links, radius) });
};

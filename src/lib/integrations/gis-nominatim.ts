import { z } from "zod";
import { BaseConnector, ConnectorError, type CommandInput, type CommandResult, type ConnectorManifest, type HealthResult } from "./sdk";
import { provenanceFor, type CanonicalGeocode, type CanonicalRecord } from "./canonical";
import { safeFetch, readCappedText } from "./http-client";

/**
 * TAVYRA Integration Fabric — real GIS adapter (OpenStreetMap Nominatim).
 *
 * Read-only geocoding for Phase 7: resolves free-text locations to
 * coordinates plus a jurisdiction hint. No key required; host-allowlisted,
 * usage-policy compliant (single request, identifying user-agent).
 */

const NOMINATIM_HOST = "nominatim.openstreetmap.org";
const NOMINATIM_INTERVAL_MS = 1_100;
let nominatimQueue: Promise<void> = Promise.resolve();
let nextNominatimAt = 0;

function throttleNominatim(): Promise<void> {
  const scheduled = nominatimQueue.then(async () => {
    const wait = Math.max(0, nextNominatimAt - Date.now());
    if (wait > 0) await new Promise((resolve) => setTimeout(resolve, wait));
    nextNominatimAt = Date.now() + NOMINATIM_INTERVAL_MS;
  });
  nominatimQueue = scheduled.then(() => undefined, () => undefined);
  return scheduled;
}

const nominatimItemSchema = z.object({
  lat: z.string(),
  lon: z.string(),
  display_name: z.string(),
  address: z.record(z.string(), z.unknown()).optional().default({}),
});

export class NominatimGisConnector extends BaseConnector {
  readonly manifest: ConnectorManifest = {
    connectorId: "gis.nominatim",
    name: "Nominatim Geocoding",
    vendor: "OpenStreetMap",
    version: "1.0.0",
    category: "gis",
    synthetic: false,
    protocols: ["https"],
    authTypes: ["none"],
    capabilities: ["gis.geocode", "gis.boundary"],
    requiredScopes: [],
    inboundEventTypes: [],
    outboundCommandTypes: [],
    dataClassification: "public",
    rateLimitPerMinute: 30,
    documentation: "Read-only OpenStreetMap geocoding. Respects 1 req/s usage policy.",
  };

  async testConnection(): Promise<HealthResult> {
    const started = Date.now();
    await throttleNominatim();
    const response = await safeFetch(
      `https://${NOMINATIM_HOST}/search?q=Kampala&format=json&limit=1`,
      {
        headers: { "user-agent": "Tavyra-Integration-Fabric/1.0 (civic infrastructure prototype)" },
        timeoutMs: 12_000,
        allowHosts: [NOMINATIM_HOST],
        allowedContentTypes: ["application/json"],
      },
    );
    await readCappedText(response, 64_000);
    return { ok: true, latencyMs: Date.now() - started, detail: `HTTP ${response.status} from Nominatim search` };
  }

  async executeCommand(_input: CommandInput): Promise<CommandResult> {
    throw new ConnectorError("forbidden", "Nominatim adapter is read-only — no commands supported", false);
  }

  override async fetchResource(resource: string, params: Record<string, unknown>): Promise<CanonicalRecord[]> {
    if (resource !== "geocode") {
      throw new ConnectorError("unknown", `Unsupported GIS resource: ${resource}`, false);
    }
    const query = z.object({ q: z.string().min(1).max(300) }).parse(params);
    const tenantId = typeof params.tenantId === "string" ? params.tenantId : "tavyra-default";
    await throttleNominatim();
    const url = `https://${NOMINATIM_HOST}/search?${new URLSearchParams({ q: query.q, format: "json", limit: "3", addressdetails: "1" })}`;
    const response = await safeFetch(url, {
      headers: { "user-agent": "Tavyra-Integration-Fabric/1.0 (civic infrastructure prototype)" },
      timeoutMs: 12_000,
      allowHosts: [NOMINATIM_HOST],
      allowedContentTypes: ["application/json"],
    });
    const items = z.array(nominatimItemSchema).parse(JSON.parse(await readCappedText(response)));
    return items.map((item): CanonicalGeocode => {
      const address = item.address;
      const jurisdiction = [address.city, address.state, address.country].filter((v) => typeof v === "string").join(", ");
      return {
        kind: "Geocode",
        query: query.q,
        latitude: Number(item.lat),
        longitude: Number(item.lon),
        displayName: item.display_name.slice(0, 500),
        jurisdictionHint: jurisdiction.slice(0, 200),
        provenance: provenanceFor({ provider: this.manifest.connectorId, resourceType: "Geocode", tenantId }),
      };
    });
  }
}

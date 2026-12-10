import { z } from "zod";
import { BaseConnector, ConnectorError, type CommandInput, type CommandResult, type ConnectorManifest, type HealthResult } from "./sdk";
import { provenanceFor, type CanonicalRecord, type CanonicalWorkOrder } from "./canonical";

/**
 * TAVYRA Integration Fabric — SYNTHETIC municipal ITSM demo connector.
 *
 * A clearly-labelled simulation of a municipal case/work-order system for
 * the championship demonstration. Every name, receipt and status carries
 * the synthetic label. This is never a real connected organization: the
 * adapter refuses to run against any real base URL.
 */

interface SyntheticWorkOrder {
  id: string;
  title: string;
  status: "OPEN" | "ASSIGNED" | "IN_PROGRESS" | "WORK_COMPLETED";
  assignee: string;
  createdAt: string;
}

const store = new Map<string, SyntheticWorkOrder[]>();

function tenantStore(tenantId: string): SyntheticWorkOrder[] {
  const list = store.get(tenantId) ?? [];
  store.set(tenantId, list);
  return list;
}

/** Test/ops helper — reset synthetic state for a tenant. */
export function resetSyntheticStore(tenantId: string): void {
  store.delete(tenantId);
}

const STATUS_MAP: Record<string, CanonicalWorkOrder["tavyraStatus"]> = {
  OPEN: "SUBMITTED",
  ASSIGNED: "ACCEPTED",
  IN_PROGRESS: "EXECUTED",
  WORK_COMPLETED: "CONFIRMED",
};

export class SyntheticItsmConnector extends BaseConnector {
  readonly manifest: ConnectorManifest = {
    connectorId: "itsm.synthetic-municipal",
    name: "Synthetic Municipal Works (demo)",
    vendor: "TAVYRA demo fixture",
    version: "1.0.0",
    category: "case-management",
    synthetic: true,
    protocols: ["in-memory"],
    authTypes: ["demo-code"],
    capabilities: ["itsm.search", "itsm.create", "itsm.assign", "itsm.status", "resource.lookup"],
    requiredScopes: ["demo:simulate"],
    inboundEventTypes: ["workorder.updated"],
    outboundCommandTypes: ["itsm.create", "itsm.assign"],
    dataClassification: "public",
    rateLimitPerMinute: 120,
    documentation: "SYNTHETIC DEMO ONLY — in-memory municipal works simulation. Not connected to any real organization.",
  };

  override validateConfig(): void {
    if (this.configString("baseUrl")) {
      throw new ConnectorError("forbidden", "Synthetic connector refuses real base URLs", false);
    }
  }

  async testConnection(): Promise<HealthResult> {
    const started = Date.now();
    this.validateConfig();
    return { ok: true, latencyMs: Date.now() - started, detail: "SYNTHETIC fixture reachable (in-memory)" };
  }

  async executeCommand(input: CommandInput): Promise<CommandResult> {
    if (input.command === "itsm.create") {
      const payload = z.object({ title: z.string().min(1).max(200) }).parse(input.payload);
      const list = tenantStore(input.tenantId);
      const order: SyntheticWorkOrder = {
        id: `SYN-${String(list.length + 1).padStart(4, "0")}`,
        title: payload.title,
        status: "OPEN",
        assignee: "",
        createdAt: new Date().toISOString(),
      };
      list.push(order);
      return { status: "executed", externalRef: order.id, detail: "SYNTHETIC demo work order created — no external system called" };
    }
    if (input.command === "itsm.assign") {
      const payload = z.object({ id: z.string(), assignee: z.string().min(1).max(200) }).parse(input.payload);
      const order = tenantStore(input.tenantId).find((w) => w.id === payload.id);
      if (!order) throw new ConnectorError("upstream", `SYNTHETIC order not found: ${payload.id}`, false);
      order.status = "ASSIGNED";
      order.assignee = payload.assignee;
      return { status: "executed", externalRef: order.id, detail: "SYNTHETIC assignment recorded — no external system called" };
    }
    throw new ConnectorError("unknown", `Unsupported synthetic command: ${input.command}`, false);
  }

  override async fetchResource(resource: string, params: Record<string, unknown>): Promise<CanonicalRecord[]> {
    if (resource !== "status" && resource !== "search") {
      throw new ConnectorError("unknown", `Unsupported synthetic resource: ${resource}`, false);
    }
    const tenantId = typeof params.tenantId === "string" ? params.tenantId : "tavyra-default";
    const list = tenantStore(tenantId);
    return list.map((order): CanonicalWorkOrder => ({
      kind: "WorkOrder",
      externalStatus: order.status,
      tavyraStatus: STATUS_MAP[order.status],
      title: order.title,
      assignee: order.assignee,
      dueAt: null,
      provenance: provenanceFor({
        provider: this.manifest.connectorId,
        resourceType: "WorkOrder",
        tenantId,
        classification: "public",
      }),
    }));
  }

  override async reconcile(): Promise<{ checked: number; discrepancies: string[] }> {
    return { checked: 0, discrepancies: [] };
  }
}

import { z } from "zod";
import type { CanonicalRecord } from "./canonical";

/**
 * TAVYRA Integration Fabric — versioned connector SDK.
 *
 * Agents never touch external systems directly: every capability is a
 * connector implementing this interface, invoked through the policy
 * enforcement layer. Provider adapters extend BaseConnector.
 */

export const connectorManifestSchema = z.object({
  connectorId: z.string().min(1).max(120),
  name: z.string().min(1).max(120),
  vendor: z.string().min(1).max(120),
  version: z.string().regex(/^\d+\.\d+\.\d+$/),
  category: z.enum([
    "case-management",
    "gis",
    "identity",
    "comms",
    "enterprise",
    "data-exchange",
    "ai-speech",
    "blockchain",
    "custom",
  ]),
  synthetic: z.boolean().default(false),
  protocols: z.array(z.string().min(1)).default([]),
  authTypes: z.array(z.string().min(1)).default([]),
  capabilities: z.array(z.string().min(1)).default([]),
  requiredScopes: z.array(z.string().min(1)).default([]),
  inboundEventTypes: z.array(z.string().min(1)).default([]),
  outboundCommandTypes: z.array(z.string().min(1)).default([]),
  dataClassification: z.string().max(60).default("organization_private"),
  rateLimitPerMinute: z.number().int().positive().default(60),
  documentation: z.string().max(2000).default(""),
});

export type ConnectorManifest = z.infer<typeof connectorManifestSchema>;

export type ConnectorFailureKind =
  | "auth"
  | "expired"
  | "rate_limit"
  | "timeout"
  | "malformed"
  | "upstream"
  | "schema"
  | "forbidden"
  | "unknown";

export class ConnectorError extends Error {
  readonly kind: ConnectorFailureKind;
  readonly retryable: boolean;
  constructor(kind: ConnectorFailureKind, message: string, retryable?: boolean) {
    super(message);
    this.name = "ConnectorError";
    this.kind = kind;
    this.retryable =
      retryable ?? (kind === "rate_limit" || kind === "timeout" || kind === "upstream");
  }
}

export interface HealthResult {
  ok: boolean;
  latencyMs: number;
  detail: string;
}

export interface CommandInput {
  command: string;
  idempotencyKey: string;
  tenantId: string;
  actorId: string;
  payload: Record<string, unknown>;
}

export interface CommandResult {
  /** Never report success merely because the request left TAVYRA. */
  status: "submitted" | "accepted" | "executed" | "confirmed";
  externalRef?: string;
  detail: string;
}

export abstract class BaseConnector {
  abstract readonly manifest: ConnectorManifest;

  /** Non-secret runtime configuration (endpoints, polling intervals). */
  protected config: Record<string, unknown> = {};
  /** Decrypted credential material — memory only, never logged. */
  protected credential: Record<string, string> = {};

  configure(config: Record<string, unknown>, credential: Record<string, string>): void {
    this.config = config;
    this.credential = credential;
  }

  async initialize(): Promise<void> {
    this.validateConfig();
  }

  validateConfig(): void {
    // Adapters override to enforce required non-secret fields.
  }

  abstract testConnection(): Promise<HealthResult>;
  abstract executeCommand(input: CommandInput): Promise<CommandResult>;

  async fetchResource(_resource: string, _params: Record<string, unknown>): Promise<CanonicalRecord[]> {
    throw new ConnectorError("unknown", `${this.manifest.connectorId} does not support fetchResource`, false);
  }

  async subscribeEvents(_types: string[]): Promise<void> {
    throw new ConnectorError("unknown", `${this.manifest.connectorId} does not support subscriptions`, false);
  }

  async discoverCapabilities(): Promise<string[]> {
    return this.manifest.capabilities;
  }

  async reconcile(_since: string): Promise<{ checked: number; discrepancies: string[] }> {
    return { checked: 0, discrepancies: [] };
  }

  async healthCheck(): Promise<HealthResult> {
    const started = Date.now();
    try {
      const result = await this.testConnection();
      return { ...result, latencyMs: Date.now() - started };
    } catch (error) {
      return {
        ok: false,
        latencyMs: Date.now() - started,
        detail: error instanceof Error ? error.message.slice(0, 300) : "health check failed",
      };
    }
  }

  async rotateCredentials(): Promise<void> {
    // Adapters with refresh-token flows override this.
  }

  async disconnect(): Promise<void> {
    this.credential = {};
  }

  protected requireCredential(key: string): string {
    const value = this.credential[key];
    if (!value) {
      throw new ConnectorError("auth", `Missing required credential field: ${key}`, false);
    }
    return value;
  }

  protected configString(key: string, fallback = ""): string {
    const value = this.config[key];
    return typeof value === "string" ? value : fallback;
  }
}

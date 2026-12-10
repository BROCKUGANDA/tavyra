import { z } from "zod";
import {
  BaseConnector,
  ConnectorError,
  type CommandInput,
  type CommandResult,
  type ConnectorManifest,
  type HealthResult,
} from "./sdk";
import { provenanceFor, toCanonical, type CanonicalRecord } from "./canonical";
import { safeFetch, readCappedText } from "./http-client";

/**
 * TAVYRA Integration Fabric — generic REST + OAuth2 connector.
 *
 * The reusable adapter for provider REST APIs: API-key, bearer, basic, or
 * OAuth2 client-credentials auth, allowlisted hosts, templated endpoints,
 * and canonical mapping on fetch. Real providers extend this class.
 */

const restConfigSchema = z.object({
  baseUrl: z.string().url(),
  allowHosts: z.array(z.string()).optional().default([]),
  timeoutMs: z.number().int().positive().max(60_000).default(10_000),
  tokenUrl: z.string().url().optional().default(""),
  oauthScope: z.string().default(""),
  healthPath: z.string().default("/health"),
});

export class RestConnector extends BaseConnector {
  readonly manifest: ConnectorManifest = {
    connectorId: "rest.generic",
    name: "Generic REST",
    vendor: "Custom",
    version: "1.0.0",
    category: "custom",
    synthetic: false,
    protocols: ["https"],
    authTypes: ["api-key", "bearer", "basic", "oauth2-client-credentials"],
    capabilities: ["rest.read", "rest.execute"],
    requiredScopes: [],
    inboundEventTypes: [],
    outboundCommandTypes: ["rest.execute"],
    dataClassification: "organization_private",
    rateLimitPerMinute: 60,
    documentation: "Generic allowlisted REST adapter. Configure baseUrl, auth and per-command paths.",
  };

  private accessToken: string | null = null;
  private tokenExpiresAt = 0;

  validateConfig(): void {
    restConfigSchema.parse(this.config);
  }

  protected get baseUrl(): string {
    return restConfigSchema.parse(this.config).baseUrl.replace(/\/$/, "");
  }

  protected get hosts(): string[] {
    const parsed = restConfigSchema.parse(this.config);
    const hosts = [...parsed.allowHosts];
    try {
      hosts.push(new URL(parsed.baseUrl).hostname.toLowerCase());
    } catch { /* validated above */ }
    return [...new Set(hosts)];
  }

  protected async authHeaders(): Promise<Record<string, string>> {
    const authType = this.credential.auth_type ?? "none";
    if (authType === "api-key") {
      const header = this.credential.header ?? "x-api-key";
      return { [header]: this.requireCredential("api_key") };
    }
    if (authType === "bearer") {
      return { authorization: `Bearer ${this.requireCredential("token")}` };
    }
    if (authType === "basic") {
      const raw = `${this.requireCredential("username")}:${this.requireCredential("password")}`;
      return { authorization: `Basic ${Buffer.from(raw).toString("base64")}` };
    }
    if (authType === "oauth2-client-credentials") {
      return { authorization: `Bearer ${await this.clientCredentialsToken()}` };
    }
    return {};
  }

  async testConnection(): Promise<HealthResult> {
    const started = Date.now();
    const { healthPath, timeoutMs } = restConfigSchema.parse(this.config);
    const headers = await this.authHeaders();
    const response = await safeFetch(`${this.baseUrl}${healthPath}`, {
      headers: { ...headers, "user-agent": "Tavyra-Integration-Fabric/1.0" },
      timeoutMs,
      allowHosts: this.hosts,
      allowedContentTypes: ["application/json"],
    });
    await readCappedText(response, 64_000);
    return { ok: true, latencyMs: Date.now() - started, detail: `HTTP ${response.status} from ${healthPath}` };
  }
  private async clientCredentialsToken(): Promise<string> {
    if (this.accessToken && Date.now() < this.tokenExpiresAt) return this.accessToken;
    const { tokenUrl, oauthScope } = restConfigSchema.parse(this.config);
    if (!tokenUrl) throw new ConnectorError("auth", "OAuth2 tokenUrl not configured", false);
    const body = new URLSearchParams({
      grant_type: "client_credentials",
      client_id: this.requireCredential("client_id"),
      client_secret: this.requireCredential("client_secret"),
      scope: oauthScope,
    });
    const response = await safeFetch(tokenUrl, {
      method: "POST",
      headers: { "content-type": "application/x-www-form-urlencoded" },
      body: body.toString(),
      timeoutMs: 10_000,
      allowHosts: this.hosts,
      allowedContentTypes: ["application/json"],
    });
    const token = z
      .object({ access_token: z.string(), expires_in: z.number().optional().default(3600) })
      .parse(JSON.parse(await readCappedText(response)));
    this.accessToken = token.access_token;
    this.tokenExpiresAt = Date.now() + (token.expires_in - 60) * 1000;
    return this.accessToken;
  }

  override async rotateCredentials(): Promise<void> {
    this.accessToken = null;
    this.tokenExpiresAt = 0;
  }


  async executeCommand(input: CommandInput): Promise<CommandResult> {
    const payload = z
      .object({ path: z.string().min(1), method: z.enum(["GET", "POST", "PUT", "PATCH"]).default("POST"), body: z.record(z.string(), z.unknown()).optional() })
      .parse(input.payload);
    const headers = await this.authHeaders();
    const response = await safeFetch(`${this.baseUrl}${payload.path}`, {
      method: payload.method,
      headers: { ...headers, "content-type": "application/json", "user-agent": "Tavyra-Integration-Fabric/1.0" },
      body: payload.body ? JSON.stringify(payload.body) : undefined,
      timeoutMs: 15_000,
      allowHosts: this.hosts,
      allowedContentTypes: ["application/json"],
    });
    const text = await readCappedText(response);
    const bodyShape = z.object({ id: z.string().optional(), reference: z.string().optional(), external_id: z.string().optional() }).loose();
    let externalRef = "";
    try {
      const parsed: unknown = JSON.parse(text);
      const shaped = bodyShape.safeParse(parsed);
      const candidate = shaped.success ? (shaped.data.id ?? shaped.data.reference ?? shaped.data.external_id) : undefined;
      if (candidate) externalRef = candidate;
    } catch { /* non-JSON id — detail carries the body */ }
    // Status honesty: a 2xx only proves acceptance, not execution.
    return {
      status: response.status === 200 || response.status === 201 ? "accepted" : "submitted",
      externalRef: externalRef || undefined,
      detail: `HTTP ${response.status} — accepted by provider, execution to be confirmed via status reads or webhooks`,
    };
  }

  async fetchResource(resource: string, params: Record<string, unknown>): Promise<CanonicalRecord[]> {
    const path = typeof params.path === "string" ? params.path : `/${resource}`;
    const headers = await this.authHeaders();
    const response = await safeFetch(`${this.baseUrl}${path}`, {
      headers: { ...headers, "user-agent": "Tavyra-Integration-Fabric/1.0" },
      timeoutMs: 15_000,
      allowHosts: this.hosts,
      allowedContentTypes: ["application/json"],
    });
    const envelope = z.object({ kind: z.string().min(1), items: z.array(z.unknown()) }).safeParse(JSON.parse(await readCappedText(response)));
    if (!envelope.success) {
      throw new ConnectorError("schema", "Provider response lacks { kind, items[] }", false);
    }
    const tenantId = typeof params.tenantId === "string" ? params.tenantId : "tavyra-default";
    return envelope.data.items.map((item) => {
      if (!item || typeof item !== "object" || Array.isArray(item)) {
        throw new ConnectorError("schema", "Provider item is not an object", false);
      }
      return toCanonical(envelope.data.kind, {
        ...item,
        provenance: provenanceFor({
          provider: this.manifest.connectorId,
          resourceType: envelope.data.kind,
          tenantId,
        }),
      });
    });
  }
}

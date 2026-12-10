import { z } from "zod";
import { BaseConnector, type CommandInput, type CommandResult, type ConnectorManifest, type HealthResult } from "./sdk";
import { provenanceFor, type CanonicalNotification, type CanonicalRecord } from "./canonical";
import { safeFetch, readCappedText } from "./http-client";

/**
 * TAVYRA Integration Fabric — real communications adapter (Resend).
 *
 * Authenticated email delivery through the same provider the platform
 * already uses for verification mail. Sends only through approved
 * templates; delivery status reads are supported.
 */

const RESEND_HOST = "api.resend.com";

const sendPayloadSchema = z.object({
  template: z.enum(["verify", "recover", "notify"]),
  to: z.string().email().max(200),
  variables: z.record(z.string(), z.string()).default({}),
});

export class ResendCommsConnector extends BaseConnector {
  readonly manifest: ConnectorManifest = {
    connectorId: "comms.resend",
    name: "Resend Email",
    vendor: "Resend",
    version: "1.0.0",
    category: "comms",
    synthetic: false,
    protocols: ["https"],
    authTypes: ["bearer"],
    capabilities: ["notify.send", "notify.status"],
    requiredScopes: ["email:send", "email:read"],
    inboundEventTypes: ["email.delivered", "email.bounced"],
    outboundCommandTypes: ["notify.send"],
    dataClassification: "restricted",
    rateLimitPerMinute: 60,
    documentation: "Authenticated Resend delivery. Template allowlist enforced; recipient consent lives in TAVYRA.",
  };

  async testConnection(): Promise<HealthResult> {
    const started = Date.now();
    const token = this.requireCredential("token");
    const response = await safeFetch(`https://${RESEND_HOST}/domains`, {
      headers: { authorization: `Bearer ${token}`, "user-agent": "Tavyra-Integration-Fabric/1.0" },
      timeoutMs: 10_000,
      allowHosts: [RESEND_HOST],
      allowedContentTypes: ["application/json"],
    });
    await readCappedText(response, 64_000);
    return { ok: true, latencyMs: Date.now() - started, detail: `HTTP ${response.status} from Resend domains` };
  }

  async executeCommand(input: CommandInput): Promise<CommandResult> {
    if (input.command !== "notify.send") {
      throw new Error(`Unsupported comms command: ${input.command}`);
    }
    const payload = sendPayloadSchema.parse(input.payload);
    const token = this.requireCredential("token");
    const from = this.configString("from", "TAVYRA <no-reply@aiazimara.com>");
    const subject = {
      verify: "Verify your TAVYRA account",
      recover: "Your TAVYRA sign-in link",
      notify: "A TAVYRA update for your case",
    }[payload.template];
    const text = {
      verify: `Confirm your account: ${payload.variables.link ?? ""}`,
      recover: `Sign in: ${payload.variables.link ?? ""}`,
      notify: payload.variables.body ?? "There is an update on your case.",
    }[payload.template];
    const response = await safeFetch(`https://${RESEND_HOST}/emails`, {
      method: "POST",
      headers: { authorization: `Bearer ${token}`, "content-type": "application/json", "user-agent": "Tavyra-Integration-Fabric/1.0" },
      body: JSON.stringify({ from, to: [payload.to], subject, text }),
      timeoutMs: 15_000,
      allowHosts: [RESEND_HOST],
      allowedContentTypes: ["application/json"],
    });
    const created = z.object({ id: z.string() }).parse(JSON.parse(await readCappedText(response)));
    return {
      status: "accepted",
      externalRef: created.id,
      detail: `Resend accepted email ${created.id} — delivery confirmed via status reads`,
    };
  }

  override async fetchResource(resource: string, params: Record<string, unknown>): Promise<CanonicalRecord[]> {
    if (resource !== "delivery-status") throw new Error(`Unsupported comms resource: ${resource}`);
    const { emailId } = z.object({ emailId: z.string().min(1) }).parse(params);
    const tenantId = typeof params.tenantId === "string" ? params.tenantId : "tavyra-default";
    const token = this.requireCredential("token");
    const response = await safeFetch(`https://${RESEND_HOST}/emails/${encodeURIComponent(emailId)}`, {
      headers: { authorization: `Bearer ${token}`, "user-agent": "Tavyra-Integration-Fabric/1.0" },
      timeoutMs: 10_000,
      allowHosts: [RESEND_HOST],
      allowedContentTypes: ["application/json"],
    });
    const status = z.object({ id: z.string(), last_event: z.string().optional().default("") }).parse(
      JSON.parse(await readCappedText(response)),
    );
    const notification: CanonicalNotification = {
      kind: "Notification",
      template: "status-read",
      recipientRef: status.id,
      locale: "en",
      variables: { last_event: status.last_event },
      provenance: provenanceFor({ provider: this.manifest.connectorId, resourceType: "Notification", tenantId }),
    };
    return [notification];
  }
}

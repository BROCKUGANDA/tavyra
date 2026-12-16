export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const op = (summary: string, tags: string[], security = true) => ({
  summary,
  tags,
  ...(security ? { security: [{ cookieAuth: [] }] } : { security: [] }),
  responses: { "200": { description: "Success" }, "400": { description: "Invalid request" }, "401": { description: "Authentication required" }, "403": { description: "Forbidden" } },
});

const paths: Record<string, Record<string, unknown>> = {
  "/api/health": { get: op("Service readiness and database check", ["system"], false) },
  "/api/status": { get: op("Public status, feature flags and links", ["system"], false) },
  "/api/openapi": { get: op("This OpenAPI document", ["system"], false) },
  "/api/session": {
    get: op("Current session", ["auth"]),
    post: op("Sign in, tour, sign up, sign out or revoke sessions", ["auth"], false),
  },
  "/api/cases": {
    get: op("List cases with search, filters, sorting and pagination", ["cases"]),
    post: op("Submit a governed signal (idempotency-key required)", ["cases"]),
  },
  "/api/cases/{id}": {
    get: op("Case detail, comments, tags, evidence, links, feedback, SLA and integrity", ["cases"]),
    patch: op("Staff workflow: assign, escalate, reopen, archive/restore, due date, priority, tags, outcome", ["cases"]),
  },
  "/api/cases/{id}/comments": { get: op("List comments", ["cases"]), post: op("Add a participant or staff comment", ["cases"]) },
  "/api/cases/{id}/evidence": { get: op("List evidence metadata", ["cases"]), post: op("Register evidence metadata", ["cases"]) },
  "/api/cases/{id}/links": { get: op("List case links", ["cases"]), post: op("Link a case as related, duplicate or blocks", ["cases"]) },
  "/api/cases/{id}/feedback": { get: op("List reporter feedback", ["cases"]), post: op("Submit a 1–5 resolution rating", ["cases"]) },
  "/api/cases/{id}/notify": { post: op("Email the verified reporter about case status", ["cases"]) },
  "/api/cases/{id}/dossier": { get: op("Printable HTML, Markdown or JSON case dossier", ["cases"]) },
  "/api/cases/{id}/integrity": { get: op("Verify event chain and content checksum", ["cases"]) },
  "/api/cases/export": { get: op("Export own or staff-visible cases as CSV or JSON", ["cases"]) },
  "/api/cases/preview": { post: op("Dry-run intake intelligence without persistence", ["cases"]) },
  "/api/cases/bulk": { post: op("Staff bulk triage: assign, priority, tag, archive or restore", ["cases"]) },
  "/api/cases/triage": { get: op("Staff triage queue enriched with SLA states", ["cases"]) },
  "/api/saved-views": { get: op("List saved views", ["cases"]), post: op("Create or update a saved view", ["cases"]), delete: op("Delete a saved view", ["cases"]) },
  "/api/search": { get: op("Search cases, comments/tags and policies", ["search"]) },
  "/api/activity": { get: op("Recent hash-chained activity feed", ["search"]) },
  "/api/notifications": { get: op("Derived SLA, assignment and feedback notifications", ["search"]) },
  "/api/analytics/summary": { get: op("Live registry aggregate summary", ["analytics"]) },
  "/api/analytics/advanced": { get: op("SLA, funnel, aging, workload, language, sentiment and feedback analytics", ["analytics"]) },
  "/api/analytics/export": { get: op("Export advanced analytics as CSV or JSON", ["analytics"]) },
  "/api/agents/runs": { get: op("Agent runs and stage benchmarks", ["agents"]) },
  "/api/agents/runs/{id}": { get: op("Agent run steps, tool invocations and checkpoints", ["agents"]) },
  "/api/governance/policies": { get: op("Policy registry with decisions for the caller role", ["governance"]), post: op("Simulate a policy decision", ["governance"]) },
  "/api/governance/retention": { get: op("Data retention and privacy rules", ["governance"]) },
  "/api/account/export": { get: op("Export the signed-in account data", ["account"]) },
  "/api/account/preferences": { get: op("Notification and locale preferences", ["account"]), patch: op("Update notification and locale preferences", ["account"]) },
  "/api/audit": { get: op("Staff audit trail (case events + integration audit)", ["governance"]) },
  "/api/ops/overview": { get: op("Operational counts and feature flags", ["system"]) },
  "/api/integrations/webhooks/{id}/retry": { post: op("Requeue a failed outbound webhook delivery", ["integrations"]) },
};

const document = {
  openapi: "3.1.0",
  info: {
    title: "TAVYRA API",
    version: "1.1.0",
    description: "Civic intelligence infrastructure API — governed case intake, hash-chained lifecycle, relay workspace and staff analytics. Session cookie auth (tvy_session); mutating routes require same-origin.",
  },
  servers: [{ url: process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000" }],
  tags: [
    { name: "system" }, { name: "auth" }, { name: "cases" }, { name: "search" },
    { name: "analytics" }, { name: "agents" }, { name: "governance" }, { name: "account" }, { name: "integrations" },
  ],
  components: {
    securitySchemes: {
      cookieAuth: { type: "apiKey", in: "cookie", name: "tvy_session" },
    },
  },
  paths,
};

export async function GET() {
  return Response.json(document, { headers: { "Cache-Control": "public, max-age=300" } });
}

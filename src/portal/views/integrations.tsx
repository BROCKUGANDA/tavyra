"use client";
/**
 * TAVYRA Integration Fabric — command center.
 * Live registry data. Synthetic demo providers are always labelled.
 */
import { useCallback, useEffect, useState } from "react";
import { TvButton, TvBadge, TvCard, EmptyState as BaseEmptyState } from "@tavyra/components/primitives";
import { useToast as useBaseToast } from "@tavyra/components/overlays";
import { ViewFrame } from "@tavyra/layouts/ViewFrame";

/** The fabric view speaks `description`; the design system speaks `body`. Adapt once, here. */
function EmptyState({ title, description }: { title: string; description: string }) {
  return <BaseEmptyState title={title} body={description} />;
}

function useToast() {
  const { push } = useBaseToast();
  return {
    push: (t: { title: string; description?: string; body?: string; tone: "info" | "success" | "warning" | "danger" }) =>
      push({ title: t.title, body: t.body ?? t.description, tone: t.tone }),
  };
}

type Tab = "overview" | "connectors" | "execute" | "events" | "webhooks" | "runs" | "mappings" | "agents" | "audit";

const TABS: Array<{ id: Tab; label: string }> = [
  { id: "overview", label: "Overview" },
  { id: "connectors", label: "Connected" },
  { id: "execute", label: "Execute" },
  { id: "events", label: "Events" },
  { id: "webhooks", label: "Webhooks" },
  { id: "runs", label: "Runs" },
  { id: "mappings", label: "Mappings" },
  { id: "agents", label: "Agents" },
  { id: "audit", label: "Audit" },
];

interface ConnectorRow { id: string; connectorId: string; name: string; vendor: string; status: string; synthetic: boolean; suspended: boolean; credentialPresent: boolean; credentialAuthType: string | null; }
interface ReceiptRow { id: string; command: string; status: string; externalRef: string | null; detail: string; }
interface EventRow { eventId: string; eventType: string; status: string; lastError: string | null; }
interface DeliveryRow { id: string; direction: string; target: string; status: string; }
interface AuditRow { id: string; action: string; actor: string; createdAt: string; }
interface McpServerRow { id: string; name: string; status: string; grants: unknown[]; }
interface A2AAgentRow { id: string; name: string; status: string; }
interface HealthTotals { connectors: number; connected: number; degraded: number; authExpired: number; suspended: number; synthetic: number; }
interface HealthPayload { totals: HealthTotals; receiptMix: Record<string, number>; deliveryMix: Record<string, number>; eventMix: Record<string, number>; }

/** Typed boundary over our own routes: single named cast with reason (server JSON shaped by the matching route). */
async function api<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(path, {
    ...init,
    headers: { "content-type": "application/json", ...(init?.headers ?? {}) },
  });
  const parsed: unknown = await response.json();
  if (!response.ok) {
    const message = parsed && typeof parsed === "object" && "error" in parsed && typeof parsed.error === "string" ? parsed.error : `Request failed (${response.status})`;
    throw new Error(message);
  }
  return parsed as T;
}

function Section({ title, hint, children }: { title: string; hint?: string; children: React.ReactNode }) {
  return (
    <TvCard elevation="low" className="flex flex-col gap-3" padding="p-5">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="tvy-h3 text-ink">{title}</h2>
        {hint ? <p className="tvy-micro text-ink-3">{hint}</p> : null}
      </div>
      {children}
    </TvCard>
  );
}

function Rows({ rows, empty }: { rows: Array<[string, string]>; empty: string }) {
  if (!rows.length) return <EmptyState title="Nothing here yet" description={empty} />;
  return (
    <dl className="flex flex-col gap-1.5">
      {rows.map(([k, v]) => (
        <div key={k} className="flex items-baseline justify-between gap-4 border-b border-line/60 pb-1.5">
          <dt className="tvy-micro text-ink-3">{k}</dt>
          <dd className="tvy-mono-s text-ink text-right break-all">{v}</dd>
        </div>
      ))}
    </dl>
  );
}

function StatusBadge({ status, synthetic }: { status: string; synthetic?: boolean }) {
  const tone = status === "CONNECTED" ? "success" : status === "FAILED" || status === "SUSPENDED" ? "danger" : status === "DEGRADED" || status === "AUTH_EXPIRED" ? "warning" : "neutral";
  return (
    <span className="inline-flex items-center gap-2">
      <TvBadge tone={tone}>{status.toLowerCase().replace(/_/g, " ")}</TvBadge>
      {synthetic ? <TvBadge tone="info">synthetic demo</TvBadge> : null}
    </span>
  );
}

export function IntegrationsView() {
  const { push } = useToast();
  const [tab, setTab] = useState<Tab>("overview");
  const [health, setHealth] = useState<HealthPayload | null>(null);
  const [connectors, setConnectors] = useState<ConnectorRow[]>([]);
  const [loading, setLoading] = useState(true);

  const refresh = useCallback(async () => {
    setLoading(true);
    try {
      const [h, c] = await Promise.all([
        api<HealthPayload>("/api/integrations/health"),
        api<{ connectors: ConnectorRow[] }>("/api/integrations/connectors"),
      ]);
      setHealth(h);
      setConnectors(c.connectors ?? []);
    } catch (error) {
      push({ title: "Integration Fabric unavailable", description: error instanceof Error ? error.message : "load failed", tone: "danger" });
    } finally {
      setLoading(false);
    }
  }, [push]);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  return (
    <ViewFrame>
      <header className="flex flex-col gap-1.5">
        <p className="tvy-micro text-ink-3">OPERATIONS · INTEGRATION FABRIC</p>
        <h1 className="tvy-h2 text-ink">Integration command center</h1>
        <p className="text-ink-2">Registered connectors, governed execution, event delivery and audit — every external capability permissioned, never inherited.</p>
      </header>

      <nav className="flex flex-wrap gap-2" aria-label="Integration sections">
        {TABS.map((t) => (
          <TvButton key={t.id} variant={tab === t.id ? "primary" : "secondary"} size="sm" onClick={() => setTab(t.id)}>
            {t.label}
          </TvButton>
        ))}
        <TvButton variant="ghost" size="sm" onClick={() => void refresh()}>Refresh</TvButton>
      </nav>

      {loading ? (
        <EmptyState title="Loading fabric state" description="Reading the live registry…" />
      ) : (
        <>
          {tab === "overview" && health ? <OverviewTab health={health} /> : null}
          {tab === "connectors" && <ConnectorsTab connectors={connectors} onChange={refresh} />}
          {tab === "execute" && <ExecuteTab connectors={connectors} onChange={refresh} />}
          {tab === "events" && <EventsTab />}
          {tab === "webhooks" && <WebhooksTab />}
          {tab === "runs" && <RunsTab />}
          {tab === "mappings" && <MappingsTab connectors={connectors} />}
          {tab === "agents" && <AgentsTab />}
          {tab === "audit" && <AuditTab />}
        </>
      )}
    </ViewFrame>
  );
}

/* --------------------------------- overview --------------------------------- */

function OverviewTab({ health }: { health: HealthPayload }) {
  const mix = (key: "receiptMix" | "deliveryMix" | "eventMix"): Array<[string, string]> => {
    const entries = Object.entries(health[key]);
    if (!entries.length) return [["—", "0"]];
    return entries.map(([k, v]) => [k, String(v)]);
  };
  return (
    <div className="grid gap-4 xl:grid-cols-2">
      <Section title="Fabric totals" hint="live registry state">
        <Rows
          empty="No connectors registered."
          rows={Object.entries(health.totals).map(([k, v]): [string, string] => [k, String(v)])}
        />
      </Section>
      <Section title="Command receipts" hint="submitted → accepted → executed → confirmed">
        <Rows empty="No commands executed yet." rows={mix("receiptMix")} />
      </Section>
      <Section title="Webhook deliveries" hint="inbound receipts + outbound attempts">
        <Rows empty="No deliveries yet." rows={mix("deliveryMix")} />
      </Section>
      <Section title="Event delivery" hint="published → consumed, failures land in the DLQ">
        <Rows empty="No events yet." rows={mix("eventMix")} />
      </Section>
    </div>
  );
}

/* -------------------------------- connectors ------------------------------- */

function ConnectorsTab({ connectors, onChange }: { connectors: ConnectorRow[]; onChange: () => void }) {
  const { push } = useToast();
  const [form, setForm] = useState({ connectorId: "", name: "", vendor: "", category: "custom", synthetic: false });
  const [cred, setCred] = useState({ connectorRowId: "", authType: "api-key", fields: "" });

  const act = async (label: string, work: () => Promise<unknown>) => {
    try {
      await work();
      push({ title: label, description: "Done.", tone: "success" });
      onChange();
    } catch (error) {
      push({ title: label, description: error instanceof Error ? error.message : "failed", tone: "danger" });
    }
  };

  return (
    <div className="flex flex-col gap-4">
      <Section title="Register connector" hint="configuration only — credentials are stored separately, encrypted">
        <div className="grid gap-2 md:grid-cols-2">
          <input aria-label="Connector ID" placeholder="rest.generic" value={form.connectorId} onChange={(e) => setForm({ ...form, connectorId: e.target.value })} />
          <input aria-label="Name" placeholder="Display name" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
          <input aria-label="Vendor" placeholder="Vendor" value={form.vendor} onChange={(e) => setForm({ ...form, vendor: e.target.value })} />
          <input aria-label="Category" placeholder="custom" value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })} />
        </div>
        <TvButton
          variant="primary" size="sm"
          onClick={() => void act("Connector registered", () => api("/api/integrations/connectors", { method: "POST", body: JSON.stringify(form) }))}
        >
          Register
        </TvButton>
      </Section>

      <Section title="Store credential" hint="AES-256-GCM envelope — never readable back">
        <div className="grid gap-2 md:grid-cols-3">
          <input aria-label="Connector row ID" placeholder="connector row id" value={cred.connectorRowId} onChange={(e) => setCred({ ...cred, connectorRowId: e.target.value })} />
          <input aria-label="Auth type" placeholder="api-key" value={cred.authType} onChange={(e) => setCred({ ...cred, authType: e.target.value })} />
          <input aria-label="Credential fields JSON" placeholder='{"api_key":"…"}' value={cred.fields} onChange={(e) => setCred({ ...cred, fields: e.target.value })} />
        </div>
        <TvButton
          variant="secondary" size="sm"
          onClick={() => void act("Credential stored", () => {
            const raw: unknown = JSON.parse(cred.fields);
            if (!raw || typeof raw !== "object" || Array.isArray(raw)) throw new Error("Credential fields must be a JSON object");
            const fields: Record<string, string> = {};
            for (const [key, value] of Object.entries(raw)) {
              if (typeof value !== "string" || !value) throw new Error(`Field ${key} must be a non-empty string`);
              fields[key] = value;
            }
            return api<{ stored: boolean }>("/api/integrations/credentials", { method: "POST", body: JSON.stringify({ connectorRowId: cred.connectorRowId, authType: cred.authType, fields }) });
          })}
        >
          Store encrypted credential
        </TvButton>
      </Section>

      <Section title="Registered connectors" hint="test promotes to CONNECTED — never configuration alone">
        <div className="flex flex-col gap-3">
          {connectors.map((c) => (
            <div key={c.id} className="flex flex-wrap items-center justify-between gap-2 border-b border-line/60 pb-3">
              <div className="flex flex-col gap-1">
                <strong className="text-ink">{c.name}</strong>
                <span className="tvy-mono-s text-ink-3">{c.connectorId} · {c.vendor} · credential: {c.credentialPresent ? c.credentialAuthType ?? "set" : "none"}</span>
              </div>
              <div className="flex items-center gap-2">
                <StatusBadge status={c.status} synthetic={c.synthetic} />
                <TvButton variant="secondary" size="sm" onClick={() => void act("Connectivity tested", () => api<{ connector: ConnectorRow }>(`/api/integrations/connectors/${c.id}?action=test`, { method: "POST" }))}>Test</TvButton>
                <TvButton
                  variant="ghost" size="sm"
                  onClick={() => void act(c.suspended ? "Reactivated" : "Suspended", () => api<{ connector: ConnectorRow }>(`/api/integrations/connectors/${c.id}?action=${c.suspended ? "reactivate" : "suspend"}`, { method: "POST" }))}
                >
                  {c.suspended ? "Reactivate" : "Suspend"}
                </TvButton>
              </div>
            </div>
          ))}
          {!connectors.length ? <EmptyState title="No connectors" description="Register the first connector above." /> : null}
        </div>
      </Section>
    </div>
  );
}

/* --------------------------------- execute --------------------------------- */

function ExecuteTab({ connectors, onChange }: { connectors: ConnectorRow[]; onChange: () => void }) {
  const { push } = useToast();
  const [form, setForm] = useState({ connectorRowId: "", agent: "ORIN", tool: "gis.geocode", command: "", payload: "{}", idempotencyKey: "" });
  const [held, setHeld] = useState<ReceiptRow[]>([]);

  const loadHeld = useCallback(async () => {
    try {
      const body = await api<{ receipts: ReceiptRow[] }>("/api/integrations/execute");
      setHeld(body.receipts.filter((r) => r.status === "submitted"));
    } catch { /* receipts panel covers errors */ }
  }, []);

  useEffect(() => {
    void loadHeld();
  }, [loadHeld]);

  return (
    <div className="flex flex-col gap-4">
      <Section title="Governed execution" hint="policy check → idempotent receipt → connector call">
        <div className="grid gap-2 md:grid-cols-2">
          <input aria-label="Connector row ID" placeholder="connector row id" value={form.connectorRowId} onChange={(e) => setForm({ ...form, connectorRowId: e.target.value })} />
          <input aria-label="Agent" placeholder="ORIN" value={form.agent} onChange={(e) => setForm({ ...form, agent: e.target.value })} />
          <input aria-label="Tool" placeholder="gis.geocode" value={form.tool} onChange={(e) => setForm({ ...form, tool: e.target.value })} />
          <input aria-label="Command" placeholder="command" value={form.command} onChange={(e) => setForm({ ...form, command: e.target.value })} />
          <input aria-label="Payload JSON" placeholder='{"q":"Kampala"}' value={form.payload} onChange={(e) => setForm({ ...form, payload: e.target.value })} />
          <input aria-label="Idempotency key" placeholder="generated once when blank" value={form.idempotencyKey} onChange={(e) => setForm({ ...form, idempotencyKey: e.target.value })} />
        </div>
        <TvButton
          variant="primary" size="sm"
          onClick={() => {
            void (async () => {
              try {
                const trimmed = form.payload.trim();
                const raw: unknown = trimmed ? JSON.parse(trimmed) : {};
                if (!raw || typeof raw !== "object" || Array.isArray(raw)) throw new Error("Payload must be a JSON object");
                const payload: Record<string, unknown> = Object.fromEntries(Object.entries(raw));
                const idempotencyKey = form.idempotencyKey.trim() || `idem_${crypto.randomUUID()}`;
                setForm({ ...form, idempotencyKey });
                await api<{ receipt: ReceiptRow }>("/api/integrations/execute", {
                  method: "POST",
                  body: JSON.stringify({ ...form, payload, idempotencyKey }),
                });
                push({ title: "Command submitted", description: "See Runs for the honest status.", tone: "success" });
                onChange();
                await loadHeld();
              } catch (error) {
                push({ title: "Execution refused", description: error instanceof Error ? error.message : "failed", tone: "danger" });
              }
            })();
          }}
        >
          Execute through policy
        </TvButton>
        <p className="tvy-micro text-ink-3">Agents on file: {connectors.length ? "registry above" : "none yet"} · ORIN reads GIS · ATLAS writes ITSM · STEWARD sends (held for approval).</p>
      </Section>

      <Section title="Held for human approval" hint="consequential actions wait here">
        <div className="flex flex-col gap-2">
          {held.map((r) => (
            <div key={r.id} className="flex flex-wrap items-center justify-between gap-2 border-b border-line/60 pb-2">
              <span className="tvy-mono-s text-ink">{r.command} · {r.id.slice(0, 8)}</span>
              <TvButton
                variant="primary" size="sm"
                onClick={() => {
                  void (async () => {
                    try {
                      await api<{ receipt: ReceiptRow }>("/api/integrations/execute?action=approve", { method: "POST", body: JSON.stringify({ receiptId: r.id, payload: {} }) });
                      push({ title: "Approved and executed", description: r.id, tone: "success" });
                      await loadHeld();
                      onChange();
                    } catch (error) {
                      push({ title: "Approval failed", description: error instanceof Error ? error.message : "failed", tone: "danger" });
                    }
                  })();
                }}
              >
                Approve + execute
              </TvButton>
            </div>
          ))}
          {!held.length ? <EmptyState title="Nothing held" description="Consequential commands pause here for recorded approval." /> : null}
        </div>
      </Section>
    </div>
  );
}

/* ---------------------------------- events ---------------------------------- */

function EventsTab() {
  const { push } = useToast();
  const [events, setEvents] = useState<EventRow[]>([]);
  const [letters, setLetters] = useState<Array<EventRow & { attempts: number }>>([]);

  const load = useCallback((signal?: AbortSignal) => {
    Promise.all([
      api<{ events: EventRow[] }>("/api/integrations/events", signal ? { signal } : undefined),
      api<{ deadLetters: Array<EventRow & { attempts: number }> }>("/api/integrations/events?view=deadletters", signal ? { signal } : undefined),
    ]).then(
      ([e, d]) => {
        if (signal?.aborted) return;
        setEvents(e.events ?? []);
        setLetters(d.deadLetters ?? []);
      },
      (error: unknown) => {
        if (signal?.aborted) return;
        push({ title: "Events unavailable", description: error instanceof Error ? error.message : "load failed", tone: "danger" });
      },
    );
  }, [push]);

  useEffect(() => {
    const controller = new AbortController();
    load(controller.signal);
    return () => controller.abort();
  }, [load]);

  return (
    <div className="flex flex-col gap-4">
      <Section title="Event log" hint="durable outbox + inbox history">
        <TvButton
          variant="secondary" size="sm"
          onClick={() => {
            void (async () => {
              try {
                const r = await api<{ result: { processed: number; consumed: number; failed: number } }>("/api/integrations/events", { method: "POST", body: JSON.stringify({ action: "dispatch" }) });
                push({ title: "Outbox drained", description: `${r.result.consumed} consumed, ${r.result.failed} failed`, tone: "success" });
                await load();
              } catch (error) {
                push({ title: "Dispatch failed", description: error instanceof Error ? error.message : "failed", tone: "danger" });
              }
            })();
          }}
        >
          Dispatch pending
        </TvButton>
        <div className="flex flex-col gap-1.5">
          {events.slice(0, 30).map((e) => (
            <div key={e.eventId} className="flex flex-wrap items-baseline justify-between gap-2 border-b border-line/60 pb-1.5">
              <span className="tvy-mono-s text-ink">{e.eventType}</span>
              <TvBadge tone={e.status === "consumed" ? "success" : e.status === "failed" ? "danger" : "neutral"}>{e.status}</TvBadge>
            </div>
          ))}
          {!events.length ? <EmptyState title="No events" description="Inbound webhooks and fabric actions publish here." /> : null}
        </div>
      </Section>
      <Section title="Dead letters" hint="failed rows, requeueable">
        <div className="flex flex-col gap-1.5">
          {letters.map((l) => (
            <div key={l.eventId} className="flex flex-wrap items-center justify-between gap-2 border-b border-line/60 pb-1.5">
              <span className="tvy-mono-s text-ink">{l.eventType} · {(l.lastError ?? "").slice(0, 80)}</span>
              <TvButton
                variant="ghost" size="sm"
                onClick={() => {
                  void (async () => {
                    try {
                      await api<{ requeued: string }>("/api/integrations/events", { method: "POST", body: JSON.stringify({ action: "requeue", eventId: l.eventId }) });
                      push({ title: "Requeued", description: l.eventId, tone: "success" });
                      await load();
                    } catch (error) {
                      push({ title: "Requeue failed", description: error instanceof Error ? error.message : "failed", tone: "danger" });
                    }
                  })();
                }}
              >
                Requeue
              </TvButton>
            </div>
          ))}
          {!letters.length ? <EmptyState title="Queue clear" description="No dead letters." /> : null}
        </div>
      </Section>
    </div>
  );
}

/* --------------------------------- webhooks -------------------------------- */

function WebhooksTab() {
  const { push } = useToast();
  const [provider, setProvider] = useState("");
  const [secret, setSecret] = useState<string | null>(null);
  const [data, setData] = useState<{ endpoints: Array<{ id: string; provider: string; active: boolean }>; deliveries: DeliveryRow[] } | null>(null);

  const load = useCallback((signal?: AbortSignal) => {
    api<{ endpoints: Array<{ id: string; provider: string; active: boolean }>; deliveries: DeliveryRow[] }>("/api/integrations/webhooks", signal ? { signal } : undefined).then(
      (data) => {
        if (signal?.aborted) return;
        setData(data);
      },
      (error: unknown) => {
        if (signal?.aborted) return;
        push({ title: "Webhooks unavailable", description: error instanceof Error ? error.message : "load failed", tone: "danger" });
      },
    );
  }, [push]);

  useEffect(() => {
    const controller = new AbortController();
    load(controller.signal);
    return () => controller.abort();
  }, [load]);

  return (
    <div className="flex flex-col gap-4">
      <Section title="Register inbound endpoint" hint="secret shown once — store it in the provider">
        <div className="flex flex-wrap gap-2">
          <input aria-label="Provider" placeholder="provider key" value={provider} onChange={(e) => setProvider(e.target.value)} />
          <TvButton
            variant="primary" size="sm"
            onClick={() => {
              void (async () => {
                try {
                  const r = await api<{ secret: string; endpoint: { id: string } }>("/api/integrations/webhooks", { method: "POST", body: JSON.stringify({ provider }) });
                  setSecret(r.secret);
                  push({ title: "Endpoint registered", description: "Copy the secret now.", tone: "success" });
                  await load();
                } catch (error) {
                  push({ title: "Registration failed", description: error instanceof Error ? error.message : "failed", tone: "danger" });
                }
              })();
            }}
          >
            Register
          </TvButton>
        </div>
        {secret ? <p className="tvy-mono-s text-ink break-all">secret: {secret}</p> : null}
      </Section>
      <Section title="Endpoints" hint="tenant resolves from the endpoint, never the payload">
        <Rows
          empty="No endpoints registered."
          rows={(data?.endpoints ?? []).map((e): [string, string] => [`${e.provider} · ${e.id.slice(0, 8)}`, e.active ? "active" : "suspended"])}
        />
      </Section>
      <Section title="Recent deliveries" hint="inbound receipts + outbound attempts">
        <div className="flex flex-col gap-1.5">
          {(data?.deliveries ?? []).slice(0, 30).map((d) => (
            <div key={d.id} className="flex flex-wrap items-baseline justify-between gap-2 border-b border-line/60 pb-1.5">
              <span className="tvy-mono-s text-ink">{d.direction} · {d.target}</span>
              <TvBadge tone={d.status === "delivered" || d.status === "verified" ? "success" : d.status === "failed" || d.status === "rejected" ? "danger" : "neutral"}>{d.status}</TvBadge>
            </div>
          ))}
          {!data?.deliveries.length ? <EmptyState title="No deliveries" description="Inbound receipts and outbound attempts land here." /> : null}
        </div>
      </Section>
    </div>
  );
}

/* ----------------------------------- runs ----------------------------------- */

function RunsTab() {
  const { push } = useToast();
  const [runs, setRuns] = useState<{ receipts: ReceiptRow[] } | null>(null);

  useEffect(() => {
    void (async () => {
      try {
        setRuns(await api<{ receipts: ReceiptRow[] }>("/api/integrations/runs"));
      } catch (error) {
        push({ title: "Runs unavailable", description: error instanceof Error ? error.message : "load failed", tone: "danger" });
      }
    })();
  }, [push]);

  return (
    <Section title="Command receipts" hint="submitted → accepted → executed → confirmed · never done-on-send">
      <div className="flex flex-col gap-1.5">
        {(runs?.receipts ?? []).map((r) => (
          <div key={r.id} className="flex flex-wrap items-baseline justify-between gap-2 border-b border-line/60 pb-1.5">
            <span className="tvy-mono-s text-ink">{r.command} · {r.externalRef ?? "no external ref yet"}</span>
            <TvBadge tone={r.status === "failed" ? "danger" : r.status === "submitted" ? "warning" : "info"}>{r.status}</TvBadge>
          </div>
        ))}
        {!runs?.receipts.length ? <EmptyState title="No runs" description="Executed commands leave receipts here." /> : null}
      </div>
    </Section>
  );
}

/* --------------------------------- mappings -------------------------------- */

function MappingsTab({ connectors }: { connectors: ConnectorRow[] }) {
  const [sample, setSample] = useState('{"kind":"WorkOrder","externalStatus":"WORK_COMPLETED"}');
  const [result, setResult] = useState<string>("");

  return (
    <Section title="Mapping studio" hint="dry-run a sample record through the canonical schema">
      <div className="grid gap-2">
        <input aria-label="Sample record JSON" placeholder="sample record JSON" value={sample} onChange={(e) => setSample(e.target.value)} />
        <TvButton
          variant="secondary" size="sm"
          onClick={() => {
            void (async () => {
              try {
                const raw: unknown = JSON.parse(sample);
                if (!raw || typeof raw !== "object" || Array.isArray(raw)) throw new Error("Sample must be a JSON object");
                const entries = Object.entries(raw);
                const kindEntry = entries.find(([key]) => key === "kind");
                if (!kindEntry || typeof kindEntry[1] !== "string") throw new Error('Sample needs a string "kind" field');
                const record: Record<string, unknown> = Object.fromEntries(entries.filter(([key]) => key !== "kind"));
                const r = await api<{ valid: boolean; canonical?: unknown; error?: string }>("/api/integrations/mappings?action=test", {
                  method: "POST",
                  body: JSON.stringify({ kind: kindEntry[1], record: { ...record, provenance: { provider: "studio", systemId: "studio", resourceType: kindEntry[1], importedAt: new Date().toISOString(), tenantId: "tavyra-default" } } }),
                });
                setResult(JSON.stringify(r, null, 2));
              } catch (error) {
                setResult(error instanceof Error ? error.message : "mapping failed");
              }
            })();
          }}
        >
          Validate sample
        </TvButton>
        {result ? <pre className="tvy-mono-s text-ink whitespace-pre-wrap break-all">{result}</pre> : null}
        <p className="tvy-micro text-ink-3">{connectors.length} connectors registered · field-ownership rules ship with each profile.</p>
      </div>
    </Section>
  );
}

/* ---------------------------------- agents ---------------------------------- */

function AgentsTab() {
  const { push } = useToast();
  const [data, setData] = useState<{ mcpServers: McpServerRow[]; a2aAgents: A2AAgentRow[] } | null>(null);
  const [srv, setSrv] = useState({ name: "", endpoint: "" });
  const [grant, setGrant] = useState({ serverId: "", agent: "ORIN", tool: "" });
  const [a2a, setA2a] = useState({ name: "", cardUrl: "" });

  const load = useCallback((signal?: AbortSignal) => {
    api<{ mcpServers: McpServerRow[]; a2aAgents: A2AAgentRow[] }>("/api/integrations/agents", signal ? { signal } : undefined).then(
      (data) => {
        if (signal?.aborted) return;
        setData(data);
      },
      (error: unknown) => {
        if (signal?.aborted) return;
        push({ title: "Agents unavailable", description: error instanceof Error ? error.message : "load failed", tone: "danger" });
      },
    );
  }, [push]);

  useEffect(() => {
    const controller = new AbortController();
    load(controller.signal);
    return () => controller.abort();
  }, [load]);

  const act = async (label: string, body: Record<string, unknown>) => {
    try {
      await api("/api/integrations/agents", { method: "POST", body: JSON.stringify(body) });
      push({ title: label, description: "Done.", tone: "success" });
      await load();
    } catch (error) {
      push({ title: label, description: error instanceof Error ? error.message : "failed", tone: "danger" });
    }
  };

  return (
    <div className="flex flex-col gap-4">
      <Section title="MCP servers" hint="grants bind one agent to one tool — nothing unrestricted">
        <div className="flex flex-wrap gap-2">
          <input aria-label="Server name" placeholder="name" value={srv.name} onChange={(e) => setSrv({ ...srv, name: e.target.value })} />
          <input aria-label="Server endpoint" placeholder="https://…" value={srv.endpoint} onChange={(e) => setSrv({ ...srv, endpoint: e.target.value })} />
          <TvButton variant="secondary" size="sm" onClick={() => void act("Server registered", { action: "register-server", ...srv })}>Register</TvButton>
        </div>
        <div className="flex flex-wrap gap-2">
          <input aria-label="Grant server ID" placeholder="server id" value={grant.serverId} onChange={(e) => setGrant({ ...grant, serverId: e.target.value })} />
          <input aria-label="Grant agent" placeholder="ORIN" value={grant.agent} onChange={(e) => setGrant({ ...grant, agent: e.target.value })} />
          <input aria-label="Grant tool" placeholder="gis.geocode" value={grant.tool} onChange={(e) => setGrant({ ...grant, tool: e.target.value })} />
          <TvButton variant="secondary" size="sm" onClick={() => void act("Tool granted", { action: "grant-tool", ...grant })}>Grant tool</TvButton>
        </div>
        <Rows
          empty="No MCP servers registered."
          rows={(data?.mcpServers ?? []).map((s): [string, string] => [s.name, `${s.status} · ${s.grants.length} grants`])}
        />
      </Section>
      <Section title="A2A remote agents" hint="card-validated, task-scoped, results never trusted blindly">
        <div className="flex flex-wrap gap-2">
          <input aria-label="Agent name" placeholder="name" value={a2a.name} onChange={(e) => setA2a({ ...a2a, name: e.target.value })} />
          <input aria-label="Agent card URL" placeholder="https://…/agent-card.json" value={a2a.cardUrl} onChange={(e) => setA2a({ ...a2a, cardUrl: e.target.value })} />
          <TvButton variant="secondary" size="sm" onClick={() => void act("Agent registered", { action: "register-agent", ...a2a })}>Register</TvButton>
        </div>
        <Rows
          empty="No remote agents registered."
          rows={(data?.a2aAgents ?? []).map((a): [string, string] => [a.name, a.status.toLowerCase()])}
        />
      </Section>
    </div>
  );
}

/* ---------------------------------- audit ---------------------------------- */

function AuditTab() {
  const { push } = useToast();
  const [rows, setRows] = useState<AuditRow[]>([]);

  useEffect(() => {
    void (async () => {
      try {
        const body = await api<{ audit: AuditRow[] }>("/api/integrations/audit");
        setRows(body.audit);
      } catch (error) {
        push({ title: "Audit unavailable", description: error instanceof Error ? error.message : "load failed", tone: "danger" });
      }
    })();
  }, [push]);

  return (
    <Section title="Integration audit" hint="every registration, test, grant, revocation and approval">
      <div className="flex flex-col gap-1.5">
        {rows.slice(0, 60).map((a) => (
          <div key={a.id} className="flex flex-wrap items-baseline justify-between gap-2 border-b border-line/60 pb-1.5">
            <span className="tvy-mono-s text-ink">{a.action} · {a.actor.slice(0, 24)}</span>
            <span className="tvy-micro text-ink-3">{a.createdAt}</span>
          </div>
        ))}
        {!rows.length ? <EmptyState title="No audit entries" description="Fabric actions are recorded here." /> : null}
      </div>
    </Section>
  );
}

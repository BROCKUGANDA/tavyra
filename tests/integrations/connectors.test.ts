import "../integrations/setup";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { createServer, type Server } from "node:http";
import type { AddressInfo } from "node:net";
import { db } from "@/lib/db";
import { ConnectorError } from "@/lib/integrations/sdk";
import { RestConnector } from "@/lib/integrations/rest-connector";
import { SyntheticItsmConnector, resetSyntheticStore } from "@/lib/integrations/synthetic-itsm";
import { approveReceipt, executeGoverned, tenantForAccount } from "@/lib/integrations";

let server: Server;
let base = "";

beforeAll(async () => {
  server = createServer((req, res) => {
    if (req.url === "/auth-fail") {
      res.writeHead(401, { "content-type": "application/json" });
      res.end(JSON.stringify({ error: "bad key" }));
      return;
    }
    if (req.url === "/rate-limited") {
      res.writeHead(429, { "content-type": "application/json" });
      res.end(JSON.stringify({ error: "slow down" }));
      return;
    }
    if (req.url === "/slow") {
      // Exception: this fixture must respond on the real platform clock — the
      // client abort under test only triggers against genuine elapsed time.
      setTimeout(() => {
        res.writeHead(200, { "content-type": "application/json" });
        res.end(JSON.stringify({ ok: true }));
      }, 1500);
      return;
    }
    if (req.url === "/html") {
      res.writeHead(200, { "content-type": "text/html" });
      res.end("<html></html>");
      return;
    }
    if (req.url === "/health") {
      res.writeHead(200, { "content-type": "application/json" });
      res.end(JSON.stringify({ status: "up" }));
      return;
    }
    res.writeHead(200, { "content-type": "application/json" });
    res.end(JSON.stringify({ id: "ext-1", ok: true }));
  });
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
});

afterAll(async () => {
  await new Promise<void>((resolve) => server.close(() => resolve()));
});

function loopbackOptions(overrides: Record<string, unknown> = {}) {
  return { allowLoopbackForTests: true, ...overrides };
}

describe("connector contracts", () => {
  it("classifies invalid credentials as non-retryable auth failures", async () => {
    const connector = new RestConnector();
    connector.configure({ baseUrl: base, healthPath: "/auth-fail", ...loopbackOptions() }, { auth_type: "api-key", api_key: "bad" });
    await expect(connector.testConnection()).rejects.toMatchObject({ kind: "auth", retryable: false });
  });

  it("classifies rate limits as retryable", async () => {
    const connector = new RestConnector();
    connector.configure({ baseUrl: base, healthPath: "/rate-limited", ...loopbackOptions() }, { auth_type: "none" });
    try {
      await connector.testConnection();
      expect.unreachable();
    } catch (error) {
      expect(error).toBeInstanceOf(ConnectorError);
      expect((error as ConnectorError).kind).toBe("rate_limit");
      expect((error as ConnectorError).retryable).toBe(true);
    }
  });

  it("times out slow providers", async () => {
    const connector = new RestConnector();
    connector.configure({ baseUrl: base, healthPath: "/slow", timeoutMs: 200, ...loopbackOptions() }, { auth_type: "none" });
    await expect(connector.testConnection()).rejects.toMatchObject({ kind: "timeout" });
  }, 10000);

  it("rejects malformed content types", async () => {
    const connector = new RestConnector();
    connector.configure({ baseUrl: base, healthPath: "/html", ...loopbackOptions() }, { auth_type: "none" });
    await expect(connector.testConnection()).rejects.toMatchObject({ kind: "malformed" });
  });

  it("reports accepted — never executed — on provider 2xx", async () => {
    const connector = new RestConnector();
    connector.configure({ baseUrl: base, ...loopbackOptions() }, { auth_type: "none" });
    const result = await connector.executeCommand({
      command: "rest.execute", idempotencyKey: "idem-x", tenantId: "t", actorId: "a",
      payload: { path: "/orders", body: { title: "hi" } },
    });
    expect(result.status).toBe("accepted");
    expect(result.detail).toMatch(/execution to be confirmed/i);
  });
});

describe("synthetic ITSM demo connector", () => {
  it("creates and tracks work orders with normalized statuses", async () => {
    resetSyntheticStore("tenant-syn");
    const connector = new SyntheticItsmConnector();
    connector.configure({}, {});
    const created = await connector.executeCommand({
      command: "itsm.create", idempotencyKey: "s1", tenantId: "tenant-syn", actorId: "a", payload: { title: "Pothole on 5th" },
    });
    expect(created.status).toBe("executed");
    expect(created.detail).toMatch(/no external system/i);
    const records = await connector.fetchResource("status", { tenantId: "tenant-syn" });
    expect(records[0]).toMatchObject({ kind: "WorkOrder", tavyraStatus: "SUBMITTED" });
  });

  it("refuses real base URLs", async () => {
    const connector = new SyntheticItsmConnector();
    connector.configure({ baseUrl: "https://itsm.example.com" }, {});
    await expect(connector.testConnection()).rejects.toThrow(/real base URLs/);
  });
});

describe("governed execution", () => {
  async function seedSynthetic(tenantId: string) {
    const row = await db.integrationConnector.upsert({
      where: { tenantId_connectorId: { tenantId, connectorId: "itsm.synthetic-municipal" } },
      create: { connectorId: "itsm.synthetic-municipal", tenantId, name: "Synthetic", vendor: "test", category: "case-management", synthetic: true },
      update: {},
    });
    return row.id;
  }

  it("holds consequential commands until human approval, then executes", async () => {
    const rowId = await seedSynthetic("tenant-gov");
    resetSyntheticStore("tenant-gov");
    const created = await executeGoverned({
      connectorRowId: rowId, agent: "ATLAS", tool: "itsm.create", command: "itsm.create",
      payload: { title: "Culvert" }, actorId: "op-1", idempotencyKey: "gov-create-1",
    }, "tenant-gov");
    const held = await executeGoverned({
      connectorRowId: rowId, agent: "ATLAS", tool: "itsm.assign", command: "itsm.assign",
      payload: {}, actorId: "op-1", idempotencyKey: "gov-1",
    }, "tenant-gov");
    expect(held.status).toBe("submitted");
    // Held receipts carry no execution yet — approve with the real payload.
    const approved = await approveReceipt(held.id, "cmd-1", { id: created.externalRef ?? "SYN-0001", assignee: "Crew 7" }, "tenant-gov");
    expect(["accepted", "executed"]).toContain(approved.status);
    expect(approved.approvedBy).toBe("cmd-1");
  });

  it("is idempotent on the idempotency key", async () => {
    const rowId = await seedSynthetic("tenant-idem");
    const first = await executeGoverned({
      connectorRowId: rowId, agent: "ATLAS", tool: "itsm.create", command: "itsm.create",
      payload: { title: "Drain" }, actorId: "op-1", idempotencyKey: "idem-dedupe-1",
    }, "tenant-idem");
    const second = await executeGoverned({
      connectorRowId: rowId, agent: "ATLAS", tool: "itsm.create", command: "itsm.create",
      payload: { title: "Drain" }, actorId: "op-1", idempotencyKey: "idem-dedupe-1",
    }, "tenant-idem");
    expect(second.id).toBe(first.id);
  });

  it("deduplicates concurrent executions before connector side effects", async () => {
    const tenantId = `tenant-race-${Date.now()}`;
    const rowId = await seedSynthetic(tenantId);
    resetSyntheticStore(tenantId);
    const executeCommand = vi.spyOn(SyntheticItsmConnector.prototype, "executeCommand");
    const input = {
      connectorRowId: rowId, agent: "ATLAS", tool: "itsm.create", command: "itsm.create",
      payload: { title: "One order" }, actorId: "op-race", idempotencyKey: `race-${tenantId}`,
    };

    try {
      const [first, second] = await Promise.all([
        executeGoverned(input, tenantId),
        executeGoverned(input, tenantId),
      ]);
      expect(second.id).toBe(first.id);
      expect(executeCommand).toHaveBeenCalledTimes(1);
    } finally {
      executeCommand.mockRestore();
    }
  });

  it("scopes identical idempotency keys to separate tenants", async () => {
    const tenantA = `tenant-a-${Date.now()}`;
    const tenantB = `tenant-b-${Date.now()}`;
    const [rowA, rowB] = await Promise.all([seedSynthetic(tenantA), seedSynthetic(tenantB)]);
    const input = (connectorRowId: string) => ({
      connectorRowId, agent: "ATLAS", tool: "itsm.create", command: "itsm.create",
      payload: { title: "Tenant-specific work" }, actorId: "op-shared", idempotencyKey: "same-client-key",
    });

    const [receiptA, receiptB] = await Promise.all([
      executeGoverned(input(rowA), tenantA),
      executeGoverned(input(rowB), tenantB),
    ]);
    expect(receiptA.id).not.toBe(receiptB.id);
    expect(receiptA.tenantId).toBe(tenantA);
    expect(receiptB.tenantId).toBe(tenantB);
  });

  it("claims a held receipt once under concurrent approval", async () => {
    const tenantId = `tenant-approve-race-${Date.now()}`;
    const rowId = await seedSynthetic(tenantId);
    resetSyntheticStore(tenantId);
    const created = await executeGoverned({
      connectorRowId: rowId, agent: "ATLAS", tool: "itsm.create", command: "itsm.create",
      payload: { title: "Approval race" }, actorId: "op-race", idempotencyKey: `create-${tenantId}`,
    }, tenantId);
    const held = await executeGoverned({
      connectorRowId: rowId, agent: "ATLAS", tool: "itsm.assign", command: "itsm.assign",
      payload: {}, actorId: "op-race", idempotencyKey: `assign-${tenantId}`,
    }, tenantId);
    const executeCommand = vi.spyOn(SyntheticItsmConnector.prototype, "executeCommand");

    try {
      const approvals = await Promise.allSettled([
        approveReceipt(held.id, "approver-race", { id: created.externalRef, assignee: "Crew" }, tenantId),
        approveReceipt(held.id, "approver-race", { id: created.externalRef, assignee: "Crew" }, tenantId),
      ]);
      expect(approvals.filter((result) => result.status === "fulfilled")).toHaveLength(1);
      expect(executeCommand).toHaveBeenCalledTimes(1);
    } finally {
      executeCommand.mockRestore();
    }
  });

  it("refuses cross-tenant execution", async () => {
    const rowId = await seedSynthetic("tenant-a");
    await expect(executeGoverned({
      connectorRowId: rowId, agent: "ATLAS", tool: "itsm.create", command: "itsm.create",
      payload: { title: "X" }, actorId: "op-1", idempotencyKey: "x-1",
    }, "tenant-b")).rejects.toThrow(/different tenant/);
  });

  it("derives tenant slugs from org names", () => {
    expect(tenantForAccount("City Works Cell")).toBe("org-city-works-cell");
    expect(tenantForAccount(null)).toBe("tavyra-default");
  });
});

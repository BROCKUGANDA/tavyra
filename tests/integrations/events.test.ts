import "../integrations/setup";
import { randomUUID } from "node:crypto";
import { describe, expect, it } from "vitest";
import { db } from "@/lib/db";
import { publishEvent, EVENT_CATALOGUE, KNOWN_EVENT_TYPES, asyncApiDocument } from "@/lib/integrations/events";

describe("event envelope and catalogue", () => {
  it("covers every specified family", () => {
    expect(Object.keys(EVENT_CATALOGUE).sort()).toEqual(
      ["actions", "agents", "blockchain", "cases", "evidence", "integrations", "reports", "resolution"].sort(),
    );
    expect(KNOWN_EVENT_TYPES.has("case.status_changed")).toBe(true);
    expect(KNOWN_EVENT_TYPES.has("external.command_failed")).toBe(true);
  });

  it("publishes idempotently on event_id", async () => {
    const first = await publishEvent({
      eventType: "case.created",
      source: "tavyra.test",
      subject: "case:test-1",
      actor: { type: "system", id: "test" },
    });
    const second = await publishEvent({
      eventType: "case.created",
      source: "tavyra.test",
      subject: "case:test-1",
      actor: { type: "system", id: "test" },
      eventId: first.eventId,
    });
    expect(second.id).toBe(first.id);
  });

  it("collapses concurrent publications with the same event id", async () => {
    const eventId = `evt-race-${randomUUID()}`;
    const input = {
      eventType: "case.created",
      source: "tavyra.test",
      subject: "case:race",
      actor: { type: "system" as const, id: "test" },
      eventId,
    };
    const [first, second] = await Promise.all([publishEvent(input), publishEvent(input)]);
    expect(second.id).toBe(first.id);
    expect(await db.integrationEvent.count({ where: { eventId } })).toBe(1);
  });

  it("does not return another tenant's event on an event id collision", async () => {
    const eventId = `evt-tenant-${randomUUID()}`;
    const first = await publishEvent({
      eventType: "case.created", source: "tavyra.test", tenantId: "tenant-a", subject: "private-case",
      actor: { type: "system", id: "test" }, eventId,
    });
    await expect(publishEvent({
      eventType: "case.created", source: "tavyra.test", tenantId: "tenant-b", subject: "other-case",
      actor: { type: "system", id: "test" }, eventId,
    })).rejects.toThrow(/another tenant/);
    expect(first.tenantId).toBe("tenant-a");
  });

  it("rejects unknown event types", async () => {
    await expect(
      publishEvent({ eventType: "nope.made_up", source: "tavyra.test", subject: "x", actor: { type: "system", id: "t" } }),
    ).rejects.toThrow(/Unknown event type/);
  });

  it("refuses credential-shaped payloads", async () => {
    await expect(
      publishEvent({
        eventType: "case.created",
        source: "tavyra.test",
        subject: "x",
        actor: { type: "system", id: "t" },
        data: { apiKey: "k-live" },
      }),
    ).rejects.toThrow(/credential/i);
    await expect(
      publishEvent({
        eventType: "case.created",
        source: "tavyra.test",
        subject: "x",
        actor: { type: "system", id: "t" },
        data: { nested: [{ authorization: "Bearer secret" }] },
      }),
    ).rejects.toThrow(/credential/i);
  });

  it("generates an AsyncAPI document from the same catalogue", () => {
    const doc = asyncApiDocument({ title: "Tavyra Fabric", version: "1.0.0" });
    expect(doc.channels["tavyra/cases/case.created"]).toBeDefined();
    expect(Object.keys(doc.channels).length).toBeGreaterThan(40);
  });
});

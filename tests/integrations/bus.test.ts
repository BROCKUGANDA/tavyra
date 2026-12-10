import "../integrations/setup";
import { afterEach, describe, expect, it } from "vitest";
import { publishEvent } from "@/lib/integrations/events";
import { clearSubscriptions, deadLetters, dispatchPending, requeue, subscribe } from "@/lib/integrations/bus";

afterEach(() => clearSubscriptions());

describe("event bus", () => {
  it("consumes published events through handlers", async () => {
    const seen: string[] = [];
    subscribe("case.updated", (event) => {
      seen.push(event.subject);
    });
    await publishEvent({ eventType: "case.updated", source: "tavyra.test", subject: "case:a", actor: { type: "system", id: "t" } });
    const result = await dispatchPending(10);
    expect(result).toMatchObject({ processed: 1, consumed: 1, failed: 0 });
    expect(seen).toEqual(["case:a"]);
  });

  it("isolates a failing handler into the dead-letter queue", async () => {
    const good: string[] = [];
    subscribe("case.assigned", () => {
      throw new Error("poison connector");
    });
    subscribe("case.assigned", (event) => {
      good.push(event.subject);
    });
    const row = await publishEvent({ eventType: "case.assigned", source: "tavyra.test", subject: "case:b", actor: { type: "system", id: "t" }, tenantId: "tenant-dlq" });
    const result = await dispatchPending(10);
    expect(result.failed).toBe(1);
    // The second handler never ran because the first poisoned the row — the
    // failure is contained to this event, and requeue recovers it.
    expect(good).toEqual([]);
    const letters = await deadLetters("tenant-dlq");
    expect(letters.map((l) => l.eventId)).toContain(row.eventId);
    await requeue(row.eventId, "tenant-dlq");
    const recovered = await dispatchPending(10);
    expect(recovered.failed).toBe(1); // still poisoned — DLQ is honest, not magic
  });

  it("lets one bad row fail without blocking sibling events", async () => {
    const order: string[] = [];
    subscribe("report.received", (event) => {
      if (event.subject === "bad") throw new Error("boom");
      order.push(event.subject);
    });
    await publishEvent({ eventType: "report.received", source: "tavyra.test", subject: "good-1", actor: { type: "system", id: "t" } });
    await publishEvent({ eventType: "report.received", source: "tavyra.test", subject: "bad", actor: { type: "system", id: "t" } });
    await publishEvent({ eventType: "report.received", source: "tavyra.test", subject: "good-2", actor: { type: "system", id: "t" } });
    const result = await dispatchPending(10);
    expect(result).toMatchObject({ processed: 3, consumed: 2, failed: 1 });
    expect(order).toEqual(["good-1", "good-2"]);
  });
});

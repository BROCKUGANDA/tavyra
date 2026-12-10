import { describe, expect, it } from "vitest";
import { chainEvents, verifyEventChain, type StoredEvent } from "../src/lib/case-events";

function storedEvents(): StoredEvent[] {
  return chainEvents("case-1", [
    { actor: "SERA", action: "Received", tool: "intake.receive", detail: "first" },
    { actor: "ORIN", action: "Classified", tool: "incident.classify", detail: "second" },
    { actor: "VERA", action: "Verified", tool: "resolution.verify", detail: "third" },
  ]).map((event, index) => ({ ...event, sequence: index + 1 }));
}
describe("case event hash chain", () => {
  it("rejects an empty chain", () => {
    expect(verifyEventChain([]).valid).toBe(false);
  });

  it("verifies an intact sequence", () => {
    expect(verifyEventChain(storedEvents())).toEqual({ valid: true });
  });

  it("detects changed event content", () => {
    const events = storedEvents();
    events[1] = { ...events[1], detail: "tampered" };
    expect(verifyEventChain(events)).toEqual({ valid: false, brokenSequence: 2 });
  });

  it("detects reordered events", () => {
    const events = storedEvents();
    events[1] = { ...events[2], sequence: 2 };
    events[2] = { ...events[0], sequence: 3 };
    expect(verifyEventChain(events).valid).toBe(false);
  });
});

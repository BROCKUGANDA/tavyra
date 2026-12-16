import { describe, expect, it } from "vitest";
import { buildLiveRelayDataset, type GeoCaseRow } from "@/lib/relay-dataset";

function row(overrides: Partial<GeoCaseRow> & Pick<GeoCaseRow, "id">): GeoCaseRow {
  return {
    ref: `TAV-2026-${overrides.id}`,
    title: `Case ${overrides.id}`,
    category: "Flooding",
    stage: "queued",
    priority: "routine",
    riskScore: 50,
    latitude: 0.32,
    longitude: 32.63,
    ...overrides,
  };
}

describe("buildLiveRelayDataset", () => {
  it("maps lifecycle stages to relay node kinds and clamps weights", () => {
    const dataset = buildLiveRelayDataset([
      row({ id: "1", stage: "resolved", riskScore: 140, latitude: 1.5, longitude: 2.5 }),
      row({ id: "2", stage: "executed", riskScore: 0 }),
      row({ id: "3", stage: "approved", riskScore: -20 }),
      row({ id: "4", stage: "evidence-review", riskScore: 55 }),
    ]);
    expect(dataset.source).toBe("live");
    expect(dataset.label).toBe("LIVE CASE REGISTRY");
    expect(typeof dataset.generatedAt).toBe("string");
    const kinds = Object.fromEntries(dataset.nodes.map((n) => [n.id, n.kind]));
    expect(kinds).toEqual({
      "case-1": "resolved",
      "case-2": "verified",
      "case-3": "verified",
      "case-4": "incident",
    });
    expect(dataset.nodes.find((n) => n.id === "case-1")?.weight).toBe(1);
    expect(dataset.nodes.find((n) => n.id === "case-2")?.weight).toBe(0.1);
    expect(dataset.nodes.find((n) => n.id === "case-1")?.lat).toBe(1.5);
    expect(dataset.nodes.find((n) => n.id === "case-1")?.lon).toBe(2.5);
  });

  it("truncates labels to 80 characters", () => {
    const dataset = buildLiveRelayDataset([row({ id: "long", title: "x".repeat(200) })]);
    expect(dataset.nodes[0].label).toHaveLength(80);
  });

  it("links consecutive cases sharing a category and caps total links at 40", () => {
    const cases = [
      row({ id: "1", category: "Flooding" }),
      row({ id: "2", category: "Water" }),
      row({ id: "3", category: "Flooding" }),
      row({ id: "4", category: "Flooding" }),
    ];
    const dataset = buildLiveRelayDataset(cases);
    expect(dataset.links).toEqual([
      { id: "link-case-1-case-3", from: "case-1", to: "case-3", kind: "evidence" },
      { id: "link-case-3-case-4", from: "case-3", to: "case-4", kind: "evidence" },
    ]);

    const many: GeoCaseRow[] = Array.from({ length: 60 }, (_, i) => row({ id: String(i) }));
    expect(buildLiveRelayDataset(many).links).toHaveLength(40);
  });

  it("returns an empty live dataset for an empty registry (no fabricated nodes)", () => {
    const dataset = buildLiveRelayDataset([]);
    expect(dataset.nodes).toEqual([]);
    expect(dataset.links).toEqual([]);
    expect(dataset.source).toBe("live");
  });
});

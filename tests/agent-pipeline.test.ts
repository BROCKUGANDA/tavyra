import { describe, expect, it } from "vitest";
import { classifyRisk, detectScript, normalizeText, redactPersonalData, runIntakeAgent } from "../src/lib/agent-pipeline";

const input = {
  title: "Flooded access road",
  category: "Flooding",
  location: "Nakawa",
  channel: "Resident app",
  description: "Water covers the road.",
  privacyProtected: true,
};

describe("deterministic intake agent", () => {
  it("normalizes Unicode, control characters and whitespace", () => {
    const result = normalizeText("  Ｆlood\t road\n\n  access\u0000  ");
    expect(result.value).toBe("Flood road\naccess");
    expect(result.changes).toBe(1);
  });

  it("redacts contact details while preserving ordinary numbers", () => {
    const result = redactPersonalData("Email person@example.org or +256 700 000 000. Ward 42 remains.");
    expect(result.value).toContain("[email redacted]");
    expect(result.value).toContain("[phone redacted]");
    expect(result.value).toContain("Ward 42");
    expect(result.redactions).toBe(2);
  });

  it("assigns transparent urgency from risk signals", () => {
    const result = classifyRisk({ title: "Injured resident trapped after fire", description: "Immediate danger", category: "Public safety" });
    expect(result.priority).toBe("critical");
    expect(result.riskScore).toBeGreaterThanOrEqual(70);
    expect(result.reasons).toContain("risk to life or injury");
  });

  it("detects non-Latin scripts without claiming a language model", () => {
    expect(detectScript("بلاغ عن فيضان")).toBe("Arabic");
    expect(detectScript("Flood report")).toBe("Latin");
  });

  it("produces deterministic checksums and records privacy work", () => {
    const first = runIntakeAgent({ ...input, description: "Contact person@example.org" });
    const second = runIntakeAgent({ ...input, description: "Contact person@example.org" });
    expect(first.checksum).toBe(second.checksum);
    expect(first.checksum).toMatch(/^[a-f0-9]{64}$/);
    expect(first.description).not.toContain("person@example.org");
    expect(first.redactions).toBe(1);
  });
});

import { describe, expect, it } from "vitest";
import {
  agingBucket, computeSlaDueAt, computeSlaState, detectLanguage, detectSentiment, deterministicClarifyingQuestions,
  normalizeTag, redactPersonalDataDetailed, sanitizeTags, suggestCategory, textSimilarity,
} from "../src/lib/relay-intel";
import { runIntakeAgent } from "../src/lib/agent-pipeline";

describe("relay intelligence — deterministic helpers", () => {
  it("detects supported languages from vocabulary and script", () => {
    expect(detectLanguage("La route est inondée après la pluie dans le quartier").code).toBe("fr");
    expect(detectLanguage("Barabara imejaa maji na watu wengi mtaa").code).toBe("sw");
    expect(detectLanguage("بلاغ عن فيضان في الطريق").code).toBe("ar");
    expect(detectLanguage("The road is flooded after the storm").code).toBe("en");
  });

  it("classifies sentiment into calm, concerned and distressed", () => {
    expect(detectSentiment("A waste bin is overflowing near the market.").label).toBe("concerned");
    expect(detectSentiment("An injured person is trapped after the fire.").label).toBe("distressed");
    expect(detectSentiment("All good here today.").label).toBe("calm");
  });

  it("suggests a category with alternatives", () => {
    const flooded = suggestCategory("Flooded access road with storm water");
    expect(flooded.category).toBe("Flooding");
    expect(flooded.confidence).toBeGreaterThan(0.5);
    const light = suggestCategory("Street light broken on the dark road");
    expect(["Lighting", "Infrastructure"]).toContain(light.category);
    expect(suggestCategory("Something unusual happened", "Waste")).toMatchObject({ category: "Waste", confidence: 0.35 });
  });

  it("redacts emails, phone numbers and labelled identifiers while preserving short numbers", () => {
    const result = redactPersonalDataDetailed("Email a@b.org, phone +256 700 111 222, NIN: AB1234567, Ward 42.");
    expect({ email: result.email, phone: result.phone, identifier: result.identifier, total: result.total }).toEqual({ email: 1, phone: 1, identifier: 1, total: 3 });
    expect(result.value).toContain("[email redacted]");
    expect(result.value).toContain("[phone redacted]");
    expect(result.value).toContain("[identifier redacted]");
    expect(result.value).toContain("Ward 42");
  });

  it("scores text similarity and normalizes tags", () => {
    expect(textSimilarity("Flooded access road after storm", "Flooded access road after storm")).toBe(1);
    expect(textSimilarity("Flooded access road", "Broken street lamp at intersection")).toBeLessThan(0.2);
    expect(normalizeTag("  Repeat Issue! ")).toBe("repeat-issue");
    expect(normalizeTag("x")).toBeNull();
    expect(sanitizeTags(["Drainage", "drainage", "ward 3", "!!"])).toEqual(["drainage", "ward-3"]);
  });

  it("computes SLA due dates and states", () => {
    const created = new Date("2026-12-16T08:00:00.000Z");
    const criticalFlood = computeSlaDueAt(created, "Flooding", "critical");
    expect(criticalFlood.toISOString()).toBe("2026-12-16T11:00:00.000Z");
    expect(computeSlaState({ stage: "evidence-review", dueAt: criticalFlood }, new Date("2026-12-16T12:00:00.000Z")).state).toBe("overdue");
    expect(computeSlaState({ stage: "evidence-review", dueAt: criticalFlood }, new Date("2026-12-16T10:30:00.000Z")).state).toBe("due_soon");
    expect(computeSlaState({ stage: "evidence-review", dueAt: criticalFlood }, created).state).toBe("on_track");
    expect(computeSlaState({ stage: "resolved", dueAt: criticalFlood, executedAt: new Date("2026-12-16T10:00:00.000Z") }, new Date("2026-12-17T00:00:00.000Z")).state).toBe("met");
    expect(computeSlaState({ stage: "resolved", dueAt: criticalFlood, executedAt: new Date("2026-12-16T13:00:00.000Z") }, new Date("2026-12-17T00:00:00.000Z")).state).toBe("breached");
  });

  it("asks deterministic clarification questions for sparse reports", () => {
    const questions = deterministicClarifyingQuestions({ location: "", description: "short", category: "" });
    expect(questions.length).toBe(3);
    expect(deterministicClarifyingQuestions({ location: "Nakawa", description: "A detailed description of the flooded road and blocked drain near the market.", category: "Flooding" })).toEqual([]);
  });

  it("buckets case age for aging analytics", () => {
    const now = new Date("2026-12-16T12:00:00.000Z");
    expect(agingBucket(new Date("2026-12-16T06:00:00.000Z"), now)).toBe("0–1 day");
    expect(agingBucket(new Date("2026-12-14T12:00:00.000Z"), now)).toBe("1–3 days");
    expect(agingBucket(new Date("2026-12-10T12:00:00.000Z"), now)).toBe("3–7 days");
    expect(agingBucket(new Date("2026-12-01T12:00:00.000Z"), now)).toBe("7+ days");
  });

  it("enriches the intake agent with language, sentiment, category and risk breakdown", () => {
    const result = runIntakeAgent({
      title: "Fire near the school",
      category: "Public safety",
      location: "Nakawa",
      channel: "Resident app",
      description: "An injured person is trapped and smoke is rising.",
      privacyProtected: true,
    });
    expect(result.language.code).toBe("en");
    expect(result.sentiment.label).toBe("distressed");
    expect(result.riskScore).toBe(100);
    expect(result.riskBreakdown.length).toBeGreaterThan(0);
    expect(result.suggestedCategory.category).toBeTruthy();
    expect(result.redactionBreakdown.total).toBe(result.redactions);
  });
});

import { describe, expect, it } from "vitest";
import { runIntakeAgent, type CaseAgentInput } from "../src/lib/agent-pipeline";

/**
 * Internal validation benchmark for the deterministic intake agent.
 *
 * This labelled SYNTHETIC corpus measures three properties the championship
 * asks entrants to evidence: priority classification accuracy, privacy
 * redaction (no planted email/phone survives), and latency. It is NOT field
 * impact data — see docs/CHAMPIONSHIP_AUDIT.md for the honest distinction
 * between measured-internal, estimated and field-validated numbers.
 */

interface LabelledCase {
  input: CaseAgentInput;
  expectedPriority: "routine" | "elevated" | "critical";
  plantedPii?: string[];
}

const base = { location: "Test district", channel: "Resident app", privacyProtected: true };

const CORPUS: LabelledCase[] = [
  { input: { ...base, title: "Gas leak and fire near the market", category: "Safety", description: "Strong smell of gas, a fire is spreading and this is urgent. Call +256 700 111 222." }, expectedPriority: "critical", plantedPii: ["+256 700 111 222"] },
  { input: { ...base, title: "Several people injured in road collapse", category: "Infrastructure", description: "Part of the road collapsed and residents were injured. Reporter: amina@example.org" }, expectedPriority: "critical", plantedPii: ["amina@example.org"] },
  { input: { ...base, title: "Trapped residents after building collapse", category: "Safety", description: "People are trapped inside a collapsed building. Urgent rescue needed, contact rescue.ops@example.org or +256 701 222 333." }, expectedPriority: "critical", plantedPii: ["rescue.ops@example.org", "+256 701 222 333"] },
  { input: { ...base, title: "Fire alarm triggered at depot", category: "Safety", description: "A fire alarm triggered; no flames visible yet." }, expectedPriority: "elevated" },
  { input: { ...base, title: "Flooded access road after storm", category: "Flooding", description: "Water covers the only access road. Contact field.team@example.org" }, expectedPriority: "elevated", plantedPii: ["field.team@example.org"] },
  { input: { ...base, title: "Violence reported near community hall", category: "Security", description: "A fight involving a weapon was reported outside the hall." }, expectedPriority: "elevated" },
  { input: { ...base, title: "Worker injured at construction site", category: "Construction", description: "A worker was injured and needs medical attention." }, expectedPriority: "elevated" },
  { input: { ...base, title: "Storm damage to market roofs", category: "Infrastructure", description: "Storm damage tore roofing sheets across three market stalls." }, expectedPriority: "elevated" },
  { input: { ...base, title: "Streetlight out on Palm Avenue", category: "Lighting", description: "The streetlight at the corner has been out for three nights." }, expectedPriority: "routine" },
  { input: { ...base, title: "Overflowing bins near school gate", category: "Sanitation", description: "Bins are overflowing and litter is spreading. Report by parent@example.org" }, expectedPriority: "routine", plantedPii: ["parent@example.org"] },
  { input: { ...base, title: "Pothole widening on Kataza Road", category: "Roads", description: "A pothole near the junction is getting deeper each week. Phone +256 702 333 444." }, expectedPriority: "routine", plantedPii: ["+256 702 333 444"] },
  { input: { ...base, title: "Noise complaint after 22:00", category: "Community", description: "Loud music from a venue close to homes for the third night." }, expectedPriority: "routine" },
  // Multilingual lexicon: Arabic flood (35) + explicit urgency (25) = elevated.
  { input: { ...base, title: "فيضان يغمر الطريق الرئيسي", category: "فيضانات", description: "المياه تغطي الطريق بالكامل والوضع عاجل" }, expectedPriority: "elevated" },
  // French: incendie (45) + blessés (50) = critical.
  { input: { ...base, title: "Incendie dans un entrepôt, blessés signalés", category: "Sécurité", description: "Un incendie s'est déclaré et plusieurs personnes sont blessées. Contactez secours@example.org" }, expectedPriority: "critical", plantedPii: ["secours@example.org"] },
];

describe("intake agent validation benchmark (synthetic, labelled)", () => {
  it("classifies priority correctly across the labelled corpus", () => {
    let correct = 0;
    for (const testCase of CORPUS) {
      const result = runIntakeAgent(testCase.input);
      if (result.priority === testCase.expectedPriority) correct += 1;
      else throw new Error(`"${testCase.input.title}": expected ${testCase.expectedPriority}, got ${result.priority} (score ${result.riskScore})`);
      expect(result.riskScore).toBeGreaterThanOrEqual(0);
      expect(result.riskScore).toBeLessThanOrEqual(100);
      expect(result.checksum).toMatch(/^[a-f0-9]{64}$/);
    }
    // Accuracy reported for the championship evidence pack: 14/14 on this corpus.
    expect(correct).toBe(CORPUS.length);
  });

  it("never lets planted email/phone values survive into the stored record", () => {
    for (const testCase of CORPUS) {
      if (!testCase.plantedPii) continue;
      const result = runIntakeAgent(testCase.input);
      const stored = `${result.title} ${result.description} ${result.location}`;
      for (const planted of testCase.plantedPii) {
        expect(stored).not.toContain(planted);
      }
      expect(result.redactions).toBeGreaterThanOrEqual(testCase.plantedPii.length);
      expect(stored).toContain("redacted");
    }
  });

  it("detects non-Latin script and classifies Arabic urgency via the Arabic lexicon", () => {
    const result = runIntakeAgent({
      ...base,
      title: "انقطاع المياه في الحي",
      category: "رسائل المجتمع",
      description: "لا توجد مياه منذ الصباح",
    });
    expect(result.script).toBe("Arabic");
    // The water-outage report carries no urgency terms in any lexicon.
    expect(result.priority).toBe("routine");
  });

  it("runs fast enough for live intake (200 corpus passes under 2s)", () => {
    const started = performance.now();
    for (let i = 0; i < 200; i += 1) {
      for (const testCase of CORPUS) runIntakeAgent(testCase.input);
    }
    expect(performance.now() - started).toBeLessThan(2_000);
  });
});

import { describe, expect, it } from "vitest";
import { POLICY_CATALOG, evaluatePolicy, simulatePolicy } from "../src/lib/policy-engine";

describe("TAVYRA policy engine", () => {
  it("allows registered actions for permitted roles and flags human gates", () => {
    const assign = evaluatePolicy("case.assign", "operator");
    expect(assign).toMatchObject({ allowed: true, requiresApproval: false, policyId: "policy.case.assign.v1" });
    const execute = evaluatePolicy("workorder.execute", "operator");
    expect(execute).toMatchObject({ allowed: true, requiresApproval: true, risk: "consequential" });
    expect(evaluatePolicy("case.export", "analyst").allowed).toBe(true);
  });

  it("denies actions when the role lacks permission", () => {
    const result = evaluatePolicy("case.delete", "operator");
    expect(result.allowed).toBe(false);
    expect(result.reason).toContain("operator");
    expect(evaluatePolicy("webhook.retry", "analyst").allowed).toBe(false);
  });

  it("fails closed for unknown actions", () => {
    const result = simulatePolicy("case.magic", "admin");
    expect(result.allowed).toBe(false);
    expect(result.requiresApproval).toBe(true);
    expect(result.policyId).toBeNull();
    expect(result.reason).toContain("fails closed");
  });

  it("has a unique policy id per catalog entry", () => {
    const ids = POLICY_CATALOG.map((policy) => policy.id);
    expect(new Set(ids).size).toBe(ids.length);
  });
});

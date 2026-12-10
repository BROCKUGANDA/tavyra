import "../integrations/setup";
import { describe, expect, it } from "vitest";
import { AGENT_TOOL_ALLOWLIST, authorizeToolInvocation, FABRIC_AGENTS } from "@/lib/integrations/policy";

describe("agent tool governance", () => {
  it("permits every allowlisted tool for its own agent", () => {
    for (const agent of FABRIC_AGENTS) {
      for (const tool of AGENT_TOOL_ALLOWLIST[agent]) {
        const decision = authorizeToolInvocation(agent, tool);
        expect(decision.allowed).toBe(true);
      }
    }
  });

  it("never inherits permissions between agents", () => {
    // ORIN's GIS tools are not ATLAS's, and vice versa.
    expect(authorizeToolInvocation("ATLAS", "gis.geocode").allowed).toBe(false);
    expect(authorizeToolInvocation("ORIN", "itsm.create").allowed).toBe(false);
    expect(authorizeToolInvocation("VERA", "notify.send").allowed).toBe(false);
  });

  it("holds consequential actions for human approval", () => {
    expect(authorizeToolInvocation("ATLAS", "itsm.assign")).toMatchObject({ allowed: true, requiresApproval: true });
    expect(authorizeToolInvocation("STEWARD", "notify.send")).toMatchObject({ allowed: true, requiresApproval: true });
  });

  it("lets reads and drafts through without approval", () => {
    expect(authorizeToolInvocation("ORIN", "gis.geocode").requiresApproval).toBe(false);
    expect(authorizeToolInvocation("SERA", "speech.synthesize").requiresApproval).toBe(false);
  });

  it("rejects unknown agents and tools", () => {
    expect(authorizeToolInvocation("NOPE", "gis.geocode").allowed).toBe(false);
    expect(authorizeToolInvocation("ORIN", "nuke.everything").allowed).toBe(false);
  });
});

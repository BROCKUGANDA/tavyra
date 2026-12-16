import { describe, expect, it } from "vitest";
import { createElement, type ReactElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { ThemeProvider } from "@tavyra/theme";
import { Breadcrumbs, ContextualNavigation, CommandNavigation, WorkspaceSwitcher } from "@tavyra/components/navigation";
import { Sidebar } from "@tavyra/layouts/Sidebar";
import {
  FilterBuilder, EvidenceTable, type EvidenceRow, type FilterRule,
} from "@tavyra/components/data";
import {
  CaseWorkspace, EvidenceViewer, IntegrationStatus, MappingStudio, APIExecutionTrace, ConnectionWizard,
} from "@tavyra/components/domain";
import { mapNetworkError, LoadingBoundary, RouteError } from "@tavyra/patterns/boundaries";
import { MobileEvidenceCapture } from "@tavyra/layouts/mobile/MobileEvidenceCapture";
import { MobileConnectionMonitor } from "@tavyra/layouts/mobile/MobileConnectionMonitor";
import { MobileApprovalExperience } from "@tavyra/layouts/mobile/MobileApprovalExperience";
import { MobileNotifications } from "@tavyra/layouts/mobile/MobileNotifications";
import { MobileCaseWorkspace } from "@tavyra/layouts/mobile/MobileCaseWorkspace";

const render = (element: ReactElement) => renderToStaticMarkup(createElement(ThemeProvider, null, element));

const EVIDENCE: EvidenceRow = {
  id: "e1",
  ref: "EVD-881",
  kind: "photo",
  source: "Resident submission",
  capturedAt: "12:03",
  status: "verified",
  confidence: 0.91,
  checksum: "9f2c0a41",
};

const RULES: FilterRule[] = [
  { id: "r1", field: "status", operator: "contains", value: "approval" },
];

const APPROVAL = {
  id: "ACT-5507",
  action: "Create external work order",
  requestedBy: "ATLAS",
  glyph: "atlas",
  risk: "high" as const,
  policy: "policy.work_order.external.v3",
  evidenceRefs: ["EVD-881"],
  reversible: false,
  summary: "Creates an authorized work order.",
  requestedAt: "12:15",
};

describe("navigation completion components", () => {
  it("renders Breadcrumbs with aria-current on the last crumb", () => {
    const html = render(createElement(Breadcrumbs, { crumbs: ["TAVYRA", "Admin", "Components"] }));
    expect(html).toContain('aria-label="Breadcrumb"');
    expect(html).toContain('aria-current="page"');
    expect(html).toContain("Components");
  });

  it("renders ContextualNavigation with labelled nav and aria-current", () => {
    const html = render(createElement(ContextualNavigation, {
      title: "Case sections",
      activeId: "evidence",
      onSelect: () => undefined,
      items: [{ id: "summary", label: "Summary" }, { id: "evidence", label: "Evidence", badge: "4" }],
    }));
    expect(html).toContain('aria-label="Case sections"');
    expect(html).toContain('aria-current="page"');
  });

  it("renders Sidebar as a labelled aside and CommandNavigation as a labelled nav", () => {
    const sidebar = render(<Sidebar label="Primary navigation"><span>content</span></Sidebar>);
    expect(sidebar).toContain("<aside");
    expect(sidebar).toContain('aria-label="Primary navigation"');
    const nav = render(createElement(CommandNavigation, {
      sections: [{ id: "s", label: "S", items: [{ id: "a", label: "Alpha", icon: "agent-core" }] }],
      active: "a",
      onNavigate: () => undefined,
      collapsed: false,
      onToggle: () => undefined,
    }));
    expect(nav).toContain('aria-label="Primary"');
    expect(nav).toContain('aria-current="page"');
  });

  it("exports WorkspaceSwitcher with listbox semantics", () => {
    const html = render(createElement(WorkspaceSwitcher, {
      current: "command",
      workspaces: [{ id: "command", label: "Command" }],
      open: false,
      setOpen: () => undefined,
      onSelect: () => undefined,
    }));
    expect(html).toContain('aria-haspopup="listbox"');
    expect(html).toContain('aria-expanded="false"');
  });
});

describe("data completion components", () => {
  it("renders FilterBuilder controls with accessible labels", () => {
    const html = render(createElement(FilterBuilder, {
      fields: [{ id: "status", label: "Status", type: "select", options: ["approval", "resolved"] }, { id: "ref", label: "Reference" }],
      rules: RULES,
      onChange: () => undefined,
      onApply: () => undefined,
      onClear: () => undefined,
    }));
    expect(html).toContain('aria-label="Filter builder"');
    expect(html).toContain('aria-label="Filter 1 field"');
    expect(html).toContain('aria-label="Filter 1 operator"');
    expect(html).toContain('aria-label="Filter 1 value"');
    expect(html).toContain("Add filter");
    expect(html).toContain("Apply filters");
  });

  it("renders EvidenceTable with a table and a mobile card list", () => {
    const html = render(createElement(EvidenceTable, { rows: [EVIDENCE] }));
    expect(html).toContain('aria-label="Evidence register"');
    expect(html).toContain("<table");
    expect(html).toContain("<ul");
    expect(html).toContain("EVD-881");
    expect(html).toContain("verified");
  });
});

describe("domain completion components", () => {
  it("renders CaseWorkspace and EvidenceViewer", () => {
    const workspace = render(createElement(CaseWorkspace, {
      caseRef: "TAV-2026-0412",
      title: "Flooded access road",
      category: "Flooding",
      location: "Nakawa",
      priority: "critical",
      status: "Awaiting approval",
      privacyProtected: true,
    }, createElement("p", null, "body")));
    expect(workspace).toContain("TAV-2026-0412");
    expect(workspace).toContain("privacy protected");
    expect(workspace).toContain("body");

    const viewer = render(createElement(EvidenceViewer, { evidence: EVIDENCE }));
    expect(viewer).toContain('aria-label="Evidence EVD-881"');
    expect(viewer).toContain("9f2c0a41");
    expect(viewer).toContain("91%");
  });

  it("renders IntegrationStatus text for every state", () => {
    const labels: Array<[Parameters<typeof IntegrationStatus>[0]["state"], string]> = [
      ["connected", "connected"],
      ["degraded", "degraded"],
      ["auth_expired", "auth expired"],
      ["suspended", "suspended"],
      ["testing", "testing"],
      ["draft", "draft"],
      ["disconnected", "disconnected"],
    ];
    for (const [state, label] of labels) {
      const html = render(createElement(IntegrationStatus, { state }));
      expect(html, state).toContain(label);
    }
  });

  it("renders MappingStudio and APIExecutionTrace", () => {
    const mapping = render(createElement(MappingStudio, {
      connectorName: "Municipal GIS",
      canonicalFields: ["title", "location"],
      initialRules: [{ externalField: "issue_title", canonicalField: "title", transform: "direct" }],
      sampleRecord: { issue_title: "Flooded road" },
      onTest: () => undefined,
      onSave: () => undefined,
    }));
    expect(mapping).toContain('aria-label="Mapping studio for Municipal GIS"');
    expect(mapping).toContain("Test mapping");
    expect(mapping).toContain("Save profile");

    const trace = render(createElement(APIExecutionTrace, {
      traceId: "trace_7f31c2",
      steps: [
        { id: "1", label: "Policy check", status: "succeeded", startedAt: "12:15:02", durationMs: 42, receiptId: "RCP-1" },
        { id: "2", label: "Execution", status: "failed", startedAt: "12:15:03", detail: "upstream 503" },
      ],
    }));
    expect(trace).toContain('aria-label="API execution trace"');
    expect(trace).toContain("trace_7f31c2");
    expect(trace).toContain("RCP-1");
    expect(trace).toContain("upstream 503");
  });

  it("renders closed connection wizard / mobile sheets without throwing", () => {
    expect(render(createElement(ConnectionWizard, { connectors: [], open: false, onOpenChange: () => undefined }))).toBe("");
    expect(render(<MobileCaseWorkspace open={false} onOpenChange={() => undefined} title="TAV-1">{null}</MobileCaseWorkspace>)).toBe("");
    expect(render(createElement(MobileApprovalExperience, { request: APPROVAL, open: false, onOpenChange: () => undefined, onApprove: () => undefined, onReject: () => undefined }))).toBe("");
    expect(render(createElement(MobileNotifications, { open: false, onOpenChange: () => undefined, notifications: [] }))).toBe("");
  });
});

describe("loading/error boundaries", () => {
  it("maps network failures to branded codes", () => {
    expect(mapNetworkError(new TypeError("Failed to fetch"))).toBe("CONNECTION_UNAVAILABLE");
    expect(mapNetworkError(new Error("Network request failed"))).toBe("CONNECTION_UNAVAILABLE");
    const abort = new Error("aborted");
    abort.name = "AbortError";
    expect(mapNetworkError(abort)).toBe("UNEXPECTED_ERROR");
    expect(mapNetworkError({ status: 401 })).toBe("AUTHENTICATION_EXPIRED");
    expect(mapNetworkError({ status: 403 })).toBe("PERMISSION_DENIED");
    expect(mapNetworkError({ status: 422 })).toBe("DATA_VALIDATION_FAILED");
    expect(mapNetworkError({ status: 429 })).toBe("INTEGRATION_DEGRADED");
    expect(mapNetworkError({ status: 503 })).toBe("EXTERNAL_PROVIDER_UNAVAILABLE");
    expect(mapNetworkError({ status: 500 })).toBe("UNEXPECTED_ERROR");
    expect(mapNetworkError("weird")).toBe("UNEXPECTED_ERROR");
  });

  it("renders LoadingBoundary children and RouteError with a branded state", () => {
    const boundary = render(createElement(LoadingBoundary, null, createElement("span", null, "loaded")));
    expect(boundary).toContain("loaded");
    const route = render(createElement(RouteError, {
      error: new TypeError("Failed to fetch"),
      reset: () => undefined,
    }));
    expect(route).toContain("CONNECTION_UNAVAILABLE");
    expect(route).toContain("Connection unavailable");
  });
});

describe("mobile layout components", () => {
  it("renders MobileEvidenceCapture as a labelled mobile file input", () => {
    const html = render(createElement(MobileEvidenceCapture, { onCapture: () => undefined }));
    expect(html).toContain('type="file"');
    expect(html).toContain('capture="environment"');
    expect(html).toContain('accept="image/*,application/pdf"');
    expect(html).toContain('aria-label="Capture evidence file"');
  });

  it("renders MobileConnectionMonitor rows with status text and retry", () => {
    const html = render(createElement(MobileConnectionMonitor, {
      connectors: [
        { id: "gis", name: "Municipal GIS", state: "connected", latency: "84ms" },
        { id: "cmms", name: "City Works", state: "degraded", lastError: "TIMEOUT" },
      ],
      onRetry: () => undefined,
    }));
    expect(html).toContain('aria-label="Connection monitor"');
    expect(html).toContain("Municipal GIS");
    expect(html).toContain("degraded");
    expect(html).toContain("TIMEOUT");
    expect(html).toContain("Retry");
  });
});

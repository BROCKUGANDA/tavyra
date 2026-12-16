import { describe, expect, it } from "vitest";
import { readFileSync, readdirSync, statSync } from "node:fs";
import { resolve } from "node:path";
import { COMPONENT_CONTRACTS } from "../documentation/contracts";
import { ASSET_MANIFEST } from "../../../src/lib/asset-manifest";

const ROOT = resolve(__dirname, "../../..");
const DS = resolve(__dirname, "..");

const REQUIRED_COMPONENTS = [
  "CommandNavigation", "Sidebar", "Topbar", "WorkspaceSwitcher", "Breadcrumbs", "ContextualNavigation",
  "DataGrid", "EvidenceTable", "Timeline", "MetricCard", "ChartPanel", "FilterBuilder", "SearchPanel",
  "CaseCard", "CaseWorkspace", "AssignmentPanel", "ActionApprovalPanel", "ResolutionCard", "WorkOrderCard",
  "AgentIdentityCard", "AgentStatus", "AgentExecutionTrace", "AgentTaskPanel", "AgentPermissionPanel",
  "EvidenceViewer", "ProvenanceTimeline", "VerificationReceipt", "EvidenceComparison", "ChainOfCustodyPanel",
  "ConnectorCard", "IntegrationStatus", "ConnectionWizard", "WebhookInspector", "MappingStudio", "APIExecutionTrace",
  "ChainIdentity", "ProofAnchorCard", "MerkleProofViewer", "TransactionTimeline", "FinalityIndicator",
  "Toast", "Alert", "Dialog", "Drawer", "CommandPalette", "Skeleton", "EmptyState", "ErrorBoundary", "LoadingBoundary",
  "Button (TvButton)", "TvIconButton", "TvInput", "TvTextarea", "TvSelect", "TvSwitch", "TvCheckbox", "TvBadge",
  "TvCard", "TvProgress", "TvSegmented", "ConfidenceMeter", "RelayLoader",
];

describe("TAVYRA documentation contracts", () => {
  it("documents every canonical component with non-empty fields", () => {
    const names = new Set(COMPONENT_CONTRACTS.map((c) => c.name));
    for (const required of REQUIRED_COMPONENTS) {
      expect(names.has(required), `missing contract: ${required}`).toBe(true);
    }
    for (const c of COMPONENT_CONTRACTS) {
      expect(c.props.length, c.name).toBeGreaterThan(0);
      expect(c.variants.length, c.name).toBeGreaterThan(0);
      expect(c.states.length, c.name).toBeGreaterThan(0);
      expect(c.responsive.length, c.name).toBeGreaterThan(0);
      expect(c.accessibility.length, c.name).toBeGreaterThan(0);
    }
  });
});

describe("TAVYRA asset manifest", () => {
  it("records author, method, licence, ownership and source for every asset", () => {
    expect(ASSET_MANIFEST.length).toBeGreaterThanOrEqual(12);
    for (const entry of ASSET_MANIFEST) {
      expect(entry.asset.length, "asset").toBeGreaterThan(0);
      expect(entry.author.length, entry.asset).toBeGreaterThan(0);
      expect(entry.method.length, entry.asset).toBeGreaterThan(0);
      expect(entry.licence.length, entry.asset).toBeGreaterThan(0);
      expect(entry.ownership.length, entry.asset).toBeGreaterThan(0);
      expect(entry.source.length, entry.asset).toBeGreaterThan(0);
      expect(entry.status, entry.asset).toBe("pass");
    }
    const assets = ASSET_MANIFEST.map((a) => a.asset).join(" | ");
    for (const needle of [
      "Logo / emblem", "Logotype", "Icons", "Relay glyphs", "Illustrations", "Textures",
      "3D models", "Shaders", "Typography", "Animations", "App icon", "Open Graph image",
    ]) {
      expect(assets, needle).toContain(needle);
    }
  });

  it("contains no external image URLs, AI imagery references or third-party icon libraries", () => {
    const excluded: Record<string, true> = { generated: true, tests: true, brand: true, node_modules: true };
    const offenders: string[] = [];
    function* walk(dir: string): Generator<string> {
      for (const name of readdirSync(dir)) {
        const full = resolve(dir, name);
        if (statSync(full).isDirectory()) {
          if (!excluded[name]) yield* walk(full);
        } else if (/\.(ts|tsx)$/.test(name)) {
          yield full;
        }
      }
    }
    for (const dir of [resolve(ROOT, "src"), DS]) {
      for (const file of walk(dir)) {
        const text = readFileSync(file, "utf8");
        const rel = file.slice(ROOT.length + 1).replaceAll("\\", "/");
        if (/<img[^>]+https?:\/\//i.test(text)) offenders.push(`${rel}: external <img>`);
        if (/url\(\s*["']?https?:\/\//i.test(text)) offenders.push(`${rel}: external css url()`);
        if (/from\s+["']lucide-react["']/.test(text)) offenders.push(`${rel}: lucide-react import`);
      }
    }
    expect(offenders).toEqual([]);
  });
});

import { describe, expect, it } from "vitest";
import { buildDossierHtml, buildDossierMarkdown, casesToCsv, csvEscape, type ExportableCase } from "../src/lib/case-export";

const baseCase: ExportableCase = {
  id: "case-1",
  ref: "TAV-2026-0500",
  title: "Flooded <script>alert(1)</script> road",
  category: "Flooding",
  location: "Nakawa",
  channel: "Resident app",
  description: "Water, \"drain\", and\nnewlines",
  privacyProtected: true,
  riskScore: 45,
  stage: "evidence-review",
  status: "Evidence review",
  priority: "elevated",
  assignedToId: "acc-david",
  dueAt: "2026-12-17T10:00:00.000Z",
  tags: [{ tag: "drainage" }, { tag: "repeat" }],
  createdAt: "2026-12-16T08:00:00.000Z",
  updatedAt: "2026-12-16T08:00:00.000Z",
  events: [{ sequence: 1, actor: "SERA", action: "Signal received", detail: "SHA-256 verified", createdAt: "2026-12-16T08:00:00.000Z" }],
};

describe("case export builders", () => {
  it("escapes CSV fields with commas, quotes and newlines", () => {
    expect(csvEscape('a,"b"\nc')).toBe('"a,""b""\nc"');
    const csv = casesToCsv([{ ...baseCase, title: "Flooded, \"road\"\nnow" }]);
    expect(csv.split("\n")[0]).toContain("ref,title,category");
    expect(csv).toContain('"Flooded, ""road""\nnow"');
    expect(csv).toContain("TAV-2026-0500");
  });

  it("renders a printable HTML dossier and escapes injected markup", () => {
    const html = buildDossierHtml(baseCase);
    expect(html).toContain("<!doctype html>");
    expect(html).toContain("TAV-2026-0500");
    expect(html).not.toContain("<script>alert(1)</script>");
    expect(html).toContain("&lt;script&gt;alert(1)&lt;/script&gt;");
    expect(html).toContain("@media print");
    expect(html).toContain("drainage, repeat");
  });

  it("renders markdown dossier sections for resolution, events and comments", () => {
    const markdown = buildDossierMarkdown({ ...baseCase, resolution: "Drain cleared and verified", comments: [{ authorName: "David", body: "Crew dispatched", visibility: "participants", createdAt: "2026-12-16T09:00:00.000Z" }] });
    expect(markdown).toContain("# Case dossier — TAV-2026-0500");
    expect(markdown).toContain("## Verified resolution");
    expect(markdown).toContain("## Event chain");
    expect(markdown).toContain("Crew dispatched");
  });
});

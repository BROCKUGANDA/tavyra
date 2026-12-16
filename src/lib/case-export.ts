/**
 * TAVYRA export builders — CSV/JSON registry exports and a printable HTML
 * case dossier. Pure functions keep escaping and shapes unit-testable.
 */

export interface ExportableCase {
  id: string;
  ref: string;
  title: string;
  category: string;
  location: string;
  channel: string;
  description?: string | null;
  privacyProtected: boolean;
  riskScore: number;
  duplicateOfRef?: string | null;
  stage: string;
  status: string;
  priority: string;
  proposal?: string | null;
  approvalStatus?: string | null;
  approvedBy?: string | null;
  executedAt?: Date | string | null;
  resolution?: string | null;
  checksum?: string | null;
  assignedToId?: string | null;
  assignedTeam?: string | null;
  dueAt?: Date | string | null;
  archivedAt?: Date | string | null;
  escalatedAt?: Date | string | null;
  reopenedCount?: number;
  severityOverride?: string | null;
  language?: string | null;
  sentiment?: string | null;
  suggestedCategory?: string | null;
  categoryConfidence?: number | null;
  duplicateScore?: number | null;
  resolutionOutcome?: string | null;
  resolutionEvidenceRef?: string | null;
  createdAt: Date | string;
  updatedAt: Date | string;
  owner?: { id: string; name: string; org?: string | null } | null;
  events?: Array<{
    sequence?: number | null;
    actor: string;
    action: string;
    detail?: string | null;
    tool?: string | null;
    hash?: string | null;
    createdAt: Date | string;
  }>;
  comments?: Array<{ authorName: string; body: string; visibility: string; createdAt: Date | string }>;
  tags?: Array<{ tag: string }>;
  evidence?: Array<{ label: string; kind: string; url?: string | null; sha256?: string | null; status: string; createdAt: Date | string }>;
  feedback?: Array<{ rating: number; comment?: string | null; createdAt: Date | string }>;
  links?: Array<{ relation: string; linkedCase?: { ref: string; title: string } | null }>;
  receipt?: { adapter: string; externalRef: string; status: string; detail: string } | null;
}

export function csvEscape(value: unknown): string {
  if (value === null || value === undefined) return "";
  const text = value instanceof Date ? value.toISOString() : String(value);
  return /[",\r\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

export function htmlEscape(value: unknown): string {
  return String(value ?? "").replace(/[&<>"']/g, (character) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;",
  })[character] ?? character);
}

export function casesToCsv(cases: ExportableCase[]): string {
  const headers = [
    "ref", "title", "category", "location", "priority", "stage", "status", "riskScore",
    "duplicateOfRef", "assignedToId", "assignedTeam", "dueAt", "escalatedAt", "reopenedCount",
    "language", "sentiment", "resolutionOutcome", "createdAt", "executedAt",
  ];
  const rows = cases.map((item) => [
    item.ref, item.title, item.category, item.location, item.priority, item.stage, item.status, item.riskScore,
    item.duplicateOfRef ?? "", item.assignedToId ?? "", item.assignedTeam ?? "", item.dueAt ?? "",
    item.escalatedAt ?? "", item.reopenedCount ?? 0, item.language ?? "", item.sentiment ?? "",
    item.resolutionOutcome ?? "", item.createdAt, item.executedAt ?? "",
  ].map(csvEscape).join(","));
  return `${[headers.join(","), ...rows].join("\n")}\n`;
}

export function caseToJson(item: ExportableCase): string {
  return JSON.stringify(item, null, 2);
}

export function buildDossierMarkdown(item: ExportableCase): string {
  const lines: Array<string | null> = [
    `# Case dossier — ${item.ref}`,
    "",
    `**Title:** ${item.title}`,
    `**Category:** ${item.category}`,
    `**Location:** ${item.location}`,
    `**Priority:** ${item.priority}${item.severityOverride ? ` (override: ${item.severityOverride})` : ""}`,
    `**Stage:** ${item.stage} · **Status:** ${item.status}`,
    `**Risk score:** ${item.riskScore}/100`,
    `**Created:** ${new Date(item.createdAt).toISOString()}`,
    item.dueAt ? `**SLA due:** ${new Date(item.dueAt).toISOString()}` : null,
    item.assignedToId ? `**Assigned to:** ${item.assignedToId}` : null,
    item.tags?.length ? `**Tags:** ${item.tags.map((tag) => tag.tag).join(", ")}` : null,
    "",
    "## Description",
    item.description || "_No description recorded._",
    "",
  ];
  if (item.resolution) lines.push("## Verified resolution", item.resolution, "");
  if (item.proposal) lines.push("## Response proposal", item.proposal, "");
  if (item.receipt) lines.push(`## Receipt · ${item.receipt.externalRef}`, `${item.receipt.adapter} — ${item.receipt.status}`, item.receipt.detail, "");
  if (item.events?.length) {
    lines.push("## Event chain");
    for (const event of item.events) {
      lines.push(`- ${event.actor} — ${event.action} (${new Date(event.createdAt).toISOString()})${event.detail ? `: ${event.detail}` : ""}`);
    }
    lines.push("");
  }
  if (item.comments?.length) {
    lines.push("## Comments");
    for (const comment of item.comments) {
      lines.push(`- **${comment.authorName}** (${new Date(comment.createdAt).toISOString()} · ${comment.visibility}): ${comment.body}`);
    }
    lines.push("");
  }
  if (item.evidence?.length) {
    lines.push("## Evidence");
    for (const ev of item.evidence) {
      lines.push(`- ${ev.label} · ${ev.kind} · ${ev.status}${ev.sha256 ? ` · SHA-256 ${ev.sha256}` : ""}`);
    }
    lines.push("");
  }
  lines.push("---", "_Generated by TAVYRA from the persistent case registry._");
  return lines.filter((line): line is string => line !== null).join("\n");
}

export function buildDossierHtml(item: ExportableCase): string {
  const rows = (label: string, value: unknown) =>
    `<tr><th scope="row">${htmlEscape(label)}</th><td>${htmlEscape(value ?? "—")}</td></tr>`;
  const events = (item.events ?? [])
    .map((event) => `<li><strong>${htmlEscape(event.actor)}</strong> — ${htmlEscape(event.action)} <span>${htmlEscape(new Date(event.createdAt).toISOString())}</span>${event.detail ? `<p>${htmlEscape(event.detail)}</p>` : ""}</li>`)
    .join("");
  const comments = (item.comments ?? [])
    .map((comment) => `<li><strong>${htmlEscape(comment.authorName)}</strong> <span>${htmlEscape(new Date(comment.createdAt).toISOString())} · ${htmlEscape(comment.visibility)}</span><p>${htmlEscape(comment.body)}</p></li>`)
    .join("");
  const evidence = (item.evidence ?? [])
    .map((ev) => `<li>${htmlEscape(ev.label)} — ${htmlEscape(ev.kind)} · ${htmlEscape(ev.status)}${ev.sha256 ? ` · SHA-256 ${htmlEscape(ev.sha256)}` : ""}</li>`)
    .join("");
  return `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Case dossier ${htmlEscape(item.ref)} · TAVYRA</title>
<style>
:root { color-scheme: light; }
body { font-family: "Segoe UI", Arial, sans-serif; color: rgb(16 38 44); background: rgb(245 247 244); margin: 0; padding: 32px; line-height: 1.55; }
main { max-width: 900px; margin: 0 auto; background: rgb(255 255 255); border: 1px solid rgb(213 225 220); border-radius: 12px; padding: 32px; }
h1 { font-size: 26px; margin: 0 0 4px; } h2 { font-size: 17px; margin: 28px 0 8px; border-bottom: 1px solid rgb(213 225 220); padding-bottom: 4px; }
.eyebrow { color: rgb(26 107 102); font-weight: 700; letter-spacing: .08em; text-transform: uppercase; font-size: 11px; }
table { width: 100%; border-collapse: collapse; margin: 14px 0; } th, td { text-align: left; padding: 7px 9px; border-bottom: 1px solid rgb(230 238 235); vertical-align: top; font-size: 13px; }
th { width: 190px; color: rgb(72 100 107); font-weight: 600; } ul { padding-left: 18px; } li { margin-bottom: 8px; font-size: 13px; } span { color: rgb(100 128 134); font-size: 11px; } p { margin: 3px 0 0; color: rgb(51 79 86); }
.badge { display: inline-block; border: 1px solid rgb(184 212 205); border-radius: 999px; padding: 2px 8px; font-size: 11px; color: rgb(26 107 102); margin-right: 4px; }
@media print { body { background: rgb(255 255 255); padding: 0; } main { border: 0; border-radius: 0; padding: 0; } }
</style></head><body><main>
<p class="eyebrow">TAVYRA · persistent case dossier</p>
<h1>${htmlEscape(item.ref)} — ${htmlEscape(item.title)}</h1>
<p><span class="badge">${htmlEscape(item.priority)}</span><span class="badge">${htmlEscape(item.stage)}</span><span class="badge">${htmlEscape(item.status)}</span></p>
<table>
${rows("Category", item.category)}
${rows("Location", item.location)}
${rows("Channel", item.channel)}
${rows("Risk score", `${item.riskScore}/100`)}
${rows("Description", item.description || "—")}
${rows("SLA due", item.dueAt ? new Date(item.dueAt).toISOString() : "—")}
${rows("Assigned to", item.assignedToId || "—")}
${rows("Tags", item.tags?.map((tag) => tag.tag).join(", ") || "—")}
${rows("Proposal", item.proposal || "—")}
${rows("Resolution", item.resolution || "—")}
${rows("Checksum", item.checksum || "—")}
</table>
${events ? `<h2>Event chain</h2><ul>${events}</ul>` : ""}
${comments ? `<h2>Comments</h2><ul>${comments}</ul>` : ""}
${evidence ? `<h2>Evidence</h2><ul>${evidence}</ul>` : ""}
<p class="eyebrow" style="margin-top:28px">Generated from the TAVYRA registry · printable dossier</p>
</main></body></html>`;
}

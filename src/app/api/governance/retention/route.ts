import { requireAccount } from "@/lib/relay-auth";
import { apiSuccess } from "@/lib/api-response";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Data retention and privacy rules surfaced to authenticated users. */
export async function GET(request: Request) {
  const gate = await requireAccount(request);
  if (!gate.ok) return gate.response;
  return apiSuccess({
    retention: [
      { record: "Case records and hash-chained events", rule: "Retained while the registry is active; archived cases remain verifiable and exportable." },
      { record: "Personal identifiers in report text", rule: "Emails, phone numbers and labelled identifiers are redacted at intake when privacy protection is enabled." },
      { record: "Email verification tokens", rule: "Single-use tokens expire after 30 minutes; only token hashes are stored." },
      { record: "Rate-limit buckets", rule: "Short-lived windows (1–60 minutes) pruned opportunistically." },
      { record: "Production backups", rule: "Nightly Postgres dumps; 14 days local and 30 days in Cloudflare R2 (production/postgres/)." },
      { record: "Member account export", rule: "Contributors can download their account, cases and events from /api/account/export at any time." },
    ],
    dataMinimisation: "Staff analytics queries return aggregates only; case detail is limited to the reporter and staff roles.",
  });
}

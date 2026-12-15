import { afterEach, beforeEach, describe, expect, it, vi, type Mock } from "vitest";
import { NextRequest } from "next/server";

vi.mock("@/lib/db", () => ({
  db: {
    case: { findMany: vi.fn() },
    caseEvent: { findMany: vi.fn() },
    member: { findUnique: vi.fn() },
  },
  // Checked-session lookup (Phase 8): demo/member tokens at v1 pass when
  // this returns null (no DB row) — matches pre-revocation behaviour.
  memberSessionVersion: vi.fn(async () => null),
  DEFAULT_TENANT_ID: "tavyra-default",
  withTenant: vi.fn(),
}));

import { db } from "@/lib/db";
import { GET } from "../src/app/api/analytics/summary/route";
import { createSessionToken } from "../src/lib/server-auth";

const analystCookie = () => `tvy_session=${createSessionToken("acc-naomi", "analyst", 60)}`;
const memberCookie = () => `tvy_session=${createSessionToken("acc-mbr-1", "member", 60)}`;
const req = (cookie?: string) => new NextRequest("http://localhost/api/analytics/summary", {
  headers: { origin: "http://localhost", ...(cookie ? { cookie } : {}) },
});

const t0 = new Date("2026-12-01T08:00:00.000Z");
const at = (min: number) => new Date(t0.getTime() + min * 60_000);

beforeEach(() => {
  vi.stubEnv("SESSION_SECRET", "a-test-secret-that-is-at-least-32-characters");
  vi.clearAllMocks();
  (db.case.findMany as Mock).mockResolvedValue([
    { id: "case-a", stage: "resolved", priority: "critical", category: "Flooding", createdAt: t0, executedAt: at(60), duplicateOfRef: null },
    { id: "case-b", stage: "evidence-review", priority: "routine", category: "Roads", createdAt: t0, executedAt: null, duplicateOfRef: "TAV-2026-0413" },
  ]);
  (db.caseEvent.findMany as Mock).mockResolvedValue([{ caseId: "case-a", createdAt: at(120) }]);
});

afterEach(() => vi.unstubAllEnvs());

describe("GET /api/analytics/summary", () => {
  it("rejects unauthenticated requests without touching the database", async () => {
    const response = await GET(req());
    expect(response.status).toBe(401);
    expect(db.case.findMany).not.toHaveBeenCalled();
  });

  it("returns live aggregates to analytics staff", async () => {
    const response = await GET(req(analystCookie()));
    expect(response.status).toBe(200);
    const body = await response.json() as {
      totals: { cases: number; resolved: number; duplicatesFlagged: number };
      medianIntakeToResolutionMinutes: number | null;
      medianIntakeToExecutionMinutes: number | null;
      duplicateRate: number;
    };
    expect(body.totals).toMatchObject({ cases: 2, resolved: 1, duplicatesFlagged: 1 });
    expect(body.medianIntakeToResolutionMinutes).toBe(120);
    expect(body.medianIntakeToExecutionMinutes).toBe(60);
    expect(body.duplicateRate).toBe(0.5);
  });

  it("denies contributor members (staff-only aggregate)", async () => {
    (db.member.findUnique as Mock).mockResolvedValue({
      id: "acc-mbr-1", name: "Member", email: "m@example.org", org: null, glyph: "relay", emailVerifiedAt: new Date(),
    });
    const response = await GET(req(memberCookie()));
    expect([403, 404]).toContain(response.status);
    expect(db.case.findMany).not.toHaveBeenCalled();
  });
});

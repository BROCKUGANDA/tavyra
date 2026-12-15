import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

vi.mock("@/lib/db", () => ({
  db: {
    case: {
      findMany: vi.fn().mockResolvedValue([]),
      findFirst: vi.fn(),
    },
  },
  // Checked-session lookup (Phase 8): null = no DB row = demo/member v1 pass.
  memberSessionVersion: vi.fn(async () => null),
  DEFAULT_TENANT_ID: "tavyra-default",
  withTenant: vi.fn(),
}));

import { db } from "@/lib/db";
import { GET, POST } from "../src/app/api/cases/route";
import { createSessionToken } from "../src/lib/server-auth";

function sessionCookie() {
  return `tvy_session=${createSessionToken("acc-mbr-1", "member", 60)}`;
}

beforeEach(() => {
  vi.stubEnv("SESSION_SECRET", "a-test-secret-that-is-at-least-32-characters");
  vi.clearAllMocks();
});

afterEach(() => vi.unstubAllEnvs());

describe("case API authorization boundary", () => {
  it("rejects unauthenticated registry reads", async () => {
    const response = await GET(new NextRequest("http://localhost/api/cases"));
    expect(response.status).toBe(401);
    expect(db.case.findMany).not.toHaveBeenCalled();
  });

  it("ignores client owner parameters and scopes reads to the session", async () => {
    const response = await GET(new NextRequest("http://localhost/api/cases?owner=victim", {
      headers: { cookie: sessionCookie() },
    }));
    expect(response.status).toBe(200);
    expect(db.case.findMany).toHaveBeenCalledWith(expect.objectContaining({
      where: { ownerId: "acc-mbr-1" },
    }));
  });

  it("rejects cross-origin writes before authentication", async () => {
    const response = await POST(new NextRequest("http://localhost/api/cases", {
      method: "POST",
      headers: { origin: "https://evil.example", "content-type": "application/json" },
      body: "{}",
    }));
    expect(response.status).toBe(403);
  });

  it("requires an idempotency key", async () => {
    const response = await POST(new NextRequest("http://localhost/api/cases", {
      method: "POST",
      headers: { cookie: sessionCookie(), "content-type": "application/json" },
      body: "{}",
    }));
    expect(response.status).toBe(400);
  });

  it("rejects null JSON without throwing", async () => {
    const response = await POST(new NextRequest("http://localhost/api/cases", {
      method: "POST",
      headers: { cookie: sessionCookie(), "content-type": "application/json", "idempotency-key": "test-idempotency-key-123" },
      body: "null",
    }));
    expect(response.status).toBe(422);
  });
});

import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("../src/lib/db", () => ({
  db: {
    emailToken: {
      findUnique: vi.fn(),
      updateMany: vi.fn(),
    },
    member: { findUnique: vi.fn() },
  },
}));

import { db } from "../src/lib/db";
import { consumeEmailToken } from "../src/lib/email-tokens";

beforeEach(() => vi.clearAllMocks());

describe("single-use email tokens", () => {
  it("consumes a valid token and returns the member", async () => {
    vi.mocked(db.emailToken.findUnique).mockResolvedValue({
      id: "token-1", memberId: "member-1", purpose: "recover", consumedAt: null,
      expiresAt: new Date(Date.now() + 60_000),
    } as never);
    vi.mocked(db.emailToken.updateMany).mockResolvedValue({ count: 1 } as never);
    vi.mocked(db.member.findUnique).mockResolvedValue({ id: "member-1" } as never);
    await expect(consumeEmailToken("raw-token", "recover")).resolves.toEqual({ id: "member-1" });
  });

  it("rejects expired tokens", async () => {
    vi.mocked(db.emailToken.findUnique).mockResolvedValue({
      id: "token-1", memberId: "member-1", purpose: "recover", consumedAt: null,
      expiresAt: new Date(Date.now() - 1),
    } as never);
    await expect(consumeEmailToken("raw-token", "recover")).resolves.toBeNull();
    expect(db.emailToken.updateMany).not.toHaveBeenCalled();
  });

  it("rejects a token consumed by a concurrent request", async () => {
    vi.mocked(db.emailToken.findUnique).mockResolvedValue({
      id: "token-1", memberId: "member-1", purpose: "verify", consumedAt: null,
      expiresAt: new Date(Date.now() + 60_000),
    } as never);
    vi.mocked(db.emailToken.updateMany).mockResolvedValue({ count: 0 } as never);
    await expect(consumeEmailToken("raw-token", "verify")).resolves.toBeNull();
  });
});

import { afterEach, describe, expect, it, vi } from "vitest";
import { createSessionToken, isSameOrigin, readSession, verifySessionToken } from "../src/lib/server-auth";

afterEach(() => vi.unstubAllEnvs());

describe("signed server sessions", () => {
  it("accepts an intact token and binds role to tier", () => {
    vi.stubEnv("SESSION_SECRET", "a-test-secret-that-is-at-least-32-characters");
    const token = createSessionToken("acc-mbr-1", "member", 60);
    const session = verifySessionToken(token);
    expect(session?.accountId).toBe("acc-mbr-1");
    expect(session?.role).toBe("member");
    expect(session?.tier).toBe("member");
  });

  it("rejects tampered payloads", () => {
    vi.stubEnv("SESSION_SECRET", "a-test-secret-that-is-at-least-32-characters");
    const token = createSessionToken("acc-mbr-1", "member", 60);
    const [payload] = token.split(".");
    const altered = Buffer.from(JSON.stringify({ ...JSON.parse(Buffer.from(payload, "base64url").toString()), role: "admin" })).toString("base64url");
    expect(verifySessionToken(`${altered}.${token.split(".")[1]}`)).toBeNull();
  });

  it("rejects expired tokens", () => {
    vi.stubEnv("SESSION_SECRET", "a-test-secret-that-is-at-least-32-characters");
    expect(verifySessionToken(createSessionToken("acc-tour", "demo", -1))).toBeNull();
  });

  it("requires a strong secret in production", () => {
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("SESSION_SECRET", "short");
    expect(() => createSessionToken("acc-tour", "demo", 60)).toThrow(/SESSION_SECRET/);
  });

  it("tolerates malformed cookie encodings instead of throwing", () => {
    vi.stubEnv("SESSION_SECRET", "a-test-secret-that-is-at-least-32-characters");
    const malformed = new Request("http://localhost/api/cases", {
      headers: { cookie: "tvy_session=%E0%A4%A" },
    });
    expect(() => readSession(malformed)).not.toThrow();
    expect(readSession(malformed)).toBeNull();

    const token = createSessionToken("acc-mbr-1", "member", 60);
    const valid = new Request("http://localhost/api/cases", {
      headers: { cookie: `tvy_session=${token}` },
    });
    expect(readSession(valid)?.accountId).toBe("acc-mbr-1");
  });

  it("uses the canonical public origin behind an internal proxy", () => {
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("NEXT_PUBLIC_SITE_URL", "https://tavyra.example");
    expect(isSameOrigin(new Request("http://0.0.0.0:3000/api/session", { headers: { origin: "https://tavyra.example" } }))).toBe(true);
    expect(isSameOrigin(new Request("http://0.0.0.0:3000/api/session", { headers: { origin: "https://evil.example" } }))).toBe(false);
    expect(isSameOrigin(new Request("http://0.0.0.0:3000/api/session"))).toBe(false);
  });
});

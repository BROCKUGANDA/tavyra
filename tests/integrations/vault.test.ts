import "../integrations/setup";
import { describe, expect, it } from "vitest";
import { db } from "@/lib/db";
import { decryptCredential, encryptCredential, loadCredential, revokeCredential, storeCredential } from "@/lib/integrations/vault";

const CONNECTOR = "vault-test-connector";

async function seedConnector() {
  return db.integrationConnector.upsert({
    where: { tenantId_connectorId: { tenantId: "tavyra-default", connectorId: CONNECTOR } },
    create: { connectorId: CONNECTOR, name: "Vault Test", vendor: "test", category: "custom" },
    update: {},
  });
}

describe("credential vault", () => {
  it("round-trips through AES-256-GCM", () => {
    const envelope = encryptCredential("super-secret-value");
    expect(decryptCredential(envelope)).toBe("super-secret-value");
  });

  it("rejects tampered envelopes", () => {
    const envelope = encryptCredential("super-secret-value");
    envelope[envelope.length - 1] ^= 0xff;
    expect(() => decryptCredential(envelope)).toThrow();
  });

  it("rejects truncated envelopes", () => {
    expect(() => decryptCredential(Buffer.alloc(10))).toThrow();
  });

  it("stores, loads and revokes without ever returning plaintext to queries", async () => {
    const row = await seedConnector();
    await storeCredential(row.id, { authType: "api-key", fields: { api_key: "k-live-123" } });
    const stored = await loadCredential(row.id);
    expect(stored.authType).toBe("api-key");
    expect(stored.fields).toEqual({ api_key: "k-live-123" });

    // Raw row carries only the opaque envelope.
    const raw = await db.connectorCredential.findUniqueOrThrow({ where: { connectorId: row.id } });
    expect(Buffer.from(raw.encrypted).toString("utf8")).not.toContain("k-live-123");

    await revokeCredential(row.id, "tester");
    await expect(loadCredential(row.id)).rejects.toThrow();
    const suspended = await db.integrationConnector.findUniqueOrThrow({ where: { id: row.id } });
    expect(suspended.status).toBe("SUSPENDED");
  });

  it("refuses expired credentials", async () => {
    const row = await seedConnector();
    await storeCredential(row.id, { authType: "bearer", fields: { token: "old" } }, new Date(Date.now() - 1000));
    await expect(loadCredential(row.id)).rejects.toThrow(/expired/);
    await db.connectorCredential.deleteMany({ where: { connectorId: row.id } });
  });
});

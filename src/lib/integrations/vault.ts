import { createCipheriv, createDecipheriv, createHash, randomBytes } from "node:crypto";
import { db } from "@/lib/db";

/**
 * TAVYRA Integration Fabric — encrypted credential vault.
 *
 * AES-256-GCM envelopes (iv || ciphertext || tag) in the database, keyed by a
 * HKDF-style derivation from the server session secret. Plaintext credential
 * material exists only in connector memory during a call — it is never
 * returned by any API, never logged, and never sent to the frontend.
 */

const KEY_VERSION = 1;

function vaultKey(): Buffer {
  const secret = process.env.SESSION_SECRET ?? "";
  if (!secret) throw new Error("SESSION_SECRET is required for the credential vault");
  // Domain-separated derivation: vault keys cannot double as session keys.
  return createHash("sha256").update(`tavyra-vault-v${KEY_VERSION}:${secret}`).digest();
}

export function encryptCredential(plaintext: string): Buffer {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", vaultKey(), iv);
  const ciphertext = Buffer.concat([cipher.update(plaintext, "utf8"), cipher.final()]);
  const tag = cipher.getAuthTag();
  return Buffer.concat([iv, ciphertext, tag]);
}

export function decryptCredential(envelope: Buffer | Uint8Array): string {
  const buf = Buffer.from(envelope);
  if (buf.length < 12 + 16 + 1) throw new Error("Credential envelope too short");
  const iv = buf.subarray(0, 12);
  const tag = buf.subarray(buf.length - 16);
  const ciphertext = buf.subarray(12, buf.length - 16);
  const decipher = createDecipheriv("aes-256-gcm", vaultKey(), iv);
  decipher.setAuthTag(tag);
  return Buffer.concat([decipher.update(ciphertext), decipher.final()]).toString("utf8");
}

export interface StoredCredential {
  authType: string;
  fields: Record<string, string>;
}

/** Persist (or replace) a connector credential. Plaintext never hits the DB. */
export async function storeCredential(connectorRowId: string, credential: StoredCredential, expiresAt?: Date) {
  const stored = new Uint8Array(encryptCredential(JSON.stringify(credential.fields)));
  return db.connectorCredential.upsert({
    where: { connectorId: connectorRowId },
    create: {
      connectorId: connectorRowId,
      label: credential.authType,
      authType: credential.authType,
      encrypted: stored,
      keyVersion: KEY_VERSION,
      expiresAt: expiresAt ?? null,
    },
    update: {
      label: credential.authType,
      authType: credential.authType,
      encrypted: stored,
      keyVersion: KEY_VERSION,
      expiresAt: expiresAt ?? null,
    },
  });
}

/** Load + decrypt a connector credential. Throws when missing or expired. */
export async function loadCredential(connectorRowId: string): Promise<StoredCredential> {
  const row = await db.connectorCredential.findUnique({
    where: { connectorId: connectorRowId },
  });
  if (!row) throw new Error("No credential stored for this connector");
  if (row.expiresAt && row.expiresAt.getTime() <= Date.now()) {
    throw new Error("Stored credential has expired — rotate before use");
  }
  const parsed: unknown = JSON.parse(decryptCredential(row.encrypted));
  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) throw new Error("Credential envelope corrupt");
  const fields: Record<string, string> = {};
  for (const [key, value] of Object.entries(parsed)) {
    if (typeof value !== "string") throw new Error("Credential envelope corrupt");
    fields[key] = value;
  }
  return { authType: row.authType, fields };
}

/** Emergency + routine revocation: delete the envelope, suspend the connector. */
export async function revokeCredential(connectorRowId: string, actor: string) {
  await db.connectorCredential.deleteMany({ where: { connectorId: connectorRowId } });
  await db.integrationConnector.update({
    where: { id: connectorRowId },
    data: { status: "SUSPENDED", suspended: true },
  });
  await db.integrationAudit.create({
    data: { tenantId: "tavyra-default", actor, action: "credential.revoked", target: connectorRowId },
  });
}

/** Credentials nearing expiry for the ops surface. */
export function expiringCredentials(tenantId: string, withinHours = 72) {
  const cutoff = new Date(Date.now() + withinHours * 3_600_000);
  return db.connectorCredential.findMany({
    where: {
      expiresAt: { lte: cutoff },
      connector: { tenantId },
    },
    select: { connectorId: true, authType: true, expiresAt: true, updatedAt: true },
  });
}

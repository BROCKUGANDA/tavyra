import { createHash, randomBytes } from "node:crypto";
import { db } from "./db";

export type EmailTokenPurpose = "verify" | "recover";
const TOKEN_TTL_MS = 30 * 60 * 1000;

function hashToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

export async function issueEmailToken(memberId: string, purpose: EmailTokenPurpose): Promise<string> {
  const token = randomBytes(32).toString("base64url");
  await db.$transaction([
    db.emailToken.updateMany({
      where: { memberId, purpose, consumedAt: null },
      data: { consumedAt: new Date() },
    }),
    db.emailToken.create({
      data: {
        memberId,
        purpose,
        tokenHash: hashToken(token),
        expiresAt: new Date(Date.now() + TOKEN_TTL_MS),
      },
    }),
  ]);
  return token;
}

export async function consumeEmailToken(token: string, purpose: EmailTokenPurpose) {
  const record = await db.emailToken.findUnique({ where: { tokenHash: hashToken(token) } });
  if (!record || record.purpose !== purpose || record.consumedAt || record.expiresAt <= new Date()) return null;
  const consumed = await db.emailToken.updateMany({
    where: { id: record.id, consumedAt: null, expiresAt: { gt: new Date() } },
    data: { consumedAt: new Date() },
  });
  if (consumed.count !== 1) return null;
  return db.member.findUnique({ where: { id: record.memberId } });
}

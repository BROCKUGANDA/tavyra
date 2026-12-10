import { z } from "zod";
import { db } from "@/lib/db";
import { can } from "@/lib/account-catalog";
import { deny, ok, parseJsonBody, staffAccount } from "@/lib/integrations/guard";
import { issueChallenge, unlinkWallet, verifyChallenge } from "@/lib/chain/wallets";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

async function memberIdForAccount(accountId: string): Promise<string | null> {
  const member = await db.member.findUnique({ where: { id: accountId } });
  return member?.id ?? null;
}

/**
 * Wallet linking is a contributor feature: any signed-in registered member
 * may manage ONLY their own wallets; staff additionally need chain.view.
 * (Previously both were required at once, which locked every account out.)
 */
async function walletAccess(request: Request) {
  const account = await staffAccount(request);
  if (!account) return { ok: false, response: deny(401, "Authentication required") } as const;
  if (!can(account.role, "chain.view") && account.role !== "member") {
    return { ok: false, response: deny(403, "Wallet access is not available for this role") } as const;
  }
  return { ok: true, account } as const;
}

/** My linked wallets (unrevoked). */
export async function GET(request: Request) {
  const gate = await walletAccess(request);
  if (!gate.ok) return gate.response;
  const memberId = await memberIdForAccount(gate.account.id);
  if (!memberId) return ok({ wallets: [], note: "Wallets link to registered contributor accounts." });
  const wallets = await db.walletAccount.findMany({
    where: { memberId, revokedAt: null },
    select: { id: true, network: true, address: true, verifiedAt: true, createdAt: true },
    orderBy: { createdAt: "asc" },
  });
  return ok({ wallets });
}

const actionSchema = z.object({
  action: z.enum(["challenge", "verify", "unlink"]),
  network: z.enum(["ethereum", "solana"]).optional(),
  address: z.string().max(64).optional(),
  signature: z.string().max(512).optional(),
  walletId: z.string().optional(),
});

/**
 * challenge → { message } (sign in wallet) → verify { link } → unlink.
 * Linking is optional and never required to submit a report.
 */
export async function POST(request: Request) {
  const gate = await walletAccess(request);
  if (!gate.ok) return gate.response;
  const memberId = await memberIdForAccount(gate.account.id);
  if (!memberId) return ok({ error: "Wallet linking needs a registered contributor account" }, 403);
  const parsedBody = await parseJsonBody(request, actionSchema);
  if (!parsedBody.ok) return parsedBody.response;
  const body = parsedBody.data;
  try {
    if (body.action === "challenge") {
      if (!body.network || !body.address) return ok({ error: "network and address required" }, 400);
      return ok({ challenge: await issueChallenge(memberId, body.network, body.address) }, 201);
    }
    if (body.action === "verify") {
      if (!body.network || !body.signature) return ok({ error: "network and signature required" }, 400);
      const wallet = await verifyChallenge(memberId, body.network, body.signature);
      return ok({ wallet: { id: wallet.id, network: wallet.network, address: wallet.address } }, 201);
    }
    if (!body.walletId) return ok({ error: "walletId required" }, 400);
    await unlinkWallet(memberId, body.walletId);
    return ok({ unlinked: true });
  } catch (error) {
    return ok({ error: error instanceof Error ? error.message.slice(0, 200) : "wallet action failed" }, 400);
  }
}

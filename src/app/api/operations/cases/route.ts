import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { can } from "@/lib/account-catalog";
import { readSession } from "@/lib/server-auth";
import { consumeRateLimit } from "@/lib/server-rate-limit";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const session = readSession(request);
  if (!session) return NextResponse.json({ error: "Sign in to open operations." }, { status: 401 });
  if (!can(session.role, "ops.view")) return NextResponse.json({ error: "Your role does not include operations access." }, { status: 403 });
  if (!consumeRateLimit(`operations:read:${session.accountId}`, 120, 60 * 1000)) {
    return NextResponse.json({ error: "Too many operations requests — try again shortly." }, { status: 429 });
  }

  try {
    const cases = await db.case.findMany({
      orderBy: { createdAt: "desc" },
      take: 100,
      include: {
        owner: { select: { id: true, name: true, org: true } },
        events: { orderBy: { createdAt: "desc" }, take: 8 },
        receipt: true,
      },
    });
    return NextResponse.json({ cases }, { headers: { "Cache-Control": "private, no-store" } });
  } catch (error) {
    console.error("[api/operations/cases] GET failed", { code: error instanceof Error ? error.name : "UnknownError" });
    return NextResponse.json({ error: "The operations registry is unavailable — try again shortly." }, { status: 500 });
  }
}

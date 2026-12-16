const HEALTH_URL = "https://tavyra.aiazimara.com/api/health";
const LANDING_URL = "https://tavyra.aiazimara.com/";
const ALERT_INTERVAL_MS = 6 * 60 * 60 * 1000;

async function inspect() {
  try {
    const res = await fetch(HEALTH_URL, {
      headers: { "User-Agent": "TAVYRA-Uptime/1.0" },
      signal: AbortSignal.timeout(15000),
    });
    let data = null;
    try {
      data = await res.json();
    } catch {}
    let landingStatus = null;
    try {
      const landing = await fetch(LANDING_URL, {
        headers: { "User-Agent": "TAVYRA-Uptime/1.0" },
        signal: AbortSignal.timeout(15000),
      });
      landingStatus = landing.status;
    } catch {}
    const ok =
      res.status === 200 &&
      data?.status === "ok" &&
      data?.database === "ok" &&
      landingStatus === 200;
    return {
      ok,
      status: res.status,
      database: data?.database ?? null,
      landingStatus,
      detail: ok
        ? "health=200 database=ok landing=200"
        : `health=${res.status} database=${data?.database ?? "unknown"} landing=${landingStatus}`,
    };
  } catch (error) {
    return {
      ok: false,
      status: 0,
      database: null,
      landingStatus: null,
      detail: `fetch error: ${error instanceof Error ? error.message : String(error)}`,
    };
  }
}

async function sendAlert(env, subject, text) {
  if (!env.RESEND_API_KEY) return "no-key";
  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${env.RESEND_API_KEY}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      from: env.ALERT_FROM || "TAVYRA Monitor <contact@aiazimara.com>",
      to: [env.ALERT_TO || "otemaach@gmail.com"],
      subject,
      text,
    }),
  });
  return res.ok ? "sent" : `error ${res.status}`;
}

async function runCheck(env, allowAlerts) {
  const result = await inspect();
  let alert = "none";
  if (allowAlerts) {
    const prev = await env.TAVYRA_UPTIME.get("status");
    const lastAlert = Number((await env.TAVYRA_UPTIME.get("last_alert_at")) ?? "0");
    const now = Date.now();
    if (!result.ok) {
      if (prev !== "down" || now - lastAlert > ALERT_INTERVAL_MS) {
        alert = await sendAlert(
          env,
          "ALERT: TAVYRA health check failed",
          `TAVYRA at ${new Date(now).toISOString()} failed: ${result.detail}\n\nEndpoint: ${HEALTH_URL}`,
        );
        await env.TAVYRA_UPTIME.put("last_alert_at", String(now));
      }
    } else if (prev === "down") {
      alert = await sendAlert(
        env,
        "RECOVERED: TAVYRA is healthy again",
        `TAVYRA recovered at ${new Date(now).toISOString()} (${result.detail}).`,
      );
      await env.TAVYRA_UPTIME.put("last_alert_at", "0");
    }
    await env.TAVYRA_UPTIME.put("status", result.ok ? "up" : "down");
    await env.TAVYRA_UPTIME.put("last_check_at", new Date(now).toISOString());
  }
  return { ...result, alert, checkedAt: new Date().toISOString() };
}

export default {
  async scheduled(event, env, ctx) {
    ctx.waitUntil(runCheck(env, true));
  },
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname === "/check") {
      const result = await runCheck(env, false);
      return Response.json(result);
    }
    if (url.pathname === "/health") {
      return Response.json({ ok: true, worker: "tavyra-uptime" });
    }
    return new Response("TAVYRA uptime monitor\n", { status: 200 });
  },
};

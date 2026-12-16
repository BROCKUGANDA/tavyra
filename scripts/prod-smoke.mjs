/**
 * Production smoke check for TAVYRA.
 * Usage: node scripts/prod-smoke.mjs [base-url]
 * Default: https://tavyra.aiazimara.com
 */
const base = (process.argv[2] ?? process.env.TAVYRA_BASE_URL ?? "https://tavyra.aiazimara.com").replace(/\/+$/, "");
const results = [];

async function check(name, fn) {
  try {
    const detail = await fn();
    results.push({ name, ok: true, detail: detail ?? "" });
  } catch (error) {
    results.push({ name, ok: false, detail: error instanceof Error ? error.message : String(error) });
  }
}

function assert(condition, message) {
  if (!condition) throw new Error(message);
}

await check("health endpoint", async () => {
  const res = await fetch(`${base}/api/health`);
  const body = await res.json();
  assert(res.status === 200, `status ${res.status}`);
  assert(body.status === "ok", `status field ${body.status}`);
  assert(body.database === "ok", `database ${body.database}`);
  return `v${body.version} db=${body.database}`;
});

await check("landing SSR (no 3D canvas)", async () => {
  const res = await fetch(`${base}/`);
  const html = await res.text();
  assert(res.status === 200, `status ${res.status}`);
  assert(html.includes('data-theme="abyss"'), "missing data-theme=abyss");
  assert(!html.includes("<canvas"), "server HTML contains canvas");
  assert(/content-security-policy/i.test([...res.headers.keys()].join(",")), "missing CSP header");
  return `${html.length} bytes`;
});

await check("public auth surface", async () => {
  const res = await fetch(`${base}/auth`);
  const html = await res.text();
  assert(res.status === 200, `status ${res.status}`);
  assert(html.includes("TAVYRA"), "missing TAVYRA shell");
  return "200";
});

await check("protected design-system guard redirects anonymous", async () => {
  const res = await fetch(`${base}/design-system/accessibility`, { redirect: "manual" });
  if ([301, 302, 303, 307, 308].includes(res.status)) {
    assert((res.headers.get("location") ?? "").includes("/auth"), "redirect target is not /auth");
    return `redirect ${res.status}`;
  }
  const html = await res.text();
  assert(
    res.status === 200 && (html.includes('http-equiv="refresh"') || html.includes("NEXT_REDIRECT")) && html.includes("/auth"),
    `expected /auth redirect, got ${res.status}`,
  );
  return "streamed redirect";
});

await check("unauthenticated APIs return 401", async () => {
  for (const path of ["/api/cases", "/api/relay/dataset"]) {
    const res = await fetch(`${base}${path}`);
    assert(res.status === 401, `${path} -> ${res.status}`);
  }
  return "/api/cases, /api/relay/dataset";
});

const failed = results.filter((r) => !r.ok);
for (const r of results) console.log(`${r.ok ? "PASS" : "FAIL"}  ${r.name}${r.detail ? ` — ${r.detail}` : ""}`);
console.log(`\n${results.length - failed.length}/${results.length} checks passed for ${base}`);
if (failed.length) process.exit(1);

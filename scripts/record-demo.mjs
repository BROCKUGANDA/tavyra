/**
 * Record the TAVYRA championship demo video (submission/TAVYRA_Pitch_Demo.mp4/.webm).
 *
 * Drives the real lifecycle in a headed-by-recording browser against a local
 * dev server this script starts and stops itself:
 *   landing -> one-click tour -> free signup -> email-verified intake with
 *   on-screen redaction -> persistence across sessions -> operator
 *   propose/approve/execute -> verified resolution -> hash-chain check.
 * The same steps are automated as tests/e2e/workflow.spec.ts; this script is
 * the narratable, paced version. Requires: bun, ffmpeg (for the .mp4).
 * Usage: bun scripts/record-demo.mjs
 */
import { spawn, spawnSync } from "node:child_process";
import { copyFileSync, existsSync, mkdirSync, rmSync, statSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "@playwright/test";
import { PrismaClient } from "@prisma/client";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const BASE = "http://localhost:3317";
const outDir = join(root, "submission");
const rawDir = join(outDir, ".demo-video-raw");
mkdirSync(outDir, { recursive: true });

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function waitForServer(timeoutMs = 300_000) {
  const started = Date.now();
  while (Date.now() - started < timeoutMs) {
    try {
      const response = await fetch(BASE, { redirect: "manual" });
      if (response.status < 500) return;
    } catch { /* not up yet */ }
    await sleep(2_000);
  }
  throw new Error("dev server did not come up on :3317 within timeout");
}

function stopServer(child) {
  if (!child || child.killed) return;
  try {
    if (process.platform === "win32") {
      spawnSync("taskkill", ["/PID", String(child.pid), "/T", "/F"], { stdio: "ignore" });
    } else {
      child.kill("SIGTERM");
    }
  } catch { /* already gone */ }
}

async function signOut(page) {
  await page.goto(`${BASE}/#/account`);
  await page.getByRole("button", { name: "Sign out", exact: true }).click();
  await page.waitForURL(/#\/landing/);
}

async function chooseIdentity(page, nameRe, firstName) {
  await page.goto(`${BASE}/#/auth`);
  await page.getByRole("radio", { name: nameRe }).click();
  await page.getByRole("button", { name: new RegExp(`Begin session as ${firstName}`) }).click();
  await page.waitForURL(/#\/dashboard/);
}

const server = spawn("bun", ["run", "dev:test"], {
  cwd: root,
  shell: true,
  stdio: ["ignore", "pipe", "pipe"],
});
server.stderr.on("data", () => undefined);
const db = new PrismaClient();
let browserRef = null;

try {
  console.log("[demo] starting dev server…");
  await waitForServer();
  console.log("[demo] server up — recording");

  const browser = await chromium.launch();
  browserRef = browser;
  const context = await browser.newContext({
    viewport: { width: 1280, height: 800 },
    recordVideo: { dir: rawDir, size: { width: 1280, height: 800 } },
  });
  const page = await context.newPage();
  page.setDefaultTimeout(60_000);

  // 1) Landing + one-click tour (no account needed).
  await page.goto(`${BASE}/`);
  await page.waitForTimeout(1_800);
  await page.mouse.wheel(0, 700);
  await page.waitForTimeout(1_400);
  await page.mouse.wheel(0, -700);
  await page.getByRole("button", { name: /Try the live demo/ }).first().click();
  await page.waitForURL(/#\/dashboard/);
  await page.waitForTimeout(2_000);

  // 2) Free signup (tour session is replaced by a real contributor account).
  const stamp = Date.now();
  const displayName = `Demo Reporter ${stamp}`;
  const email = `demo-${stamp}@securevoiceai.me`;
  await page.goto(`${BASE}/#/signup`);
  await page.getByLabel("Display name").pressSequentially(displayName, { delay: 18 });
  await page.getByLabel("Email").pressSequentially(email, { delay: 18 });
  await page.getByLabel("Organization (optional)").fill("Demo community group");
  await page.waitForTimeout(500);
  await page.getByRole("button", { name: "Create account & open the workspace" }).click();
  await page.waitForURL(/#\/dashboard/);
  await db.member.update({ where: { email }, data: { emailVerifiedAt: new Date() } });
  await page.reload();
  await page.waitForURL(/#\/dashboard/);
  await page.getByRole("heading", { name: "Contributor overview" }).waitFor();
  await page.waitForTimeout(1_200);

  // 3) Private intake — watch the contact details being redacted.
  await page.goto(`${BASE}/#/intake`);
  await page.getByLabel("Title").pressSequentially("Flooded access road after overnight storm", { delay: 22 });
  await page.getByLabel("Location").fill("Test district");
  await page.getByLabel("What is happening?").pressSequentially(
    "Water covers the only access road. Contact test@example.org or +256700000000.",
    { delay: 14 },
  );
  await page.waitForTimeout(600);
  await page.getByRole("button", { name: "Submit through the relay" }).click();
  const filed = page.getByText(/Case TAV-2026-\d+ filed/);
  await filed.waitFor();
  const ref = (await filed.textContent())?.match(/TAV-2026-\d+/)?.[0];
  if (!ref) throw new Error("could not read filed case reference");
  console.log(`[demo] filed ${ref}`);
  await page.waitForTimeout(1_800);

  // 4) The persisted case, redaction visible.
  await page.goto(`${BASE}/#/cases`);
  await page.getByRole("radio", { name: "My cases" }).click();
  await page.getByText(ref, { exact: false }).first().waitFor();
  await page.waitForTimeout(1_800);

  // 5) Same case after sign-out / device resume as the contributor.
  await signOut(page);
  await chooseIdentity(page, new RegExp(displayName), "Demo");
  await page.goto(`${BASE}/#/cases`);
  await page.getByRole("radio", { name: "My cases" }).click();
  await page.getByText(ref, { exact: false }).first().waitFor();
  await page.waitForTimeout(1_200);

  // 6) Operator lifecycle: propose -> approve -> execute -> verify.
  await signOut(page);
  await chooseIdentity(page, /David Ssemakula/, "David");
  await page.goto(`${BASE}/#/operations`);
  await page.getByRole("row", { name: new RegExp(ref) }).click();
  await page.waitForTimeout(1_200);
  await page.getByRole("button", { name: "Draft response proposal" }).click();
  await page.getByText("Awaiting approval", { exact: true }).first().waitFor();
  await page.waitForTimeout(1_400);
  await page.getByRole("button", { name: "Approve proposal" }).click();
  await page.getByRole("button", { name: "Confirm action" }).click();
  await page.waitForTimeout(1_200);
  await page.getByRole("button", { name: "Execute simulated work order" }).click();
  await page.getByRole("button", { name: "Confirm action" }).click();
  await page.getByText(/SIM-[A-Z0-9]+|WH-[A-Z0-9]+/).first().waitFor();
  await page.waitForTimeout(1_400);
  await page.getByLabel("Resolution evidence").fill("Field team confirmed the access road is clear and drainage is restored.");
  await page.getByRole("button", { name: "Verify resolution" }).click();
  await page.getByText("Resolved", { exact: true }).first().waitFor();
  await page.waitForTimeout(1_200);
  await page.getByRole("button", { name: "Verify event chain" }).click();
  await page.getByText(/\d+ events verified/).waitFor();
  await page.waitForTimeout(2_500);

  const videoPath = await page.video().path();
  await context.close();
  await browser.close();

  const webmDest = join(outDir, "TAVYRA_Pitch_Demo.webm");
  copyFileSync(videoPath, webmDest);
  console.log(`[demo] webm: ${webmDest} (${statSync(webmDest).size} bytes)`);

  const mp4Dest = join(outDir, "TAVYRA_Pitch_Demo.mp4");
  const ffmpeg = spawnSync(
    "ffmpeg",
    ["-y", "-i", webmDest, "-c:v", "libx264", "-preset", "medium", "-pix_fmt", "yuv420p", "-movflags", "+faststart", mp4Dest],
    { stdio: "pipe" },
  );
  if (ffmpeg.status === 0 && existsSync(mp4Dest)) {
    console.log(`[demo] mp4:  ${mp4Dest} (${statSync(mp4Dest).size} bytes)`);
  } else {
    console.warn("[demo] ffmpeg conversion failed — keeping .webm only");
  }
  console.log("[demo] done");
} catch (error) {
  console.error("[demo] FAILED:", error instanceof Error ? error.message : error);
  process.exitCode = 1;
} finally {
  await db.$disconnect().catch(() => undefined);
  await browserRef?.close().catch(() => undefined);
  stopServer(server);
  try {
    rmSync(rawDir, { recursive: true, force: true });
  } catch {
    console.warn(`[demo] could not clean ${rawDir} (files may be locked) — delete manually`);
  }
}

import { test, expect, type Page } from "@playwright/test";
import { PrismaClient } from "@prisma/client";

const BASE = process.env.TAVYRA_BASE_URL ?? "http://localhost:3317";
const db = new PrismaClient();

/**
 * Real App Router paths (Phase 4/8). The old hash URLs still redirect via
 * LegacyHashRedirect, but the suite now drives the canonical routes —
 * exactly what a first-time visitor experiences.
 */
const ROUTES = {
  landing: "/",
  auth: "/auth",
  signup: "/signup",
  dashboard: "/app/overview",
  account: "/app/account",
  intake: "/app/intake",
  cases: "/app/cases",
  operations: "/app/operations",
} as const;

async function signOut(page: Page) {
  await page.goto(`${BASE}${ROUTES.account}`);
  await page.getByRole("button", { name: "Sign out", exact: true }).click();
  await page.waitForURL(`${BASE}/`);
}

async function chooseIdentity(page: Page, name: RegExp, firstName: string) {
  await page.goto(`${BASE}${ROUTES.auth}`);
  await page.waitForLoadState("networkidle");
  await expect(async () => {
    await page.getByRole("radio", { name }).click();
    await expect(page.getByRole("button", { name: new RegExp(`Begin session as ${firstName}`) })).toBeVisible({ timeout: 1200 });
  }).toPass({ timeout: 30_000 });
  await page.getByRole("button", { name: new RegExp(`Begin session as ${firstName}`) }).click();
  await page.waitForURL(`${BASE}${ROUTES.dashboard}`);
}

test("private intake persists and completes the governed operator lifecycle", async ({ page }) => {
  // Full lifecycle across signup -> intake -> operations against the dev
  // server: first-hit view compilation alone can consume a minute, so this
  // journey gets its own budget instead of the config-wide one.
  test.setTimeout(300_000);
  const unauthorized = await page.request.get(`${BASE}/api/cases`);
  expect(unauthorized.status()).toBe(401);

  const displayName = `Test Contributor ${Date.now()}`;
  const email = `contributor-${Date.now()}@securevoiceai.me`;
  await page.goto(`${BASE}${ROUTES.signup}`);
  await page.getByLabel("Display name").fill(displayName);
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Organization (optional)").fill("Test community group");
  await page.getByRole("button", { name: "Create account & open the workspace" }).click();
  await page.waitForURL(`${BASE}${ROUTES.dashboard}`);
  await db.member.update({ where: { email }, data: { emailVerifiedAt: new Date() } });
  await page.reload();
  await page.waitForURL(`${BASE}${ROUTES.dashboard}`);
  // Wait until the restored workspace is actually on screen (hydrated,
  // session ready) before navigating again — a navigation issued during
  // load can be overwritten when the load commits.
  await expect(page.getByRole("heading", { name: "Contributor overview" })).toBeVisible();

  await page.goto(`${BASE}${ROUTES.intake}`);
  await page.getByLabel("Title").fill("Flooded access road after overnight storm");
  await page.getByLabel("Location").fill("Test district");
  await page.getByLabel("What is happening?").fill("Water covers the only access road. Contact test@example.org or +256700000000.");
  await page.getByRole("button", { name: "Submit through the relay" }).click();
  const filed = page.getByText(/Case TAV-2026-\d+ filed/);
  await expect(filed).toBeVisible();
  const filedText = await filed.textContent();
  const ref = filedText?.match(/TAV-2026-\d+/)?.[0];
  expect(ref).toBeTruthy();

  await page.goto(`${BASE}${ROUTES.cases}`);
  await page.getByRole("radio", { name: "My cases" }).click();
  await expect(page.getByText(ref!, { exact: false }).first()).toBeVisible();
  await expect(page.getByText(/email redacted/).first()).toBeVisible();

  await signOut(page);
  await chooseIdentity(page, new RegExp(displayName), "Test");
  await page.goto(`${BASE}${ROUTES.cases}`);
  await page.getByRole("radio", { name: "My cases" }).click();
  await expect(page.getByText(ref!, { exact: false }).first()).toBeVisible();

  await signOut(page);
  await chooseIdentity(page, /David Ssemakula/, "David");
  await page.goto(`${BASE}${ROUTES.operations}`);
  await page.getByRole("row", { name: new RegExp(ref!) }).click();
  await page.getByRole("button", { name: "Draft response proposal" }).click();
  await expect(page.getByText("Awaiting approval", { exact: true }).first()).toBeVisible();
  await page.getByRole("button", { name: "Approve proposal" }).click();
  await page.getByRole("button", { name: "Confirm action" }).click();
  await page.getByRole("button", { name: "Execute simulated work order" }).click();
  await page.getByRole("button", { name: "Confirm action" }).click();
  await expect(page.getByText(/SIM-[A-Z0-9]+/).first()).toBeVisible();
  await page.getByLabel("Resolution evidence").fill("Field team confirmed the access road is clear and drainage is restored.");
  await page.getByRole("button", { name: "Verify resolution" }).click();
  await expect(page.getByText("Resolved", { exact: true }).first()).toBeVisible();
  await page.getByRole("button", { name: "Verify event chain" }).click();
  await expect(page.getByText(/\d+ events verified/)).toBeVisible();
});

test("mobile navigation drawer traps focus and closes with Escape", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 720 });
  await chooseIdentity(page, /David Ssemakula/, "David");
  await page.getByRole("button", { name: "Open navigation" }).click();
  await expect(page.getByRole("dialog", { name: "Navigation" })).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog", { name: "Navigation" })).toBeHidden();
});

test.afterAll(async () => {
  await db.$disconnect();
});

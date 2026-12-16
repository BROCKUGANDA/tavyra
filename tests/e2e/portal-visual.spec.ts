/**
 * TAVYRA portal — screenshot regression suite (Playwright).
 *
 * Runs against the dev/preview server. Each major internal route is captured
 * in all three themes at desktop + mobile widths; baseline images live in
 * tests/e2e/portal-visual.spec.ts-snapshots/. Review diffs as part of every
 * design-system PR.
 *
 * Phase 4/8: views are addressed by their real App Router hrefs (below),
 * matching what a first-time visitor loads — no hash URLs.
 *
 * Execute: bun run test:e2e
 * Update baselines: bunx playwright test --update-snapshots
 */
import { test, expect, type Page } from "@playwright/test";
import { PrismaClient } from "@prisma/client";

const seedDb = new PrismaClient();

const BASE = process.env.TAVYRA_BASE_URL ?? "http://localhost:3317";

/** Legacy view id → real href (kept in sync with src/lib/route-permissions.ts). */
const VIEW_HREFS: Record<string, string> = {
  "admin/overview": "/design-system",
  "admin/foundations": "/design-system/foundations",
  "admin/themes": "/design-system/themes",
  "admin/colors": "/design-system/colors",
  "admin/typography": "/design-system/typography",
  "admin/icons": "/design-system/icons",
  "admin/glyphs": "/design-system/glyphs",
  "admin/motion": "/design-system/motion",
  "admin/components": "/design-system/components",
  "admin/patterns": "/design-system/patterns",
  "admin/assets": "/design-system/asset-registry",
  "admin/3d": "/design-system/3d",
  "admin/accessibility": "/design-system/accessibility",
  relay3d: "/app/relay3d",
  operations: "/app/operations",
  accessibility: "/accessibility",
};
const VIEWS = Object.keys(VIEW_HREFS);
const THEMES = ["abyss", "porcelain", "obsidian"] as const;

async function signInDemo(page: Page) {
  await page.goto(`${BASE}/auth`);
  await page.waitForLoadState("networkidle");
  await expect(async () => {
    await page.getByRole("radio", { name: /Amara Okonjo/ }).click();
    await expect(page.getByRole("button", { name: /Begin session as Amara/ })).toBeVisible({ timeout: 1200 });
  }).toPass({ timeout: 30_000 });
  await page.getByRole("button", { name: /Begin session as Amara/ }).click();
  await page.waitForURL(`${BASE}/app/overview`);
}

async function gotoView(page: Page, view: string) {
  await signInDemo(page);
  await page.goto(`${BASE}${VIEW_HREFS[view]}`);
  await page.waitForSelector("#tvy-main");
  await page.waitForLoadState("networkidle");
  if (view === "relay3d" || view === "admin/3d") {
    // The 3D surface is dynamically imported after hydration; wait until the
    // canvas (or WebGL fallback SVG) is mounted so the canvas mask is stable.
    await page
      .locator("canvas, [role='img'][aria-label='Static relay diagram of the loaded dataset']")
      .first()
      .waitFor({ state: "visible", timeout: 60_000 });
  }
}

/** Regions that change between runs (live case rows, WebGL canvas). */
function volatileMasks(page: Page, view?: string) {
  if (view === "relay3d" || view === "admin/3d") return [page.locator("canvas"), page.locator("[data-relay-dataset]")];
  return [page.locator('[aria-labelledby="tvy-live-operations"]')];
}

test.describe("TAVYRA design-system portal — visual regression", () => {
  // Baselines are captured on Windows/Chromium (the filenames carry -win32).
  // Font rasterization differs on other platforms, so run only where matching
  // baselines exist instead of reporting false regressions.
  test.skip(process.platform !== "win32", "Visual baselines are captured on Windows/Chromium.");
  for (const theme of THEMES) {
    test.describe(`${theme} environment`, () => {
      test.beforeEach(async ({ page }) => {
        await page.addInitScript((t) => {
          localStorage.setItem("tvy-theme", t);
          localStorage.setItem("tvy-motion", "off"); // deterministic captures
        }, theme);
      });

      for (const view of VIEWS) {
        test(`route ${VIEW_HREFS[view]} matches baseline`, async ({ page }) => {
          test.setTimeout(300_000);
          await gotoView(page, view);
          const mask = view === "relay3d" || view === "admin/3d" || view === "operations" ? volatileMasks(page, view) : [];
          await expect(page).toHaveScreenshot(`${theme}-${view}.png`, {
            fullPage: false,
            mask,
            maxDiffPixelRatio: 0.02,
          });
        });
      }
    });
  }

  test.describe("responsive + interaction snapshots", () => {
    test.use({ viewport: { width: 390, height: 844 } });
    test("mobile operations workspace", async ({ page }) => {
      await page.addInitScript(() => {
        localStorage.setItem("tvy-theme", "abyss");
        localStorage.setItem("tvy-motion", "off");
      });
      await gotoView(page, "operations");
      await expect(page).toHaveScreenshot("mobile-operations.png", { mask: volatileMasks(page) });
    });
  });

  test.describe("functional guards captured visually", () => {
    test("irreversible approval shows the confirmation gate", async ({ page }) => {
      await page.addInitScript(() => {
        localStorage.setItem("tvy-theme", "abyss");
        localStorage.setItem("tvy-motion", "off");
      });
      // Self-arranging: the gate only exists for a selected case in the
      // `proposed` stage, so seed one deterministically instead of relying
      // on whatever the dev DB happens to contain.
      const stamp = Date.now();
      const ownerId = `acc-mbr-gate-${stamp}`;
      const caseId = `case-gate-${stamp}`;
      await seedDb.member.upsert({
        where: { id: ownerId },
        // RLS (Phase 2) requires the tenant stamp on insert — the app role
        // cannot write tenant-less rows (verified: PG error 42501).
        create: { id: ownerId, name: "Gate Probe", email: `gate-${stamp}@example.org`, tenantId: "tavyra-default" },
        update: {},
      });
      await seedDb.case.upsert({
        where: { id: caseId },
        create: {
          id: caseId,
          ref: `TAV-GATE-${stamp}`,
          tenantId: "tavyra-default",
          ownerId,
          title: "Gate probe — proposed response",
          category: "Flooding",
          location: "Gate district",
          channel: "Resident app",
          stage: "proposed",
          status: "Awaiting approval",
          proposal: "Dispatch a flooding response (probe proposal for the approval-gate visual).",
          approvalStatus: "pending",
        },
        update: {},
      });
      try {
        await gotoView(page, "operations");
        await page.getByRole("row", { name: new RegExp(`TAV-GATE-${stamp}`) }).click();
        await page.getByRole("button", { name: "Approve proposal" }).click();
        await expect(page.getByRole("dialog", { name: "Confirm approval" })).toBeVisible();
        await expect(page).toHaveScreenshot("approval-gate.png", { mask: volatileMasks(page) });
      } finally {
        await seedDb.case.deleteMany({ where: { id: caseId } });
        await seedDb.member.deleteMany({ where: { id: ownerId } });
      }
    });

    test("error state renders the branded panel", async ({ page }) => {
      await gotoView(page, "admin/patterns");
      await expect(page.getByText("EXTERNAL_PROVIDER_UNAVAILABLE").first()).toBeVisible();
    });

    test.afterAll(async () => {
      await seedDb.$disconnect();
    });

    test("theme switch propagates without reload", async ({ page }) => {
      await gotoView(page, "admin/themes");
      await page.getByRole("button", { name: /Apply/ }).first().click();
      await expect(page.locator("html")).toHaveAttribute("data-theme", /porcelain|obsidian/);
    });
  });
});

/**
 * TAVYRA portal — screenshot regression suite (Playwright).
 *
 * Runs against the dev/preview server. Each major internal route is captured
 * in all three themes at desktop + mobile widths; baseline images live in
 * tests/__screenshots__/. Review diffs as part of every design-system PR.
 *
 * Execute: npx playwright test tests/e2e/portal-visual.spec.ts
 * Update baselines: npx playwright test --update-snapshots
 */
import { test, expect, type Page } from "@playwright/test";

const BASE = process.env.TAVYRA_BASE_URL ?? "http://localhost:3317";
const VIEWS = [
  "admin/overview", "admin/foundations", "admin/themes", "admin/colors", "admin/typography",
  "admin/icons", "admin/glyphs", "admin/motion", "relay3d", "admin/components",
  "admin/patterns", "operations", "accessibility", "admin/assets",
] as const;
const THEMES = ["abyss", "porcelain", "obsidian"] as const;

async function signInDemo(page: Page) {
  await page.goto(`${BASE}/#/auth`);
  await page.getByRole("radio", { name: /Amara Okonjo/ }).click();
  await page.getByRole("button", { name: /Begin session as Amara/ }).click();
  await page.waitForURL(/#\/dashboard/);
}

async function gotoView(page: Page, view: string) {
  await signInDemo(page);
  await page.goto(`${BASE}/#/${view}`);
  await page.waitForSelector("#tvy-main");
  await page.waitForLoadState("networkidle");
}

/** Regions that change between runs (live case rows, WebGL canvas). */
function volatileMasks(page: Page, view?: string) {
  if (view === "relay3d") return [page.locator("canvas")];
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
        test(`route #/${view} matches baseline`, async ({ page }) => {
          await gotoView(page, view);
          const mask = view === "relay3d" || view === "operations" ? volatileMasks(page, view) : [];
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
      await gotoView(page, "operations");
      const approve = page.getByRole("button", { name: "Approve", exact: true });
      await approve.click();
      await expect(page.getByText("Confirm authorization")).toBeVisible();
      await expect(page).toHaveScreenshot("approval-gate.png", { mask: volatileMasks(page) });
    });

    test("error state renders the branded panel", async ({ page }) => {
      await gotoView(page, "admin/patterns");
      await expect(page.getByText("EXTERNAL_PROVIDER_UNAVAILABLE").first()).toBeVisible();
    });

    test("theme switch propagates without reload", async ({ page }) => {
      await gotoView(page, "admin/themes");
      await page.getByRole("button", { name: /Apply/ }).first().click();
      await expect(page.locator("html")).toHaveAttribute("data-theme", /porcelain|obsidian/);
    });
  });
});

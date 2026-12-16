import { test, expect, request, type Page } from "@playwright/test";
import { PrismaClient } from "@prisma/client";

const BASE = process.env.TAVYRA_BASE_URL ?? "http://localhost:3317";
const db = new PrismaClient();

async function signInDemo(page: Page, name: RegExp = /Amara Okonjo/, first = "Amara") {
  await page.goto(`${BASE}/auth`);
  await page.waitForLoadState("networkidle");
  await expect(async () => {
    await page.getByRole("radio", { name }).click();
    await expect(page.getByRole("button", { name: new RegExp(`Begin session as ${first}`) })).toBeVisible({ timeout: 1200 });
  }).toPass({ timeout: 30_000 });
  await page.getByRole("button", { name: new RegExp(`Begin session as ${first}`) }).click();
  await page.waitForURL(`${BASE}/app/overview`);
}

test.describe("design-system routes & documentation", () => {
  test.beforeEach(async ({ page }) => {
    test.setTimeout(300_000);
    await signInDemo(page);
  });

  test("new design-system routes render real documentation surfaces", async ({ page }) => {
    await page.goto(`${BASE}/design-system/accessibility`);
    await expect(page.getByRole("heading", { name: "Accessibility" }).first()).toBeVisible();

    await page.goto(`${BASE}/design-system/colors`);
    await expect(page.getByRole("heading", { name: /Token inspector/ })).toBeVisible();
    expect(await page.locator('button:has-text("--tvy-color-")').count()).toBeGreaterThan(20);
    await expect(page.getByRole("cell", { name: "color.text.primary" })).toBeVisible();
    await expect(page.locator('[aria-label="Live contrast verification"]').getByText("PASS").first()).toBeVisible();
    await expect(page.getByText("card-1")).toHaveCount(0);

    await page.goto(`${BASE}/design-system/3d`);
    await expect(page.getByRole("heading", { name: "The Living Relay" })).toBeVisible();
  });

  test("unauthenticated design-system route redirects to /auth", async ({ browser }) => {
    const context = await browser.newContext();
    try {
      const anonPage = await context.newPage();
      await anonPage.goto(`${BASE}/design-system/accessibility`);
      await expect(anonPage).toHaveURL(/\/auth/, { timeout: 15_000 });
    } finally {
      await context.close();
    }
  });

  test("theme inspection switches computed tokens without reload", async ({ page }) => {
    await page.goto(`${BASE}/design-system/colors`);
    const before = await page.evaluate(() => getComputedStyle(document.body).backgroundColor);
    await page.getByRole("radio", { name: "PORCELAIN" }).click();
    await expect(page.locator("html")).toHaveAttribute("data-theme", "porcelain");
    const after = await page.evaluate(() => getComputedStyle(document.body).backgroundColor);
    expect(after).not.toBe(before);
    expect(after).toBe("rgb(244, 242, 235)");
    await page.getByRole("radio", { name: "ABYSS" }).click();
    await expect(page.locator("html")).toHaveAttribute("data-theme", "abyss");
  });
});

test.describe("3D Living Relay fallbacks", () => {
  test("WebGL disabled renders the data-grounded static SVG and dataset table", async ({ page }) => {
    test.setTimeout(300_000);
    await page.addInitScript(() => {
      const orig = HTMLCanvasElement.prototype.getContext;
      HTMLCanvasElement.prototype.getContext = function (this: HTMLCanvasElement, type: string, ...rest: unknown[]) {
        if (String(type).startsWith("webgl")) return null;
        return (orig as (t: string, ...a: unknown[]) => unknown).call(this, type, ...rest);
      } as typeof HTMLCanvasElement.prototype.getContext;
    });
    await signInDemo(page);
    await page.goto(`${BASE}/design-system/3d`);
    await expect(page.getByRole("img", { name: "Static relay diagram of the loaded dataset" }).first()).toBeVisible();
    await expect(page.getByRole("table", { name: "Living Relay dataset" })).toBeVisible();
    await expect(page.locator("canvas")).toHaveCount(0);
  });

  test("WebGL enabled mounts the scene canvas", async ({ page }) => {
    test.setTimeout(300_000);
    await signInDemo(page);
    await page.goto(`${BASE}/design-system/3d`);
    await expect(page.locator("canvas").first()).toBeVisible({ timeout: 30_000 });
    await expect(page.getByRole("table", { name: "Living Relay dataset" })).toBeVisible();
  });
});

test.describe("keyboard, screen reader and hydration", () => {
  test("skip link is first tab stop; dialog traps focus and Escape restores it", async ({ page }) => {
    test.setTimeout(300_000);
    await signInDemo(page);
    await page.goto(`${BASE}/design-system/components`);
    await page.waitForSelector("#tvy-main");
    await page.waitForLoadState("networkidle");
    await page.keyboard.press("Tab");
    await expect(page.getByRole("link", { name: "Skip to main content" })).toBeFocused();

    const trigger = page.getByRole("button", { name: "Dialog", exact: true });
    await trigger.click();
    const dialog = page.getByRole("dialog", { name: "Assign case" });
    await expect(dialog).toBeVisible();
    for (let i = 0; i < 5; i++) await page.keyboard.press("Tab");
    const focusInside = await page.evaluate(() => {
      const d = document.querySelector('[role="dialog"]');
      return Boolean(d && document.activeElement && d.contains(document.activeElement));
    });
    expect(focusInside).toBe(true);
    await page.keyboard.press("Escape");
    await expect(dialog).toBeHidden();
    await expect(trigger).toBeFocused();
  });

  test("command palette opens with Control+K, filters and closes with Escape", async ({ page }) => {
    test.setTimeout(300_000);
    await signInDemo(page);
    await page.goto(`${BASE}/app/overview`);
    await page.waitForSelector("#tvy-main");
    await page.waitForLoadState("networkidle");
    await page.keyboard.press("Control+k");
    const palette = page.getByRole("dialog", { name: "Command palette" });
    await expect(palette).toBeVisible();
    await page.getByPlaceholder("Search views, themes, components and actions…").fill("theme");
    await expect(palette.getByText(/Switch theme/i).first()).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(palette).toBeHidden();
  });

  test("accessibility page announces status and exposes switch semantics", async ({ page }) => {
    test.setTimeout(300_000);
    await signInDemo(page);
    await page.goto(`${BASE}/design-system/accessibility`);
    await page.getByRole("button", { name: "Announce completion" }).click();
    const live = page.locator('[aria-live="polite"]').filter({ hasText: "Agent run ASM-3301 completed" }).first();
    await expect(live).toBeVisible();
    await expect(page.getByRole("switch", { name: "Third" })).toHaveAttribute("aria-checked", /true|false/);
  });

  test("hydration console is clean and landing server HTML excludes 3D canvas", async ({ page }) => {
    test.setTimeout(300_000);
    const problems: string[] = [];
    page.on("console", (msg) => {
      if (/hydrat|did not match|Text content does not match/i.test(msg.text())) problems.push(msg.text());
    });
    page.on("pageerror", (err) => {
      if (/hydrat|did not match|Text content does not match/i.test(err.message)) problems.push(err.message);
    });

    const res = await page.request.get(`${BASE}/`);
    expect(res.status()).toBe(200);
    const html = await res.text();
    expect(html).toContain('data-theme="abyss"');
    expect(html).not.toContain("<canvas");

    await page.goto(`${BASE}/`);
    await signInDemo(page);
    await page.goto(`${BASE}/design-system`);
    await page.goto(`${BASE}/design-system/3d`);
    await expect(page.getByRole("heading", { name: "The Living Relay" })).toBeVisible();
    expect(problems).toEqual([]);
  });
});

test.describe("reduced motion", () => {
  test.use({ reducedMotion: "reduce" });

  test("prefers-reduced-motion disables motion globally and reports it in preferences", async ({ page }) => {
    test.setTimeout(300_000);
    await page.goto(`${BASE}/`);
    await expect(page.locator("html")).toHaveAttribute("data-motion", "off");
    const transitionDuration = await page.evaluate(() => {
      const el = document.querySelector(".tvy-skip-link");
      return el ? getComputedStyle(el).transitionDuration : "";
    });
    expect(["0.01ms", "0s", "1e-05s", "0.00001s"]).toContain(transitionDuration);

    await signInDemo(page);
    await page.goto(`${BASE}/design-system/motion`);
    await expect(page.getByRole("switch", { name: "Interface motion" })).toHaveAttribute("aria-checked", "false");
  });
});

test.describe("dedicated mobile experiences", () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true });

  test("mobile navigation, case workspace drawer and overflow checks", async ({ page }) => {
    test.setTimeout(300_000);
    await signInDemo(page);
    await expect(page.getByRole("button", { name: "Open navigation" })).toBeVisible();
    await expect(page.locator('aside[aria-label="Primary navigation"]')).toBeHidden();

    await page.goto(`${BASE}/app/cases`);
    await page.getByRole("row", { name: /TAV-2026-0412/ }).first().click();
    const workspace = page.getByRole("dialog", { name: "TAV-2026-0412" });
    await expect(workspace).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(workspace).toBeHidden();

    await page.goto(`${BASE}/app/integrations`);
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    expect(overflow).toBeLessThanOrEqual(1);
  });
});

test.describe("haptics progressive enhancement", () => {
  test("haptic confirmation fires only when enabled and supported", async ({ page }) => {
    test.setTimeout(300_000);
    await page.addInitScript(() => {
      const w = window as unknown as { __vib?: number[] };
      w.__vib = [];
      Object.defineProperty(navigator, "vibrate", {
        configurable: true,
        value: (pattern: number | number[]) => {
          w.__vib?.push(Array.isArray(pattern) ? pattern[0] : pattern);
          return true;
        },
      });
    });
    await signInDemo(page);
    await page.goto(`${BASE}/app/account`);
    const hapticSwitch = page.getByRole("switch", { name: "Haptic feedback" });
    if ((await hapticSwitch.getAttribute("aria-checked")) !== "true") await hapticSwitch.click();
    await expect(hapticSwitch).toHaveAttribute("aria-checked", "true");

    await page.goto(`${BASE}/design-system/components`);
    await page.getByRole("button", { name: "Confirmation (consequential)" }).click();
    const dialog = page.getByRole("dialog", { name: "Confirm consequential action" });
    await dialog.getByRole("button", { name: "Confirm", exact: true }).click();
    const count = await page.evaluate(() => (window as unknown as { __vib?: number[] }).__vib?.length ?? 0);
    expect(count).toBeGreaterThan(0);
  });

  test("missing Vibration API degrades silently", async ({ page }) => {
    test.setTimeout(300_000);
    const errors: string[] = [];
    page.on("pageerror", (e) => errors.push(e.message));
    await page.addInitScript(() => {
      Object.defineProperty(navigator, "vibrate", { configurable: true, value: undefined });
    });
    await signInDemo(page);
    await page.goto(`${BASE}/app/account`);
    const hapticSwitch = page.getByRole("switch", { name: "Haptic feedback" });
    if ((await hapticSwitch.getAttribute("aria-checked")) !== "true") await hapticSwitch.click();

    await page.goto(`${BASE}/design-system/components`);
    await page.getByRole("button", { name: "Confirmation (consequential)" }).click();
    const dialog = page.getByRole("dialog", { name: "Confirm consequential action" });
    await dialog.getByRole("button", { name: "Confirm", exact: true }).click();
    await expect(page.getByText("Action approved").first()).toBeVisible();
    expect(errors).toEqual([]);
  });
});

test.describe("loading lifecycle and network boundary", () => {
  test("delayed loader, cancel, timeout escalation and retry", async ({ page }) => {
    test.setTimeout(300_000);
    await signInDemo(page);
    await page.goto(`${BASE}/design-system/patterns`);

    await page.getByRole("button", { name: "Start slow operation" }).click();
    await expect(page.getByText("Slow operation", { exact: true })).toBeVisible({ timeout: 1500 });
    await page.getByRole("button", { name: "Cancel", exact: true }).click();
    await expect(page.getByText("Operation cancelled.")).toBeVisible();

    await page.getByRole("button", { name: "Timeout operation" }).click();
    await expect(page.getByRole("button", { name: "Reconnect" })).toBeVisible({ timeout: 2000 });
    await expect(page.getByText("CONNECTION_UNAVAILABLE").first()).toBeVisible();
    await page.getByRole("button", { name: "Reconnect" }).click();
    // Retry restarts the attempt; cancel it to leave the demo idle.
    await expect(page.getByRole("button", { name: "Cancel", exact: true })).toBeVisible({ timeout: 1500 });
    await page.getByRole("button", { name: "Cancel", exact: true }).click();
    await expect(page.getByText("Timeout operation cancelled.")).toBeVisible();
  });

  test("network boundary contains a failed request and recovers on retry", async ({ page }) => {
    test.setTimeout(300_000);
    await signInDemo(page);
    await page.goto(`${BASE}/design-system/patterns`);
    await expect(page.getByText("Request completed normally — the boundary is idle.")).toBeVisible();
    await page.getByRole("button", { name: "Simulate network failure" }).click();
    await expect(page.getByRole("button", { name: "Reconnect" }).first()).toBeVisible();
    await page.getByRole("button", { name: "Reconnect" }).first().click();
    await expect(page.getByText("Request completed normally — the boundary is idle.", { exact: true })).toBeVisible();
  });
});

test.describe("live relay dataset endpoint", () => {
  test("returns seeded geocoded cases and rejects unauthenticated requests", async ({ page }) => {
    test.setTimeout(300_000);
    const stamp = Date.now();
    const ownerId = `acc-mbr-relay-${stamp}`;
    const caseId = `case-relay-${stamp}`;
    await db.tenant.upsert({
      where: { id: "tavyra-default" },
      create: { id: "tavyra-default", name: "TAVYRA Default Tenant" },
      update: {},
    });
    await db.member.upsert({
      where: { id: ownerId },
      create: { id: ownerId, name: "Relay Probe", email: `relay-${stamp}@example.org`, tenantId: "tavyra-default" },
      update: {},
    });
    await db.case.create({
      data: {
        id: caseId,
        ref: `TAV-LIVE-${stamp}`,
        tenantId: "tavyra-default",
        ownerId,
        title: "Seeded geocoded relay case",
        category: "Flooding",
        location: "Kampala",
        channel: "Resident app",
        stage: "resolved",
        status: "Resolved",
        priority: "elevated",
        riskScore: 80,
        latitude: 0.3476,
        longitude: 32.5825,
      },
    });
    try {
      await signInDemo(page);
      const res = await page.request.get(`${BASE}/api/relay/dataset`);
      expect(res.status()).toBe(200);
      const json = (await res.json()) as { source: string; nodes: Array<{ id: string; kind: string; lat: number; lon: number }> };
      expect(json.source).toBe("live");
      const node = json.nodes.find((n) => n.id === `case-${caseId}`);
      expect(node).toBeDefined();
      expect(node?.kind).toBe("resolved");
      expect(node?.lat).toBe(0.3476);
      expect(node?.lon).toBe(32.5825);

      const anon = await request.newContext();
      try {
        const unauth = await anon.get(`${BASE}/api/relay/dataset`);
        expect(unauth.status()).toBe(401);
      } finally {
        await anon.dispose();
      }
    } finally {
      await db.case.deleteMany({ where: { id: caseId } });
      await db.member.deleteMany({ where: { id: ownerId } });
    }
  });
});

test.afterAll(async () => {
  await db.$disconnect();
});

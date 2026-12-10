import path from "node:path";
import { defineConfig, devices } from "@playwright/test";

export default defineConfig({
  testDir: "./tests/e2e",
  fullyParallel: false,
  workers: 1,
  timeout: 120_000,
  expect: { timeout: 15_000 },
  reporter: "list",
  use: {
    baseURL: process.env.TAVYRA_BASE_URL ?? "http://localhost:3317",
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
    viewport: { width: 1280, height: 800 },
  },
  projects: [
    { name: "chromium", use: { ...devices["Desktop Chrome"] } },
  ],
  webServer: process.env.TAVYRA_BASE_URL ? undefined : {
    command: "bun run dev:test",
    env: { NODE_PATH: path.resolve(process.cwd(), "node_modules") },
    url: "http://localhost:3317",
    reuseExistingServer: false,
    timeout: 120_000,
  },
});

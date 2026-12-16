import { defineConfig } from "vitest/config";
import path from "node:path";
import { fileURLToPath } from "node:url";

const rootDir = path.dirname(fileURLToPath(import.meta.url));

export default defineConfig({
  test: {
    include: ["tests/**/*.test.{ts,tsx}", "packages/tavyra-design-system/tests/**/*.test.{ts,tsx}"],
    environment: "node",
  },
  resolve: {
    alias: {
      "@": path.resolve(rootDir, "src"),
      "@tavyra": path.resolve(rootDir, "packages/tavyra-design-system"),
    },
  },
});

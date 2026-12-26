import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

const rootDir = dirname(fileURLToPath(import.meta.url));

export default defineConfig({
  resolve: {
    alias: {
      "@plico-ai/core": resolve(rootDir, "packages/core/src/index.ts"),
      "@plico-ai/cli": resolve(rootDir, "packages/cli/src/index.ts"),
      "@plico-ai/runtime": resolve(rootDir, "packages/runtime/src/index.ts"),
      "@plico-ai/server": resolve(rootDir, "packages/server/src/index.ts"),
    },
  },
  test: {
    include: ["packages/**/*.test.{ts,tsx}", "examples/**/*.test.ts", "scripts/**/*.test.mjs"],
    environment: "node",
    setupFiles: [resolve(rootDir, "vitest.setup.ts")],
    // Integration tests can exceed the 5s default on a busy machine. Keep this above the
    // vi.waitFor default in vitest.setup.ts so a failed wait reports its own assertion.
    testTimeout: 15_000,
  },
});

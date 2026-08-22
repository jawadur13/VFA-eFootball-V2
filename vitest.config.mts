import { defineConfig } from "vitest/config";
import { fileURLToPath } from "node:url";

/**
 * Unit tests for pure logic only — the round-robin generator, rulebook
 * numbering, tie-break helpers. Database behaviour is verified by the scripts in
 * `scripts/` against a real Postgres (no Docker on this machine).
 * See docs/audit/14-build-execution-plan.md §0.1.
 */
export default defineConfig({
  test: {
    include: ["src/**/*.test.ts"],
    environment: "node",
  },
  resolve: {
    alias: {
      "@": fileURLToPath(new URL("./src", import.meta.url)),
    },
  },
});

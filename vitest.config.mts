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
    coverage: {
      provider: "v8",
      // The logic worth measuring: pure helpers and server modules.
      include: ["src/lib/**", "src/server/**"],
      exclude: ["**/*.test.ts", "src/lib/database.types.ts"],
      reporter: ["text-summary"],
    },
  },
  resolve: {
    alias: {
      "@": fileURLToPath(new URL("./src", import.meta.url)),
      /*
        `server-only` is a build-time guard with no runtime behaviour and no
        resolvable export outside a bundler, so a module that correctly declares
        itself server-only cannot be imported here at all. Stubbing it makes
        those modules testable and gives up nothing: `next build` still resolves
        the real package, and still fails if one of them reaches the client.
      */
      "server-only": fileURLToPath(
        new URL("./test/stubs/server-only.ts", import.meta.url),
      ),
    },
  },
});

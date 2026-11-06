import { defineConfig } from "vitest/config";

/**
 * Database tests: every migration applied to an in-process Postgres (PGlite,
 * Postgres compiled to WASM) and then exercised under the PostgREST roles.
 * Separate from `vitest.config.mts` so `npm test` stays fast. Never touches a
 * real database. See test/db/harness.ts.
 */
export default defineConfig({
  test: {
    include: ["test/db/**/*.db.test.ts"],
    environment: "node",
    // Booting PGlite and applying every migration takes a few seconds, and
    // more on a cold CI runner.
    testTimeout: 60_000,
    hookTimeout: 120_000,
  },
});

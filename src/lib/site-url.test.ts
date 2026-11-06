import { afterEach, describe, expect, it, vi } from "vitest";

/** SITE_URL is resolved when the module loads, so load it afresh each time. */
async function load(env: Record<string, string | undefined>) {
  vi.resetModules();
  for (const key of ["NEXT_PUBLIC_SITE_URL", "VERCEL_PROJECT_PRODUCTION_URL"]) {
    vi.stubEnv(key, env[key] ?? "");
  }
  return (await import("@/lib/site-url")).SITE_URL;
}

afterEach(() => vi.unstubAllEnvs());

describe("SITE_URL", () => {
  it("prefers the configured origin and drops a trailing slash", async () => {
    expect(await load({ NEXT_PUBLIC_SITE_URL: "https://vfa.example/" })).toBe(
      "https://vfa.example",
    );
  });

  it("wins over the Vercel production domain", async () => {
    expect(
      await load({
        NEXT_PUBLIC_SITE_URL: "https://vfa.example",
        VERCEL_PROJECT_PRODUCTION_URL: "vfa.vercel.app",
      }),
    ).toBe("https://vfa.example");
  });

  it("falls back to the Vercel production domain over https", async () => {
    expect(await load({ VERCEL_PROJECT_PRODUCTION_URL: "vfa.vercel.app" })).toBe(
      "https://vfa.vercel.app",
    );
  });

  it("falls back to localhost when the host says nothing", async () => {
    expect(await load({})).toBe("http://localhost:3000");
  });
});

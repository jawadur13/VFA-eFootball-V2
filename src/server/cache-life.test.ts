import { readdirSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

/*
  Every public read lives a day (src/server/cache.ts, "Lifetime"). Tags expire
  them on every edit; a shorter life only rebuilds pages, and on Vercel each
  rebuild spends ISR Write Units (200,000 a month on Hobby).
*/
describe("public read cache lifetime", () => {
  const dir = "src/server/public"; // read from outside it: cache.test.ts counts every file in there
  const files = readdirSync(dir).filter((f) => f.endsWith(".ts") && !f.endsWith(".test.ts"));

  it("no public read caches for minutes or hours", () => {
    for (const f of files) {
      const src = readFileSync(`${dir}/${f}`, "utf8");
      expect(src.match(/cacheLife\("(seconds|minutes|hours)"\)/g), f).toBeNull();
    }
  });

  it("every cached public read has a lifetime and a tag", () => {
    for (const f of files) {
      const src = readFileSync(`${dir}/${f}`, "utf8");
      // The directive on its own line, not the words in a comment.
      const scopes = (src.match(/^\s*"use cache";?\s*$/gm) ?? []).length;
      if (scopes === 0) continue;
      expect((src.match(/cacheLife\(/g) ?? []).length, f).toBe(scopes);
      expect((src.match(/cacheTag\(/g) ?? []).length, f).toBeGreaterThanOrEqual(scopes);
    }
  });
});

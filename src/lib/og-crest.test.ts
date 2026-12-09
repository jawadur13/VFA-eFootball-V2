import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

/*
  The share cards read their crest from disk. When the file moved (773c8ec,
  16 Nov 2026), every card failed with a 500 and link previews had no image
  for weeks before anyone noticed.
*/
describe("share-card crest", () => {
  it("reads a file that exists", () => {
    const source = readFileSync(join(process.cwd(), "src", "lib", "og-frame.tsx"), "utf8");
    const call = /readFile\(join\(process\.cwd\(\), ((?:"[^"]+",?\s*)+)\)\)/.exec(source);
    expect(call).not.toBeNull();
    const parts = [...call![1].matchAll(/"([^"]+)"/g)].map((match) => match[1]);
    expect(parts.at(-1)).toMatch(/\.png$/);
    expect(existsSync(join(process.cwd(), ...parts))).toBe(true);
  });
});

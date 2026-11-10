import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const css = readFileSync(join(__dirname, "globals.css"), "utf8");

/** Evaluates `clamp(<a>rem, <b>rem + <c>vw, <d>rem)` at a viewport width, in px. */
function fluidPx(token: string, viewport: number): number {
  const m = css.match(
    new RegExp(`--text-${token}:\\s*clamp\\(([\\d.]+)rem,\\s*([\\d.]+)rem \\+ ([\\d.]+)vw,\\s*([\\d.]+)rem\\)`),
  );
  if (!m) throw new Error(`--text-${token} is not a rem/vw clamp()`);
  const [min, base, vw, max] = m.slice(1).map(Number);
  return Math.min(max * 16, Math.max(min * 16, base * 16 + (vw / 100) * viewport));
}

describe("fluid type (spec §5.2)", () => {
  it.each([
    ["display", 32, 40],
    ["title", 20, 24],
    ["score", 28, 32],
  ])("%s runs from its phone size at 360px to today's desktop size at 1024px",(token, phone, desktop) => {
    expect(fluidPx(token, 320)).toBeCloseTo(phone, 1);
    expect(fluidPx(token, 360)).toBeCloseTo(phone, 1);
    const mid = fluidPx(token, 600);
    expect(mid).toBeGreaterThan(phone);
    expect(mid).toBeLessThan(desktop);
    // Desktop size from lg (1024) up: laptops and large tablets are unchanged.
    expect(fluidPx(token, 1023)).toBeLessThan(desktop);
    expect(fluidPx(token, 1024)).toBeCloseTo(desktop, 1);
    expect(fluidPx(token, 1280)).toBe(desktop);
    expect(fluidPx(token, 1440)).toBe(desktop);
  });
});

describe("shell variants", () => {
  it("web: is 'not inside app', so a missing data-shell means the website", () => {
    const web = css.match(/@custom-variant web \((.*)\);/)?.[1] ?? "";
    expect(web).toContain(':not([data-shell="app"], [data-shell="app"] *)');
    expect(web).not.toContain("data-shell=\"web\"");
  });
});

describe("safe-area helpers", () => {
  it.each(["pt-safe", "pb-safe", "mb-safe", "inset-top-safe"])(
    "%s is an @utility, so variants like max-md: and app: apply",
    (name) => {
      expect(css).toMatch(new RegExp(`@utility ${name} \\{`));
      expect(css).not.toMatch(new RegExp(`\\n\\s*\\.${name} \\{`));
    },
  );
});

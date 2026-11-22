import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it, vi } from "vitest";
import { createThemeStore, DEFAULT_THEME, parseTheme, THEME_COLOR, THEME_KEY, themeScriptSource } from "./theme";

function fakeStorage(initial: Record<string, string> = {}) {
  const data = { ...initial };
  return {
    data,
    getItem: (k: string) => (k in data ? data[k] : null),
    setItem: (k: string, v: string) => {
      data[k] = v;
    },
  };
}

describe("theme", () => {
  it("is dark unless Light was chosen", () => {
    expect(DEFAULT_THEME).toBe("dark");
    expect(createThemeStore({ storage: () => fakeStorage() }).getSnapshot()).toBe("dark");
    expect(createThemeStore({ storage: () => fakeStorage() }).getServerSnapshot()).toBe("dark");
    expect(createThemeStore({ storage: () => fakeStorage({ [THEME_KEY]: "light" }) }).getSnapshot()).toBe("light");
    expect(createThemeStore({ storage: () => fakeStorage({ [THEME_KEY]: "purple" }) }).getSnapshot()).toBe("dark");
  });

  it("accepts only dark and light", () => {
    expect(parseTheme("light")).toBe("light");
    expect(parseTheme("dark")).toBe("dark");
    expect(parseTheme("system")).toBeNull();
    expect(parseTheme(null)).toBeNull();
  });

  it("toggle saves, applies and tells subscribers", () => {
    const storage = fakeStorage();
    const apply = vi.fn();
    const store = createThemeStore({ storage: () => storage, apply });
    const listener = vi.fn();
    store.subscribe(listener);
    store.toggle();
    expect(storage.data[THEME_KEY]).toBe("light");
    expect(apply).toHaveBeenLastCalledWith("light");
    expect(listener).toHaveBeenCalledTimes(1);
    store.toggle();
    expect(storage.data[THEME_KEY]).toBe("dark");
    expect(apply).toHaveBeenLastCalledWith("dark");
  });

  it("still switches for this page view when storage is blocked", () => {
    const store = createThemeStore({
      storage: () => {
        throw new Error("blocked");
      },
    });
    store.set("light");
    expect(store.getSnapshot()).toBe("light");
  });

  it("the head script only ever turns Light on, and swallows any error", () => {
    const src = themeScriptSource();
    expect(src.startsWith("try{")).toBe(true);
    expect(src.endsWith("catch(e){}")).toBe(true);
    expect(src).toContain(`"${THEME_KEY}"`);
    expect(src).toContain('dataset.theme="light"');
    expect(src).not.toContain('"dark"');
  });

  it("the bar colours are the two page colours", () => {
    const css = readFileSync(join(__dirname, "../app/globals.css"), "utf8");
    expect(css).toMatch(new RegExp(`:root, \\.keep-dark \\{[\\s\\S]*?--bg: ${THEME_COLOR.dark};`));
    expect(css).toMatch(new RegExp(`:root\\[data-theme="light"\\] \\{[\\s\\S]*?--bg: ${THEME_COLOR.light};`));
  });

  it("every colour the dark theme sets that a light page can see has a light value", () => {
    const css = readFileSync(join(__dirname, "../app/globals.css"), "utf8").replace(/\/\*[\s\S]*?\*\//g, "");
    const block = (re: RegExp) => new Set([...(re.exec(css)?.[1] ?? "").matchAll(/^\s*(--[\w-]+):\s*#/gm)].map((m) => m[1]));
    const dark = block(/^:root, \.keep-dark \{([\s\S]*?)\n\}/m);
    const light = new Set(
      [...css.matchAll(/^:root\[data-theme="light"\] \{([\s\S]*?)\n\}/gm)].flatMap(([, b]) =>
        [...b.matchAll(/^\s*(--[\w-]+):/gm)].map((m) => m[1]),
      ),
    );
    // Drawn for navy on purpose: the sponsor tiles and the destructive fill (white text on red).
    const fixed = new Set([
      "--cashly-navy-from", "--cashly-navy-to", "--cashly-gold", "--cashly-coin",
      "--store-navy-from", "--store-navy-to", "--destructive", "--destructive-foreground",
    ]);
    expect(dark.size).toBeGreaterThan(30);
    const missing = [...dark].filter((t) => !fixed.has(t) && !light.has(t));
    expect(missing).toEqual([]);
  });
});

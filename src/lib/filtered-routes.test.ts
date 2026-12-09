import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { FILTERED_ROUTES, filteredRewrites } from "./filtered-routes";

const app = join(process.cwd(), "src", "app", "(public)");
const dirOf = (path: string) => path.slice(1).replace(":slug", "[slug]");

/** Every query key a page's own code names: its `searchParams` type, filter bars, sort headers and selects. */
function keysNamedIn(dir: string): Set<string> {
  const keys = new Set<string>();
  for (const file of readdirSync(join(app, dir)).filter((f) => f.endsWith(".tsx"))) {
    const text = readFileSync(join(app, dir, file), "utf8");
    for (const type of text.matchAll(/(?:searchParams\??:\s*|Search\s*=\s*)Promise<\{([^}]*)\}>/g))
      for (const key of type[1].matchAll(/(\w+)\?:/g)) keys.add(key[1]);
    for (const bar of text.matchAll(/params=\{\[([^\]]*)\]\}/g))
      for (const key of bar[1].matchAll(/"(\w+)"/g)) keys.add(key[1]);
    for (const attr of text.matchAll(/\b(?:param|sortParam|dirParam)="(\w+)"/g)) keys.add(attr[1]);
  }
  return keys;
}

describe("filtered routes", () => {
  it.each(FILTERED_ROUTES.map((route) => [route.path, route]))("%s has its view, its page and its /filtered twin", (_, route) => {
    const dir = dirOf(route.path);
    expect(existsSync(join(app, dir, "view.tsx"))).toBe(true);
    expect(existsSync(join(app, dir, "page.tsx"))).toBe(true);
    expect(existsSync(join(app, "filtered", dir, "page.tsx"))).toBe(true);
  });

  it.each(FILTERED_ROUTES.map((route) => [route.path, route]))("%s lists every key its code reads", (_, route) => {
    const named = keysNamedIn(dirOf(route.path));
    expect(named.size).toBeGreaterThan(0);
    expect([...named].filter((key) => !route.keys.includes(key))).toEqual([]);
  });

  it("the plain pages never read the query", () => {
    for (const { path } of FILTERED_ROUTES) {
      const page = readFileSync(join(app, dirOf(path), "page.tsx"), "utf8");
      expect(page).toContain("NO_SEARCH_PARAMS");
      expect(page).not.toMatch(/searchParams\s*[,}:]|props\.searchParams/);
    }
  });

  it("rewrites each key of each page to its twin", () => {
    const rewrites = filteredRewrites();
    expect(rewrites).toHaveLength(FILTERED_ROUTES.reduce((n, route) => n + route.keys.length, 0));
    expect(rewrites).toContainEqual({ source: "/standings", has: [{ type: "query", key: "competition" }], destination: "/filtered/standings" });
    expect(rewrites).toContainEqual({ source: "/teams/:slug", has: [{ type: "query", key: "tab" }], destination: "/filtered/teams/:slug" });
  });
});

import { readdirSync, readFileSync, existsSync } from "node:fs";
import { dirname, join, relative, sep } from "node:path";
import { describe, expect, it } from "vitest";

const ROOT = join(process.cwd(), "src", "app", "(public)");

/** Pages that only redirect and render nothing, so need no container. */
const REDIRECT_ONLY: string[] = [];

function pages(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const full = join(dir, entry.name);
    if (entry.isDirectory()) return pages(full);
    return entry.name === "page.tsx" ? [full] : [];
  });
}

function hasContainer(file: string): boolean {
  const text = readFileSync(file, "utf8");
  if (text.includes("<PageContainer")) return true;
  /*
    A prerendered list page and its /filtered twin both render a view module
    (src/lib/filtered-routes.ts), and a twin may re-export a layout; the
    container is in the module they point at.
  */
  const target = /from "((?:\.{1,2}\/)+(?:[^"]+\/)?(?:view|layout))"/.exec(text);
  return target ? hasContainer(join(dirname(file), `${target[1]}.tsx`)) : false;
}

/** A layout between the page and the (public) root that renders the container. */
function layoutWraps(page: string): boolean {
  let dir = dirname(page);
  while (dir.length >= ROOT.length && dir !== ROOT) {
    const layout = join(dir, "layout.tsx");
    if (existsSync(layout) && hasContainer(layout)) return true;
    dir = dirname(dir);
  }
  return false;
}

describe("public pages choose a container", () => {
  const all = pages(ROOT);

  it("finds the pages", () => {
    expect(all.length).toBeGreaterThan(20);
  });

  it.each(all.map((page) => [relative(ROOT, page).split(sep).join("/"), page]))(
    "%s renders a PageContainer",
    (rel, page) => {
      if (REDIRECT_ONLY.includes(rel)) return;
      expect(hasContainer(page) || layoutWraps(page)).toBe(true);
    },
  );

  it("the root public layout does not wrap every page", () => {
    expect(hasContainer(join(ROOT, "layout.tsx"))).toBe(false);
  });
});

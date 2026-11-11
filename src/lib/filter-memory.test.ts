import { describe, expect, it } from "vitest";
import {
  FILTER_PREFIX,
  createFilterMemory,
  filterStep,
  hasOwnParams,
  memoryIdForPath,
  pickFilters,
  restoringScript,
} from "./filter-memory";

const KEYS = ["club", "position", "sort", "dir"] as const;

describe("pickFilters", () => {
  it("keeps only the remembered keys, in their order, and drops empty values", () => {
    expect(pickFilters("q=haaland&position=FW&club=arsenal&page=2&sort=", KEYS)).toBe(
      "club=arsenal&position=FW",
    );
  });
  it("never keeps search text, even if asked to", () => {
    expect(pickFilters("q=messi&club=x", ["q", "club"])).toBe("club=x");
  });
  it("reads a URLSearchParams as well as a string", () => {
    expect(pickFilters(new URLSearchParams("dir=asc&sort=name"), KEYS)).toBe("sort=name&dir=asc");
  });
  it("is empty when nothing remembered is set", () => {
    expect(pickFilters("", KEYS)).toBe("");
    expect(pickFilters("q=x&page=3", KEYS)).toBe("");
  });
});

describe("hasOwnParams", () => {
  it("ignores the shell switch, which is not a filter", () => {
    expect(hasOwnParams("")).toBe(false);
    expect(hasOwnParams("shell=app")).toBe(false);
    expect(hasOwnParams("shell=app&page=2")).toBe(true);
    expect(hasOwnParams("q=x")).toBe(true);
  });
});

describe("filterStep", () => {
  it("restores the saved filters when the page is opened with no params", () => {
    expect(filterStep({ search: "", saved: "club=arsenal", keys: KEYS, first: true })).toEqual({
      type: "restore",
      query: "club=arsenal",
    });
  });
  it("keeps the shell switch when restoring", () => {
    expect(filterStep({ search: "shell=app", saved: "club=a", keys: KEYS, first: true })).toEqual({
      type: "restore",
      query: "shell=app&club=a",
    });
  });
  it("never restores over a shared link, and leaves the memory alone", () => {
    expect(filterStep({ search: "position=GK", saved: "club=a", keys: KEYS, first: true })).toEqual({
      type: "keep",
    });
    // A search alone is still "the URL has params".
    expect(filterStep({ search: "q=haaland", saved: "club=a", keys: KEYS, first: true })).toEqual({
      type: "keep",
    });
  });
  it("drops saved keys that are no longer allowed (an old or tampered value)", () => {
    expect(filterStep({ search: "", saved: "q=x&evil=1", keys: KEYS, first: true })).toEqual({
      type: "save",
      query: "",
    });
  });
  it("only restores on the first visit, not when the user clears the filters", () => {
    expect(filterStep({ search: "", saved: "club=a", keys: KEYS, first: false })).toEqual({
      type: "save",
      query: "",
    });
  });
  it("saves whatever the filters are now", () => {
    expect(filterStep({ search: "club=b&page=2", saved: "club=a", keys: KEYS, first: false })).toEqual({
      type: "save",
      query: "club=b",
    });
  });
});

function fakeStorage() {
  const map = new Map<string, string>();
  return {
    map,
    getItem: (k: string) => map.get(k) ?? null,
    setItem: (k: string, v: string) => void map.set(k, v),
    removeItem: (k: string) => void map.delete(k),
  };
}

describe("createFilterMemory", () => {
  it("saves, reads and clears per page", () => {
    const s = fakeStorage();
    const m = createFilterMemory({ storage: () => s });
    m.save("players", "club=a");
    expect(s.map.get(`${FILTER_PREFIX}players`)).toBe("club=a");
    expect(m.read("players")).toBe("club=a");
    expect(m.read("news")).toBe("");
    m.save("players", "");
    expect(s.map.has(`${FILTER_PREFIX}players`)).toBe(false);
  });

  it("tells its listeners when a saved value changes, not when it is saved again", () => {
    const s = fakeStorage();
    const m = createFilterMemory({ storage: () => s });
    let calls = 0;
    m.subscribe(() => calls++);
    m.save("pool", "pos=GK");
    m.save("pool", "pos=GK");
    expect(calls).toBe(1);
  });

  it("remembers what it restored, for the note, and forgets it on reset", () => {
    const m = createFilterMemory({ storage: () => fakeStorage() });
    let calls = 0;
    const off = m.subscribe(() => calls++);
    expect(m.restored("players")).toBe(null);
    m.markRestored("players", "club=a");
    expect(m.restored("players")).toBe("club=a");
    m.clear("players");
    expect(m.restored("players")).toBe(null);
    expect(m.read("players")).toBe("");
    expect(calls).toBe(2);
    off();
  });

  it("clears the note on request, telling listeners once", () => {
    const m = createFilterMemory({ storage: () => fakeStorage() });
    let calls = 0;
    m.subscribe(() => calls++);
    m.markRestored("news", "year=2025");
    m.clearRestored("news");
    m.clearRestored("news");
    expect(m.restored("news")).toBe(null);
    expect(calls).toBe(2);
  });

  it("never throws when storage is blocked, and keeps working in memory", () => {
    const blocked = {
      getItem: () => {
        throw new Error("blocked");
      },
      setItem: () => {
        throw new Error("blocked");
      },
      removeItem: () => {
        throw new Error("blocked");
      },
    };
    const m = createFilterMemory({ storage: () => blocked });
    expect(m.read("x")).toBe("");
    expect(() => m.save("x", "club=a")).not.toThrow();
    expect(m.read("x")).toBe("club=a");
    expect(() => m.clear("x")).not.toThrow();
    expect(m.read("x")).toBe("");
  });

  it("works with no storage at all (the server)", () => {
    const m = createFilterMemory({ storage: () => null });
    expect(m.read("x")).toBe("");
  });
});

describe("memoryIdForPath", () => {
  it("names the lists that remember their filters", () => {
    expect(memoryIdForPath("/players")).toBe("players");
    expect(memoryIdForPath("/news/")).toBe("news");
    expect(memoryIdForPath("/stats")).toBe("stats");
    expect(memoryIdForPath("/seasons/season-08/stats")).toBe("stats:season-08");
    expect(memoryIdForPath("/players/abc")).toBe(null);
    expect(memoryIdForPath("/seasons/season-08/results")).toBe(null);
  });
});

describe("restoringScript", () => {
  const runScript = (pathname: string, search: string, saved: Record<string, string>) => {
    const attrs: Record<string, string> = {};
    const env = {
      location: { pathname, search },
      localStorage: { getItem: (k: string) => saved[k] ?? null },
      document: { documentElement: { setAttribute: (k: string, v: string) => void (attrs[k] = v) } },
    };
    new Function("location", "localStorage", "document", "URLSearchParams", restoringScript())(
      env.location,
      env.localStorage,
      env.document,
      URLSearchParams,
    );
    return "data-filters-restoring" in attrs;
  };
  it("marks <html> only for a remembering page opened bare with something saved", () => {
    expect(runScript("/players", "", { [`${FILTER_PREFIX}players`]: "club=a" })).toBe(true);
    expect(runScript("/players", "?shell=app", { [`${FILTER_PREFIX}players`]: "club=a" })).toBe(true);
    expect(runScript("/seasons/season-08/stats", "", { [`${FILTER_PREFIX}stats:season-08`]: "metric=assists" })).toBe(true);
  });
  it("never for a link with params, an unsaved page, or a page that does not remember", () => {
    expect(runScript("/players", "?position=GK", { [`${FILTER_PREFIX}players`]: "club=a" })).toBe(false);
    expect(runScript("/news", "", { [`${FILTER_PREFIX}players`]: "club=a" })).toBe(false);
    expect(runScript("/results", "", { [`${FILTER_PREFIX}results`]: "x=1" })).toBe(false);
  });
  it("matches memoryIdForPath", () => {
    for (const path of ["/players", "/news", "/stats", "/seasons/s-1/stats"]) {
      const id = memoryIdForPath(path)!;
      expect(runScript(path, "", { [`${FILTER_PREFIX}${id}`]: "a=1" })).toBe(true);
    }
  });
  it("is self-contained", () => {
    expect(restoringScript()).not.toContain("</script>");
    expect(restoringScript().startsWith("(function(){try{")).toBe(true);
  });
});

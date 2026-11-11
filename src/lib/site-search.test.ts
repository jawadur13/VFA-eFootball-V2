import { describe, expect, it } from "vitest";
import {
  MIN_QUERY,
  addRecent,
  arrowMove,
  cleanQuery,
  createRecentStore,
  matchRank,
  parseRecent,
  rankMatches,
  removeRecent,
  RECENT_KEY,
  RECENT_MAX,
  suggest,
  type SuggestEntry,
} from "./site-search";

describe("matchRank", () => {
  it("ignores accents and case", () => {
    expect(matchRank("Sergio Agüero", [], "aguero")).not.toBeNull();
    expect(matchRank("İlkay Gündoğan", [], "gundogan")).not.toBeNull();
    expect(matchRank("Erling Haaland", [], "HAALAND")).not.toBeNull();
  });
  it("a misspelling finds nothing", () => {
    expect(matchRank("Erling Haaland", [], "haland")).toBeNull();
  });
  it("ranks exact, then start of name, then start of a word, then anywhere", () => {
    expect(matchRank("Messi", [], "messi")).toBe(0);
    expect(matchRank("Messina", [], "messi")).toBe(1);
    expect(matchRank("Lionel Messi", [], "messi")).toBe(2);
    expect(matchRank("Tomessi", [], "messi")).toBe(3);
  });
  it("matches the other fields too, ranked last", () => {
    expect(matchRank("Rafid Hasan", ["The Wall"], "wall")).toBe(3);
  });
  it("every word must appear somewhere", () => {
    expect(matchRank("Real Madrid", [], "madrid real")).toBe(3);
    expect(matchRank("Real Madrid", [], "madrid barca")).toBeNull();
  });
});

describe("rankMatches", () => {
  const rows = [{ n: "Tomessi" }, { n: "Lionel Messi" }, { n: "Messi" }, { n: "Haaland" }];
  it("keeps only matches, best first", () => {
    expect(rankMatches(rows, (r) => [r.n], "messi").map((r) => r.n)).toEqual([
      "Messi",
      "Lionel Messi",
      "Tomessi",
    ]);
  });
  it("orders equal ranks by name", () => {
    const same = [{ n: "Zed Ali" }, { n: "Ali" }, { n: "Abe Ali" }];
    expect(rankMatches(same, (r) => [r.n], "ali").map((r) => r.n)).toEqual(["Ali", "Abe Ali", "Zed Ali"]);
  });
  it("finds nothing for a query that is too short", () => {
    expect(rankMatches(rows, (r) => [r.n], "m")).toEqual([]);
    expect(MIN_QUERY).toBe(2);
  });
});

describe("suggest", () => {
  const index: SuggestEntry[] = [
    { k: "player", n: "Sergio Agüero", h: "/players/1", d: "Dhaka FC" },
    { k: "club", n: "Aguero United", h: "/teams/aguero", d: null },
    { k: "manager", n: "Agu Rahman", h: "/managers/2", d: null, a: ["Agu"] },
    { k: "player", n: "Erling Haaland", h: "/players/3", d: null },
  ];
  it("finds accent-insensitively, best rank first, clubs before players before managers on a tie", () => {
    expect(suggest(index, "agu").map((s) => s.n)).toEqual(["Aguero United", "Agu Rahman", "Sergio Agüero"]);
  });
  it("caps the list", () => {
    expect(suggest(index, "a", 8)).toEqual([]);
    expect(suggest(index, "ag", 1)).toHaveLength(1);
  });
  it("finds nothing for a misspelling", () => {
    expect(suggest(index, "haland")).toEqual([]);
  });
});

describe("arrowMove", () => {
  const index: SuggestEntry[] = [
    { k: "club", n: "Aguero United", h: "/teams/aguero", d: null },
    { k: "player", n: "Sergio Agüero", h: "/players/1", d: null },
    { k: "player", n: "Agustín Giay", h: "/players/2", d: null },
  ];
  const base = { index, open: true, active: -1, down: true };

  it("catches the suggestions up with the box before moving", () => {
    // "aguero" typed, but the list is still the one for "ag" (debounce pending).
    expect(arrowMove({ ...base, value: "aguero", term: "ag", active: 2 })).toEqual({
      term: "aguero",
      active: 0,
    });
  });
  it("starts at the first option going down and the last going up", () => {
    expect(arrowMove({ ...base, value: "agu", term: "agu" })).toEqual({ term: "agu", active: 0 });
    expect(arrowMove({ ...base, value: "agu", term: "agu", down: false })).toEqual({
      term: "agu",
      active: 2,
    });
  });
  it("steps and wraps within an open list", () => {
    expect(arrowMove({ ...base, value: "agu", term: "agu", active: 0 })).toEqual({ term: "agu", active: 1 });
    expect(arrowMove({ ...base, value: "agu", term: "agu", active: 2 })).toEqual({ term: "agu", active: 0 });
    expect(arrowMove({ ...base, value: "agu", term: "agu", active: 0, down: false })).toEqual({
      term: "agu",
      active: 2,
    });
  });
  it("reopens a closed list at its first option", () => {
    expect(arrowMove({ ...base, value: "agu", term: "agu", open: false, active: 1 })).toEqual({
      term: "agu",
      active: 0,
    });
  });
  it("does nothing when there is nothing to suggest", () => {
    expect(arrowMove({ ...base, value: "haland", term: "ag" })).toBeNull();
  });
});

describe("recent searches", () => {
  it("cleans a query", () => {
    expect(cleanQuery("  real   madrid ")).toBe("real madrid");
  });
  it("adds newest first, without duplicates (accents and case ignored)", () => {
    let list = addRecent([], "messi");
    list = addRecent(list, "Agüero");
    list = addRecent(list, "MESSI");
    expect(list).toEqual(["MESSI", "Agüero"]);
    expect(addRecent(list, "aguero")).toEqual(["aguero", "MESSI"]);
  });
  it("ignores a query too short to search", () => {
    expect(addRecent(["messi"], " a ")).toEqual(["messi"]);
  });
  it(`keeps the last ${RECENT_MAX}`, () => {
    let list: string[] = [];
    for (let i = 0; i < 12; i++) list = addRecent(list, `query ${i}`);
    expect(list).toHaveLength(RECENT_MAX);
    expect(list[0]).toBe("query 11");
    expect(list.at(-1)).toBe("query 4");
  });
  it("removes one", () => {
    expect(removeRecent(["messi", "Agüero"], "aguero")).toEqual(["messi"]);
  });
  it("reads only a clean list back from storage", () => {
    expect(parseRecent(null)).toEqual([]);
    expect(parseRecent("not json")).toEqual([]);
    expect(parseRecent('{"a":1}')).toEqual([]);
    expect(parseRecent('["messi", 3, "", "Messi", " kane "]')).toEqual(["messi", "kane"]);
  });
});

describe("createRecentStore", () => {
  const memoryStorage = () => {
    const data = new Map<string, string>();
    return {
      getItem: (k: string) => data.get(k) ?? null,
      setItem: (k: string, v: string) => void data.set(k, v),
      removeItem: (k: string) => void data.delete(k),
      data,
    };
  };

  it("is empty on the server", () => {
    const store = createRecentStore({ storage: () => null });
    expect(store.getServerSnapshot()).toEqual([]);
  });
  it("adds, removes and clears, saving each change", () => {
    const storage = memoryStorage();
    const store = createRecentStore({ storage: () => storage });
    let calls = 0;
    const off = store.subscribe(() => calls++);
    store.add("messi");
    store.add("kane");
    expect(store.getSnapshot()).toEqual(["kane", "messi"]);
    expect(JSON.parse(storage.data.get(RECENT_KEY)!)).toEqual(["kane", "messi"]);
    store.remove("messi");
    expect(store.getSnapshot()).toEqual(["kane"]);
    store.clear();
    expect(store.getSnapshot()).toEqual([]);
    expect(calls).toBe(4);
    off();
  });
  it("returns the same array until something changes", () => {
    const storage = memoryStorage();
    const store = createRecentStore({ storage: () => storage });
    store.add("messi");
    expect(store.getSnapshot()).toBe(store.getSnapshot());
  });
  it("keeps working in memory when storage throws", () => {
    const store = createRecentStore({
      storage: () => ({
        getItem: () => {
          throw new Error("blocked");
        },
        setItem: () => {
          throw new Error("blocked");
        },
        removeItem: () => {
          throw new Error("blocked");
        },
      }),
    });
    store.add("messi");
    expect(store.getSnapshot()).toEqual(["messi"]);
    store.clear();
    expect(store.getSnapshot()).toEqual([]);
  });
  it("follows other tabs", () => {
    const storage = memoryStorage();
    let fire: ((e: { key: string | null }) => void) | null = null;
    const store = createRecentStore({
      storage: () => storage,
      target: () => ({
        addEventListener: (_t, fn) => void (fire = fn),
        removeEventListener: () => void (fire = null),
      }),
    });
    let calls = 0;
    const off = store.subscribe(() => calls++);
    storage.data.set(RECENT_KEY, '["kane"]');
    fire!({ key: RECENT_KEY });
    expect(calls).toBe(1);
    expect(store.getSnapshot()).toEqual(["kane"]);
    off();
    expect(fire).toBeNull();
  });
});

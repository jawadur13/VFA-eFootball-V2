import { describe, expect, it } from "vitest";
import {
  activeFilterCount,
  applyDraft,
  sentSearch,
  sheetParams,
  syncSearch,
  withChanges,
} from "./filters.logic";

describe("syncSearch", () => {
  it("does nothing while the URL has not moved", () => {
    expect(syncSearch({ url: "ab", pending: [] }, "ab", "abc")).toBeNull();
  });

  it("keeps the typed text when the URL catches up with its own debounce", () => {
    expect(syncSearch({ url: "", pending: ["sal"] }, "sal", "sala")).toEqual({
      seen: { url: "sal", pending: [] },
      value: "sala",
    });
  });

  it("ignores its own in-flight searches landing one by one", () => {
    let seen = sentSearch(sentSearch({ url: "", pending: [] }, "a"), "ab");
    expect(seen.pending).toEqual(["a", "ab"]);

    // The older search lands first: still ours, the typing is kept.
    const first = syncSearch(seen, "a", "abc");
    expect(first).toEqual({ seen: { url: "a", pending: ["ab"] }, value: "abc" });
    seen = first!.seen;

    // Then the newer one: ours too, and nothing is waiting any more.
    const second = syncSearch(seen, "ab", "abc");
    expect(second).toEqual({ seen: { url: "ab", pending: [] }, value: "abc" });
  });

  it("adopts an outside change while its own searches are in flight", () => {
    const seen = sentSearch(sentSearch({ url: "", pending: [] }, "a"), "ab");
    expect(syncSearch(seen, "luis", "abc")).toEqual({
      seen: { url: "luis", pending: [] },
      value: "luis",
    });
  });

  it("does not wait for a value the URL already shows", () => {
    const seen = { url: "a", pending: [] };
    expect(sentSearch(seen, "a")).toBe(seen);
    expect(sentSearch({ url: "a", pending: ["ab"] }, "a").pending).toEqual(["ab", "a"]);
  });

  it("adopts a value the box did not send (Back, an outside clear)", () => {
    expect(syncSearch({ url: "sal", pending: [] }, "", "sal")).toEqual({
      seen: { url: "", pending: [] },
      value: "",
    });
    expect(syncSearch({ url: "", pending: [] }, "sal", "")).toEqual({
      seen: { url: "sal", pending: [] },
      value: "sal",
    });
  });
});

const p = (s: string) => new URLSearchParams(s);

describe("withChanges", () => {
  it("sets, overwrites and deletes keys, treating empty and 'all' as no filter", () => {
    const next = withChanges(p("club=a&position=gk&q=x"), { club: "b", position: "all", q: "", sort: "name" });
    expect(next.toString()).toBe("club=b&sort=name");
  });
  it("drops the page, since a new filter starts the list over", () => {
    expect(withChanges(p("page=3&club=a"), { club: "b" }).toString()).toBe("club=b");
  });
  it("leaves params it was not given alone and does not mutate its input", () => {
    const input = p("tab=squad&club=a");
    expect(withChanges(input, { club: null }).toString()).toBe("tab=squad");
    expect(input.toString()).toBe("tab=squad&club=a");
  });
});

describe("sheetParams", () => {
  it("is the owned params minus the inline search", () => {
    expect(sheetParams(["q", "club", "position", "sort", "dir"], "q")).toEqual(["club", "position", "sort", "dir"]);
  });
  it("keeps everything when there is no inline search", () => {
    expect(sheetParams(["club", "sort"], null)).toEqual(["club", "sort"]);
  });
});

describe("activeFilterCount", () => {
  it("counts the sheet's params that are set", () => {
    expect(activeFilterCount(["club", "position"], p("club=a&q=x"))).toBe(1);
    expect(activeFilterCount(["club", "position"], p(""))).toBe(0);
  });
  it("counts a sort and its direction as one choice", () => {
    expect(activeFilterCount(["club", "sort", "dir"], p("sort=name&dir=desc&club=a"))).toBe(2);
    expect(activeFilterCount(["sort", "dir"], p("sort=name"))).toBe(1);
  });
  it("still counts a direction on its own", () => {
    expect(activeFilterCount(["sort", "dir"], p("dir=desc"))).toBe(1);
  });
  it("ignores empty values", () => {
    expect(activeFilterCount(["club"], p("club="))).toBe(0);
  });
});

describe("applyDraft", () => {
  it("writes only the keys the draft touched over the live params", () => {
    // The live URL moved on (a debounced search landed) after the sheet opened.
    const live = p("q=new&club=a&tab=squad");
    const draft = p("q=old&club=a&position=gk");
    expect(applyDraft(live, draft, ["position"])?.toString()).toBe("q=new&club=a&tab=squad&position=gk");
  });
  it("removes a touched key the draft cleared", () => {
    expect(applyDraft(p("club=a&q=x"), p(""), ["club"])?.toString()).toBe("q=x");
  });
  it("drops the page when anything changed", () => {
    expect(applyDraft(p("page=2&club=a"), p("club=b"), ["club"])?.toString()).toBe("club=b");
  });
  it("is null when nothing was touched, so Apply does not navigate", () => {
    expect(applyDraft(p("page=2"), p("page=2"), [])).toBeNull();
  });
});

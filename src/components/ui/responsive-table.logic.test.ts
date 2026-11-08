import { describe, expect, it } from "vitest";
import {
  alignClass,
  ariaSort,
  cardToggleClasses,
  cellClasses,
  edgeState,
  lastStickyKey,
  linkCellClass,
  priorityClass,
  stickyOffsets,
} from "./responsive-table.logic";

describe("priorityClass", () => {
  it("priority 1 is always shown", () => {
    expect(priorityClass(1)).toBe("");
  });
  it("priority 2 appears from the @md container", () => {
    expect(priorityClass(2)).toBe("hidden @md:table-cell");
  });
  it("priority 3 appears from the @xl container", () => {
    expect(priorityClass(3)).toBe("hidden @xl:table-cell");
  });
});

describe("alignClass", () => {
  it("defaults to left", () => {
    expect(alignClass(undefined)).toBe("text-left");
  });
  it("maps right and center", () => {
    expect(alignClass("right")).toBe("text-right");
    expect(alignClass("center")).toBe("text-center");
  });
});

describe("stickyOffsets", () => {
  it("stacks sticky columns by the widths before them", () => {
    const offsets = stickyOffsets([
      { key: "rank", sticky: true, width: "2.5rem" },
      { key: "crest", sticky: true, width: "2.25rem" },
      { key: "team", sticky: true },
      { key: "p" },
    ]);
    expect(offsets.get("rank")).toBe("0px");
    expect(offsets.get("crest")).toBe("calc(0px + 2.5rem)");
    expect(offsets.get("team")).toBe("calc(0px + 2.5rem + 2.25rem)");
    expect(offsets.has("p")).toBe(false);
  });
  it("only counts sticky columns that come before", () => {
    const offsets = stickyOffsets([
      { key: "a", width: "5rem" },
      { key: "b", sticky: true, width: "3rem" },
    ]);
    expect(offsets.get("b")).toBe("0px");
  });
});

describe("lastStickyKey", () => {
  it("is the right-most sticky column", () => {
    expect(
      lastStickyKey([{ key: "a", sticky: true }, { key: "b", sticky: true }, { key: "c" }]),
    ).toBe("b");
  });
  it("is null without sticky columns", () => {
    expect(lastStickyKey([{ key: "a" }])).toBeNull();
  });
});

describe("cellClasses", () => {
  it("header and body cells share the priority class", () => {
    const col = { key: "w", priority: 2 as const, align: "center" as const };
    const head = cellClasses(col, { isLastSticky: false });
    expect(head).toContain("hidden @md:table-cell");
    expect(head).toContain("text-center");
  });
  it("sticky cells are opaque and pinned", () => {
    const cls = cellClasses(
      { key: "team", priority: 1, sticky: true },
      { isLastSticky: true },
    );
    expect(cls).toContain("sticky");
    expect(cls).toContain("z-10");
    expect(cls).toContain("bg-(--rt-sticky-bg)");
    // Only the last sticky column carries the scrolled shadow.
    expect(cls).toContain("group-data-[scrolled=true]/rt:before:opacity-100");
  });
  it("non-last sticky cells carry no shadow", () => {
    const cls = cellClasses(
      { key: "rank", priority: 1, sticky: true },
      { isLastSticky: false },
    );
    expect(cls).not.toContain("scrolled=true");
  });
  it("priority 3 sticky still hides below @xl", () => {
    const cls = cellClasses({ key: "x", priority: 3, sticky: true }, { isLastSticky: false });
    expect(cls).toContain("hidden @xl:table-cell");
  });
});

describe("linkCellClass", () => {
  it("a sticky link cell lifts above other sticky cells and stretches across the visible width", () => {
    const cls = linkCellClass(true);
    expect(cls).toContain("z-20");
    expect(cls).toContain("after:w-[100cqw]");
  });
  it("a non-sticky link cell stretches across its row", () => {
    expect(linkCellClass(false)).toContain("after:inset-0");
  });
});

describe("ariaSort", () => {
  it("is undefined without a sort", () => {
    expect(ariaSort("pts", undefined)).toBeUndefined();
  });
  it("maps the sorted column", () => {
    expect(ariaSort("pts", { key: "pts", dir: "desc" })).toBe("descending");
    expect(ariaSort("pts", { key: "pts", dir: "asc" })).toBe("ascending");
  });
  it("leaves other columns unset", () => {
    expect(ariaSort("gd", { key: "pts", dir: "desc" })).toBeUndefined();
  });
});

describe("cardToggleClasses", () => {
  it("defaults to the sm container", () => {
    expect(cardToggleClasses("sm")).toEqual({ cards: "@sm:hidden", table: "hidden @sm:block" });
  });
  it("supports md", () => {
    expect(cardToggleClasses("md")).toEqual({ cards: "@md:hidden", table: "hidden @md:block" });
  });
});

describe("edgeState", () => {
  it("reports scrolled and more-to-scroll", () => {
    expect(edgeState({ scrollLeft: 0, scrollWidth: 600, clientWidth: 300 })).toEqual({
      scrolled: false,
      more: true,
    });
    expect(edgeState({ scrollLeft: 300, scrollWidth: 600, clientWidth: 300 })).toEqual({
      scrolled: true,
      more: false,
    });
  });
  it("tolerates sub-pixel remainders", () => {
    expect(edgeState({ scrollLeft: 299.5, scrollWidth: 600, clientWidth: 300 }).more).toBe(false);
  });
  it("nothing to scroll", () => {
    expect(edgeState({ scrollLeft: 0, scrollWidth: 300, clientWidth: 300 })).toEqual({
      scrolled: false,
      more: false,
    });
  });
});

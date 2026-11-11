import { describe, expect, it } from "vitest";
import {
  alignClass,
  ariaSort,
  cardToggleClasses,
  cellClasses,
  edgeState,
  headStuck,
  isSticky,
  lastStickyKey,
  linkCellClass,
  priorityClass,
  rowClasses,
  stickyOffsets,
  stickyOrderViolation,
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

describe("sticky implies priority 1", () => {
  it("a sticky column of priority 2 or 3 is not counted in offsets", () => {
    const offsets = stickyOffsets([
      { key: "rank", sticky: true, width: "2.5rem", priority: 1 },
      { key: "badge", sticky: true, width: "4rem", priority: 2 },
      { key: "team", sticky: true, priority: 1 },
    ]);
    expect(offsets.get("team")).toBe("calc(0px + 2.5rem)");
    expect(offsets.has("badge")).toBe(false);
  });
  it("is not pinned or treated as the last sticky column", () => {
    const cols = [
      { key: "rank", sticky: true, priority: 1 as const },
      { key: "x", sticky: true, priority: 3 as const },
    ];
    expect(lastStickyKey(cols)).toBe("rank");
    expect(cellClasses(cols[1], { isLastSticky: false })).not.toContain("sticky");
    expect(isSticky(cols[1])).toBe(false);
    expect(isSticky({ key: "y", sticky: true })).toBe(true);
  });
});

describe("stickyOrderViolation", () => {
  it("is null when sticky columns come first", () => {
    expect(
      stickyOrderViolation([{ key: "a", sticky: true }, { key: "b", sticky: true }, { key: "c" }]),
    ).toBeNull();
  });
  it("names the first sticky column that follows a non-sticky one", () => {
    expect(
      stickyOrderViolation([{ key: "a", sticky: true }, { key: "b" }, { key: "c", sticky: true }]),
    ).toBe("c");
  });
  it("is null with no sticky columns", () => {
    expect(stickyOrderViolation([{ key: "a" }, { key: "b" }])).toBeNull();
  });
});

describe("sticky cell colour transition", () => {
  it("sticky cells fade their background with the row", () => {
    const cls = cellClasses({ key: "t", sticky: true }, { isLastSticky: false });
    expect(cls).toContain("transition-colors");
    expect(cls).toContain("duration-(--duration-state)");
  });
});

describe("rowClasses", () => {
  it("linked rows get the hover background", () => {
    const cls = rowClasses(true);
    expect(cls).toContain("hover:bg-bg-hover");
    expect(cls).toContain("hover:[--rt-sticky-bg:var(--bg-hover)]");
  });
  it("unlinked rows do not look clickable", () => {
    const cls = rowClasses(false);
    expect(cls).not.toContain("hover:");
    expect(cls).toContain("even:bg-bg-raised/40");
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

describe("headStuck", () => {
  const base = { headHeight: 40 };
  it("is not stuck while the copy sits on the real header", () => {
    expect(headStuck({ ...base, copyTop: 300, headTop: 300, tableBottom: 900 })).toBe(false);
  });
  it("is stuck once the real header has scrolled under the site header", () => {
    expect(headStuck({ ...base, copyTop: 65, headTop: -120, tableBottom: 600 })).toBe(true);
  });
  it("lets go when less than two headers of table are left under it", () => {
    expect(headStuck({ ...base, copyTop: 65, headTop: -800, tableBottom: 140 })).toBe(false);
    expect(headStuck({ ...base, copyTop: 65, headTop: -800, tableBottom: 146 })).toBe(true);
  });
  it("is never stuck before it has been measured, or when hidden", () => {
    expect(headStuck({ copyTop: 65, headTop: -120, tableBottom: 600, headHeight: 0 })).toBe(false);
  });
});

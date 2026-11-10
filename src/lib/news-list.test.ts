import { describe, expect, it } from "vitest";
import { NEWS_PER_PAGE, filterNews, newsYear, paginate, yearOptions, parseYear } from "./news-list";

const item = (id: number, publishedAt: string | null, title = `Story ${id}`, excerpt: string | null = null) => ({
  id: String(id),
  title,
  excerpt,
  publishedAt,
});

describe("newsYear", () => {
  it("reads the year in league (Dhaka) time", () => {
    expect(newsYear("2026-03-04T10:00:00Z")).toBe("2026");
    // 19:00 UTC on 31 Dec is already 1 Jan in Dhaka.
    expect(newsYear("2025-12-31T19:00:00Z")).toBe("2026");
  });
  it("is null without a date", () => {
    expect(newsYear(null)).toBeNull();
    expect(newsYear("nonsense")).toBeNull();
  });
});

describe("yearOptions", () => {
  it("lists each year once, newest first, with counts", () => {
    const rows = [
      item(1, "2026-05-01T00:00:00Z"),
      item(2, "2025-05-01T00:00:00Z"),
      item(3, "2026-01-10T00:00:00Z"),
      item(4, null),
    ];
    expect(yearOptions(rows)).toEqual([
      { value: "2026", count: 2 },
      { value: "2025", count: 1 },
    ]);
  });
});

describe("parseYear", () => {
  it("accepts a year that exists and refuses anything else", () => {
    const years = [{ value: "2026", count: 1 }];
    expect(parseYear("2026", years)).toBe("2026");
    expect(parseYear("2019", years)).toBeNull();
    expect(parseYear("x", years)).toBeNull();
    expect(parseYear(undefined, years)).toBeNull();
  });
});

describe("filterNews", () => {
  const rows = [
    item(1, "2026-05-01T00:00:00Z", "Cup final", "A great night"),
    item(2, "2025-05-01T00:00:00Z", "Transfer window"),
  ];
  it("filters by year and by text over title and excerpt", () => {
    expect(filterNews(rows, { q: "", year: "2025" }).map((r) => r.id)).toEqual(["2"]);
    expect(filterNews(rows, { q: "great", year: null }).map((r) => r.id)).toEqual(["1"]);
    expect(filterNews(rows, { q: "", year: null })).toHaveLength(2);
  });
});

describe("paginate", () => {
  const rows = Array.from({ length: 30 }, (_, i) => i);
  it("pages at 12", () => {
    expect(NEWS_PER_PAGE).toBe(12);
    const first = paginate(rows, 1);
    expect(first.items).toHaveLength(12);
    expect(first.pageCount).toBe(3);
    expect(first.hasMore).toBe(true);
    const last = paginate(rows, 3);
    expect(last.items).toEqual([24, 25, 26, 27, 28, 29]);
    expect(last.hasMore).toBe(false);
  });
  it("clamps a page past the end to the last page", () => {
    expect(paginate(rows, 99).page).toBe(3);
  });
  it("results at 40 a page: page 9 of 100 rows is the last page, with rows", () => {
    const results = Array.from({ length: 100 }, (_, i) => i);
    const out = paginate(results, 9, 40);
    expect(out).toMatchObject({ page: 3, pageCount: 3, hasMore: false });
    expect(out.items).toHaveLength(20);
  });
  it("has one page when empty", () => {
    expect(paginate([], 5)).toMatchObject({ page: 1, pageCount: 1, items: [], hasMore: false });
  });
});

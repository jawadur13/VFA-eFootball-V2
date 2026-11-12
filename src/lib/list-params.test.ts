import { describe, expect, it } from "vitest";
import { carryParams, firstPageHref, likePattern, parseListParams } from "./list-params";

const SORTABLE = ["name", "created_at", "status"] as const;

describe("parseListParams", () => {
  it("falls back to the first sortable column when none is asked for", () => {
    expect(parseListParams({}, { sortable: SORTABLE }).sort).toBe("name");
  });

  it("takes a column that is on the list", () => {
    expect(parseListParams({ sort: "status" }, { sortable: SORTABLE }).sort).toBe("status");
  });

  it("refuses a column that is not, rather than passing it to the database", () => {
    // The value reaches a SQL `order by`, so this is the whole point of the
    // whitelist — a hand-edited URL gets the normal list, not an error.
    const params = parseListParams(
      { sort: "password_hash" },
      { sortable: SORTABLE },
    );
    expect(params.sort).toBe("name");
  });

  it("refuses an injection attempt for the same reason", () => {
    const params = parseListParams(
      { sort: "name; drop table teams" },
      { sortable: SORTABLE },
    );
    expect(params.sort).toBe("name");
  });

  it("defaults the direction, and lets a list choose its own", () => {
    expect(parseListParams({}, { sortable: SORTABLE }).dir).toBe("asc");
    expect(parseListParams({}, { sortable: SORTABLE, defaultDir: "desc" }).dir).toBe("desc");
  });

  it("ignores a direction that is neither", () => {
    expect(parseListParams({ dir: "sideways" }, { sortable: SORTABLE }).dir).toBe("asc");
  });

  it("reports ascending the way the query builder wants it", () => {
    expect(parseListParams({ dir: "asc" }, { sortable: SORTABLE }).ascending).toBe(true);
    expect(parseListParams({ dir: "desc" }, { sortable: SORTABLE }).ascending).toBe(false);
  });

  it("trims the search and collapses runs of whitespace", () => {
    expect(parseListParams({ q: "  real   madrid " }, { sortable: SORTABLE }).q).toBe(
      "real madrid",
    );
  });

  it("treats whitespace-only search as no search", () => {
    expect(parseListParams({ q: "   " }, { sortable: SORTABLE }).q).toBe("");
  });

  it("takes the first of a repeated param", () => {
    // `?sort=a&sort=b` arrives as an array, and a query can only order one way.
    const params = parseListParams(
      { sort: ["status", "name"], q: ["ars", "che"] },
      { sortable: SORTABLE },
    );
    expect(params.sort).toBe("status");
    expect(params.q).toBe("ars");
  });
});

describe("likePattern", () => {
  it("wraps the term so it matches anywhere in the value", () => {
    expect(likePattern("real")).toBe("%real%");
  });

  it("escapes the wildcards, or a search for a percent matches everything", () => {
    expect(likePattern("50%")).toBe("%50\\%%");
    expect(likePattern("a_b")).toBe("%a\\_b%");
  });

  it("escapes a comma, which would otherwise end the value inside or()", () => {
    // Unescaped, `a,b` inside `.or("name.ilike.%a,b%")` reads as two filters
    // and changes the shape of the query rather than the value.
    expect(likePattern("a,b")).toBe("%a\\,b%");
  });

  it("escapes parentheses, which group filters in the same syntax", () => {
    expect(likePattern("(x)")).toBe("%\\(x\\)%");
  });

  it("escapes a backslash before it can escape something else", () => {
    expect(likePattern("a\\b")).toBe("%a\\\\b%");
  });
});

describe("carryParams", () => {
  const KEYS = ["q", "team", "position", "squad", "sort", "dir"] as const;

  it("carries every active filter to the next page", () => {
    expect(
      carryParams(
        { q: "messi", team: "t1", position: "FW", squad: "signed", sort: "jersey_no", dir: "desc" },
        KEYS,
      ),
    ).toEqual({
      q: "messi",
      team: "t1",
      position: "FW",
      squad: "signed",
      sort: "jersey_no",
      dir: "desc",
    });
  });

  it("drops empty and missing values, so the link stays short", () => {
    expect(carryParams({ q: "", team: undefined, position: "GK" }, KEYS)).toEqual({
      position: "GK",
    });
  });

  it("drops a value equal to its default — the URL means the same without it", () => {
    expect(
      carryParams({ sort: "name", dir: "asc", q: "a" }, KEYS, { sort: "name", dir: "asc" }),
    ).toEqual({ q: "a" });
    expect(
      carryParams({ sort: "name", dir: "desc" }, KEYS, { sort: "name", dir: "asc" }),
    ).toEqual({ dir: "desc" });
  });

  it("takes the first of a repeated param", () => {
    expect(carryParams({ team: ["a", "b"] }, KEYS)).toEqual({ team: "a" });
  });

  it("ignores keys it was not asked to carry, such as page", () => {
    expect(carryParams({ page: "3", q: "x" }, KEYS)).toEqual({ q: "x" });
  });
});

describe("firstPageHref", () => {
  it("drops the page and keeps every other filter", () => {
    expect(firstPageHref("/admin/audit", { q: "goal", actor: "Rafid", page: "9" })).toBe(
      "/admin/audit?q=goal&actor=Rafid",
    );
  });

  it("is the bare path when only the page was set", () => {
    expect(firstPageHref("/admin/chat", { page: "3" })).toBe("/admin/chat");
  });

  it("skips empty params and takes the first of a repeated one", () => {
    expect(firstPageHref("/x", { q: "", outcome: ["refused", "error"] })).toBe("/x?outcome=refused");
  });
});

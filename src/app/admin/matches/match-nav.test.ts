import { describe, expect, it } from "vitest";
import { listHref, nextWithoutResult, safeFrom, withFrom } from "./match-nav";

describe("listHref", () => {
  it("keeps the filters that are set", () => {
    expect(listHref({ status: "scheduled", gameweek: "gw-1", q: undefined, page: "" })).toBe(
      "/admin/matches?status=scheduled&gameweek=gw-1",
    );
  });

  it("is the bare list with no filters", () => {
    expect(listHref({})).toBe("/admin/matches");
  });
});

describe("safeFrom", () => {
  it("accepts the matches list, with or without a query", () => {
    expect(safeFrom("/admin/matches")).toBe("/admin/matches");
    expect(safeFrom("/admin/matches?status=scheduled&page=2")).toBe(
      "/admin/matches?status=scheduled&page=2",
    );
  });

  it("refuses anything else", () => {
    expect(safeFrom(undefined)).toBeNull();
    expect(safeFrom(["/admin/matches"])).toBeNull();
    expect(safeFrom("https://evil.example")).toBeNull();
    expect(safeFrom("//evil.example/admin/matches")).toBeNull();
    expect(safeFrom("/admin/matchesX")).toBeNull();
    expect(safeFrom("/admin/teams")).toBeNull();
    expect(safeFrom("/admin/matches?x=//evil")).toBeNull();
    expect(safeFrom("/admin/matches?\\evil")).toBeNull();
  });
});

describe("withFrom", () => {
  it("adds the way back, encoded", () => {
    expect(withFrom("/admin/matches/m1", "/admin/matches?status=scheduled&page=2")).toBe(
      "/admin/matches/m1?from=%2Fadmin%2Fmatches%3Fstatus%3Dscheduled%26page%3D2",
    );
    expect(withFrom("/x?a=1", "/admin/matches")).toBe("/x?a=1&from=%2Fadmin%2Fmatches");
  });

  it("leaves the link alone with nowhere to go back to", () => {
    expect(withFrom("/admin/matches/m1", null)).toBe("/admin/matches/m1");
  });
});

describe("nextWithoutResult", () => {
  const list = [
    { id: "a", status: "scheduled" },
    { id: "b", status: "played" },
    { id: "c", status: "scheduled" },
    { id: "d", status: "bye" },
    { id: "e", status: "postponed" },
  ];

  it("finds the next open match after this one", () => {
    expect(nextWithoutResult(list, "b")?.id).toBe("c");
    expect(nextWithoutResult(list, "c")?.id).toBe("e");
  });

  it("wraps round to the start", () => {
    expect(nextWithoutResult(list, "e")?.id).toBe("a");
  });

  it("never offers this match, a played one or a bye", () => {
    expect(nextWithoutResult([{ id: "a", status: "scheduled" }], "a")).toBeNull();
    expect(
      nextWithoutResult(
        [
          { id: "a", status: "played" },
          { id: "b", status: "bye" },
        ],
        "x",
      ),
    ).toBeNull();
  });

  it("starts from the top when this match is not in the list", () => {
    expect(nextWithoutResult(list, "zzz")?.id).toBe("a");
  });
});

import { describe, expect, it } from "vitest";
import { archiveCanonical } from "./season-canonical";

describe("archiveCanonical", () => {
  it("points the live season's archive pages at the short paths", () => {
    expect(archiveCanonical("active", "")).toEqual({ canonical: "/" });
    expect(archiveCanonical("active", "/results")).toEqual({ canonical: "/results" });
    expect(archiveCanonical("active", "/competitions/vfa-cup")).toEqual({
      canonical: "/competitions/vfa-cup",
    });
  });
  it("leaves closed seasons self-canonical", () => {
    expect(archiveCanonical("completed", "/results")).toBeUndefined();
    expect(archiveCanonical(undefined, "/stats")).toBeUndefined();
  });
});

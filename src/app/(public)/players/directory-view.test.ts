import { describe, expect, it } from "vitest";
import { chooseDirectoryView, onlyFreeAgents, onlyWithClub } from "./directory-view";

const p = (id: string, clubSlug: string | null) => ({ id, clubSlug });

describe("chooseDirectoryView", () => {
  it("shows current squads by default when any player has a club", () => {
    expect(chooseDirectoryView([p("a", null), p("b", "x")], false)).toBe("squads");
  });
  it("falls back to top scorers when nobody has a club", () => {
    expect(chooseDirectoryView([p("a", null), p("b", null)], false)).toBe("scorers");
  });
  it("an explicit search or filter always searches everyone", () => {
    expect(chooseDirectoryView([p("a", null), p("b", "x")], true)).toBe("all");
    expect(chooseDirectoryView([p("a", null)], true)).toBe("all");
  });
  it("shows everyone when there are no players at all", () => {
    expect(chooseDirectoryView([], false)).toBe("all");
  });
});

describe("club helpers", () => {
  const list = [p("a", null), p("b", "x")];
  it("onlyWithClub drops free agents", () => {
    expect(onlyWithClub(list).map((x) => x.id)).toEqual(["b"]);
  });
  it("onlyFreeAgents keeps just them", () => {
    expect(onlyFreeAgents(list).map((x) => x.id)).toEqual(["a"]);
  });
});

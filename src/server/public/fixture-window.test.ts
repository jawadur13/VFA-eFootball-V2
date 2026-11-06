import { describe, it, expect } from "vitest";
import { fixtureWindow } from "./fixture-window";

const gws = [
  { id: "g1", number: 1 },
  { id: "g2", number: 2 },
  { id: "g3", number: 3 },
];

describe("fixtureWindow", () => {
  it("includes every earlier gameweek, the current and the next", () => {
    expect(fixtureWindow(gws, "g2")).toEqual(["g1", "g2", "g3"]);
  });
  it("stops at the current one when it is the last", () => {
    expect(fixtureWindow(gws, "g3")).toEqual(["g1", "g2", "g3"]);
  });
  it("is null with no current gameweek", () => {
    expect(fixtureWindow(gws, null)).toBeNull();
    expect(fixtureWindow(gws, "gone")).toBeNull();
  });
  it("uses number order, not array order", () => {
    expect(fixtureWindow([gws[2], gws[0], gws[1]], "g1")).toEqual(["g1", "g2"]);
  });
  it("keeps an earlier gameweek so a postponed fixture there is not dropped", () => {
    const four = [...gws, { id: "g4", number: 4 }];
    expect(fixtureWindow(four, "g3")).toEqual(["g1", "g2", "g3", "g4"]);
    expect(fixtureWindow(four, "g2")).toEqual(["g1", "g2", "g3"]);
  });
});

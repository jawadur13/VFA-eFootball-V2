import { describe, it, expect } from "vitest";
import { fixtureWindow } from "./fixture-window";

const gws = [
  { id: "g1", number: 1 },
  { id: "g2", number: 2 },
  { id: "g3", number: 3 },
];

describe("fixtureWindow", () => {
  it("is the current and next gameweek", () => {
    expect(fixtureWindow(gws, "g2")).toEqual(["g2", "g3"]);
  });
  it("is just the current one when it is the last", () => {
    expect(fixtureWindow(gws, "g3")).toEqual(["g3"]);
  });
  it("is null with no current gameweek", () => {
    expect(fixtureWindow(gws, null)).toBeNull();
    expect(fixtureWindow(gws, "gone")).toBeNull();
  });
  it("uses number order, not array order", () => {
    expect(fixtureWindow([gws[2], gws[0], gws[1]], "g1")).toEqual(["g1", "g2"]);
  });
});

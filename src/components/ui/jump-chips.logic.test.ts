import { describe, expect, it } from "vitest";
import { gameweekChip, jumpId } from "./jump-chips.logic";

describe("jumpId", () => {
  it("is a safe, stable id", () => {
    expect(jumpId("gw", "3")).toBe("gw-3");
    expect(jumpId("season", "Season 08 / Cup")).toBe("season-season-08-cup");
    expect(jumpId("gw", "")).toBe("gw-x");
    expect(jumpId("gw", '"><')).toBe("gw-x");
  });
});

describe("gameweekChip", () => {
  it("shortens a Gameweek heading", () => {
    expect(gameweekChip("Gameweek 3")).toBe("GW3");
    expect(gameweekChip("Season 08 · Gameweek 12")).toBe("S08 GW12");
    expect(gameweekChip("GW19 · Final week")).toBe("GW19");
    expect(gameweekChip("Season 07 · GW19 · Final week")).toBe("S07 GW19");
  });
  it("leaves any other heading alone", () => {
    expect(gameweekChip("Final")).toBe("Final");
    expect(gameweekChip("Not yet in a Gameweek")).toBe("Not yet in a Gameweek");
  });
});

import { describe, expect, it } from "vitest";
import { gameweekText } from "./gameweek-text";

describe("gameweekText", () => {
  it("uses the plain number when there is no name", () => {
    expect(gameweekText(19, null)).toBe("Gameweek 19");
    expect(gameweekText(19, undefined)).toBe("Gameweek 19");
    expect(gameweekText(19, "  ")).toBe("Gameweek 19");
  });

  it("drops a name that only repeats the number", () => {
    expect(gameweekText(19, "Gameweek 19")).toBe("Gameweek 19");
    expect(gameweekText(19, "gameweek 19")).toBe("Gameweek 19");
    expect(gameweekText(19, "GW19")).toBe("Gameweek 19");
    expect(gameweekText(19, "GW 19")).toBe("Gameweek 19");
  });

  it("keeps a name of its own", () => {
    expect(gameweekText(19, "Final week")).toBe("GW19 · Final week");
  });

  it("keeps a name that mentions a different number", () => {
    expect(gameweekText(19, "Gameweek 18")).toBe("GW19 · Gameweek 18");
    expect(gameweekText(1, "Gameweek 19")).toBe("GW1 · Gameweek 19");
  });
});

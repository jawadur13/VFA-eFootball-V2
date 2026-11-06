import { describe, it, expect } from "vitest";
import { seasonStarted, seasonEnded, type Dated } from "./season-window";

// Real deadlines are stored as 23:59 Dhaka time = 17:59Z.
const gw = (start: string, deadline: string): Dated => ({
  start_date: start,
  deadline: `${deadline}T17:59:00.000Z`,
});

/** Season 8's real shape, trimmed to the ends and one in the middle. */
const season8: Dated[] = [
  gw("2026-06-02", "2026-06-06"),
  gw("2026-07-22", "2026-07-26"),
  gw("2026-08-26", "2026-08-30"),
  gw("2026-08-31", "2026-09-04"),
];

describe("seasonStarted", () => {
  it("is the first Gameweek's start date", () => {
    expect(seasonStarted(season8)).toBe("2026-06-02");
  });

  it("does not depend on the order the Gameweeks arrive in", () => {
    expect(seasonStarted([...season8].reverse())).toBe("2026-06-02");
  });

  it("is null when the season has no Gameweeks yet", () => {
    expect(seasonStarted([])).toBeNull();
  });
});

describe("seasonEnded", () => {
  it("is the last deadline once the whole season has been played", () => {
    expect(seasonEnded(season8, new Date("2026-10-01T00:00:00Z"))).toBe("2026-09-04");
  });

  it("ignores Gameweeks that have not been reached yet", () => {
    // Mid-season: GW18 and GW19 are still to come.
    expect(seasonEnded(season8, new Date("2026-08-29T12:00:00Z"))).toBe("2026-07-26");
  });

  it("dates a late close by the football, not by the day it was closed", () => {
    // Closed three weeks after the last deadline — the season still ended on
    // the 4th, which is the whole point of deriving it.
    expect(seasonEnded(season8, new Date("2026-09-25T00:00:00Z"))).toBe("2026-09-04");
  });

  it("is null before any Gameweek has closed", () => {
    expect(seasonEnded(season8, new Date("2026-06-03T00:00:00Z"))).toBeNull();
  });

  it("is null when the season has no Gameweeks", () => {
    expect(seasonEnded([], new Date("2026-09-25T00:00:00Z"))).toBeNull();
  });

  it("does not depend on the order the Gameweeks arrive in", () => {
    expect(seasonEnded([...season8].reverse(), new Date("2026-10-01T00:00:00Z"))).toBe(
      "2026-09-04",
    );
  });
});

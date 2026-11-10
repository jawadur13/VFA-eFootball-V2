import { describe, expect, it } from "vitest";
import { formatDate, ordinal, seasonLabel, statusLabel, TBD } from "./labels";

describe("statusLabel", () => {
  it.each([
    ["scheduled", "Scheduled"],
    ["played", "Played"],
    ["postponed", "Postponed"],
    ["cancelled", "Cancelled"],
    ["upcoming", "Upcoming"],
    ["active", "Active"],
    ["completed", "Completed"],
    ["retired", "Inactive"],
    ["live", "Live"],
    ["paused", "Paused"],
    ["finished", "Finished"],
    ["setup", "Setup"],
    ["bye", "Bye"],
    ["draft", "Draft"],
    ["published", "Published"],
    ["confirmed", "Confirmed"],
    ["queued", "Queued"],
    ["sold", "Sold"],
    ["unsold", "Unsold"],
    ["kept", "Kept"],
    ["withdrawn", "Withdrawn"],
  ])("%s -> %s", (value, label) => {
    expect(statusLabel(value)).toBe(label);
  });

  it("title-cases unknown values", () => {
    expect(statusLabel("on_hold")).toBe("On Hold");
    expect(statusLabel("awaiting-review")).toBe("Awaiting Review");
    expect(statusLabel("WEIRD")).toBe("Weird");
  });

  it("is forgiving about case and whitespace for known values", () => {
    expect(statusLabel(" Retired ")).toBe("Inactive");
  });

  it("returns an empty string for an empty value", () => {
    expect(statusLabel("")).toBe("");
  });
});

describe("formatDate", () => {
  it("short style", () => {
    expect(formatDate("2026-09-04T10:00:00Z")).toBe("4 Sep 2026");
    expect(formatDate("2026-09-04T10:00:00Z", "short")).toBe("4 Sep 2026");
  });

  it("long style", () => {
    expect(formatDate("2026-09-04T10:00:00Z", "long")).toBe("Friday, 4 September 2026");
  });

  it("uses league (Dhaka) time for instants", () => {
    // 19:30 UTC on the 3rd is 01:30 on the 4th in Dhaka.
    expect(formatDate("2026-09-03T19:30:00Z")).toBe("4 Sep 2026");
  });

  it("never shifts a date-only value", () => {
    expect(formatDate("2026-09-04")).toBe("4 Sep 2026");
    expect(formatDate("2026-09-04", "long")).toBe("Friday, 4 September 2026");
  });

  it("returns the input when it is not a date", () => {
    expect(formatDate("not a date")).toBe("not a date");
  });
});

describe("seasonLabel", () => {
  it("pads to two digits", () => {
    expect(seasonLabel(8)).toBe("Season 08");
    expect(seasonLabel(12)).toBe("Season 12");
  });
});

describe("TBD", () => {
  it("is the placeholder word", () => {
    expect(TBD).toBe("TBD");
  });
});

describe("ordinal", () => {
  it("handles the teens and the usual suffixes", () => {
    expect([1, 2, 3, 4, 11, 12, 13, 21, 22, 112].map(ordinal)).toEqual([
      "1st", "2nd", "3rd", "4th", "11th", "12th", "13th", "21st", "22nd", "112th",
    ]);
  });
});

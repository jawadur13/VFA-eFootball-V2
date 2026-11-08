import { describe, it, expect } from "vitest";
import {
  parseLeagueLocal,
  toLeagueLocalInput,
  formatLeague,
  leagueToday,
  leagueDate,
  formatCalendarDate,
} from "./league-time";

describe("league time (Asia/Dhaka, UTC+6)", () => {
  it("parses a datetime-local value as Dhaka time", () =>
    expect(parseLeagueLocal("2026-08-30T23:59").toISOString()).toBe("2026-08-30T17:59:00.000Z"));
  it("round-trips without drift", () =>
    expect(toLeagueLocalInput(parseLeagueLocal("2026-08-30T23:59").toISOString())).toBe("2026-08-30T23:59"));
  it("accepts seconds from the browser", () =>
    expect(parseLeagueLocal("2026-08-30T23:59:30").toISOString()).toBe("2026-08-30T17:59:30.000Z"));
  it("rejects an impossible date", () => expect(() => parseLeagueLocal("2026-13-45T10:00")).toThrow());
  it("leagueDate uses the Dhaka day after 18:00Z", () =>
    expect(leagueDate("2026-08-30T18:30:00Z")).toBe("2026-08-31"));
  it("rejects a malformed value", () => expect(() => parseLeagueLocal("30/08/2026")).toThrow());
  it("formats in Dhaka regardless of host zone", () => {
    expect(formatLeague("2026-08-30T17:59:00Z", "time")).toMatch(/23:59/);
    expect(formatLeague("2026-08-30T17:59:00Z", "datetime")).toBe("30 Aug 2026, 23:59");
    expect(formatLeague(new Date("2026-08-30T19:00:00Z"), "date")).toBe("31 Aug 2026");
  });
  it("today rolls over at Dhaka midnight, not UTC", () => {
    expect(leagueToday(new Date("2026-11-05T19:30:00Z"))).toBe("2026-11-06");
    expect(leagueToday(new Date("2026-11-05T17:59:00Z"))).toBe("2026-11-05");
  });
  it("leagueDate gives the Dhaka calendar day of a timestamp", () =>
    expect(leagueDate("2026-11-05T19:30:00Z")).toBe("2026-11-06"));
  it("formats a date-only value without shifting the day", () => {
    expect(formatCalendarDate("2026-08-30")).toBe("30 Aug 2026");
    expect(formatCalendarDate("2026-01-01")).toBe("1 Jan 2026");
  });
  it("spells September as Sep everywhere (ICU's en-GB says 'Sept')", () => {
    expect(formatCalendarDate("2026-09-04")).toBe("4 Sep 2026");
    expect(formatLeague("2026-09-04T10:00:00Z", "date")).toBe("4 Sep 2026");
    expect(formatLeague("2026-09-04T10:00:00Z", "datetime")).toBe("4 Sep 2026, 16:00");
  });
});

import { describe, expect, it } from "vitest";
import { deadlinePhase, deadlineText, MAX_PRIORITY_MINUTES, parsePriorityMinutes, priorityWindow } from "./priority-time";

// Gameweek 1's deadline: 4 Dec 2026, 23:59 in Dhaka.
const DEADLINE = "2026-12-04T17:59:00+00:00";
const at = (time: string) => new Date(`2026-12-04T${time}+06:00`).getTime();

describe("priorityWindow", () => {
  it("is the last minutes before the deadline, on its day, in Dhaka time", () =>
    expect(priorityWindow(DEADLINE, 25)).toEqual({ day: "4 Dec 2026", from: "23:34", to: "23:59" }));
  it("can begin the day before", () =>
    expect(priorityWindow("2026-12-04T18:10:00Z", 25)).toEqual({ day: "4 Dec 2026", from: "23:45", to: "00:10" }));
  it("is nothing when it is turned off or the deadline is not a time", () => {
    expect(priorityWindow(DEADLINE, 0)).toBeNull();
    expect(priorityWindow("soon", 25)).toBeNull();
  });
});

describe("deadlineText", () => {
  it("adds when priority time begins", () =>
    expect(deadlineText(DEADLINE, 25)).toBe("4 Dec 2026, 23:59 · priority time from 23:34"));
  it("is the deadline alone when priority time is off", () =>
    expect(deadlineText(DEADLINE, 0)).toBe("4 Dec 2026, 23:59"));
});

describe("deadlinePhase", () => {
  const phase = (time: string, minutes = 25) => deadlinePhase(new Date(DEADLINE).getTime(), minutes, at(time));
  it("is open until priority time begins", () => expect(phase("23:33:59")).toBe("open"));
  it("is priority from its first second to its last", () => {
    expect(phase("23:34:00")).toBe("priority");
    expect(phase("23:58:59")).toBe("priority");
  });
  it("has passed at the deadline itself", () => expect(phase("23:59:00")).toBe("passed"));
  it("goes straight from open to passed when priority time is off", () => {
    expect(phase("23:58:59", 0)).toBe("open");
    expect(phase("23:59:00", 0)).toBe("passed");
  });
});

describe("parsePriorityMinutes", () => {
  it("takes whole minutes, and 0 for off", () => {
    expect(parsePriorityMinutes("25")).toBe(25);
    expect(parsePriorityMinutes(" 40 ")).toBe(40);
    expect(parsePriorityMinutes("0")).toBe(0);
    expect(parsePriorityMinutes(String(MAX_PRIORITY_MINUTES))).toBe(MAX_PRIORITY_MINUTES);
  });
  it("refuses everything else", () => {
    for (const bad of ["", "  ", "-5", "2.5", "1e2", "abc", String(MAX_PRIORITY_MINUTES + 1)])
      expect(parsePriorityMinutes(bad)).toBeNull();
  });
});

import { describe, expect, it } from "vitest";
import { roundWeek, weekSetMessage, successText } from "./fixture-feedback";

const m = (gameweek_id: string | null, leg: number | null = null, is_two_legged = false) => ({
  gameweek_id,
  leg,
  is_two_legged,
});

describe("roundWeek", () => {
  it("reads one shared week", () => {
    expect(roundWeek([m("w1"), m("w1")])).toEqual({ currentWeekId: "w1", mixed: false, settable: 2 });
  });

  it("an all-unassigned round is not mixed", () => {
    expect(roundWeek([m(null), m(null)])).toEqual({ currentWeekId: null, mixed: false, settable: 2 });
  });

  it("flags a round whose matches sit in different weeks", () => {
    expect(roundWeek([m("w1"), m(null)])).toEqual({ currentWeekId: null, mixed: true, settable: 2 });
  });

  it("legs keep their own week and are not counted", () => {
    expect(roundWeek([m("w1"), m("w2", 1), m("w3", 2)])).toEqual({
      currentWeekId: "w1",
      mixed: false,
      settable: 1,
    });
  });

  it("a tie follows its legs: it counts toward the week shown but is not set", () => {
    expect(roundWeek([m("w1"), m("w1", null, true)])).toEqual({
      currentWeekId: "w1",
      mixed: false,
      settable: 1,
    });
  });

  it("an empty round has no week", () => {
    expect(roundWeek([])).toEqual({ currentWeekId: null, mixed: false, settable: 0 });
  });
});

describe("weekSetMessage", () => {
  it("counts the matches", () => {
    expect(weekSetMessage(3, false)).toBe("Week set for 3 matches.");
    expect(weekSetMessage(1, false)).toBe("Week set for 1 match.");
  });
  it("says cleared when the week was removed", () => {
    expect(weekSetMessage(2, true)).toBe("Week cleared for 2 matches.");
  });
  it("falls back when there is nothing to count", () => {
    expect(weekSetMessage(0, false)).toBe("Week set.");
    expect(weekSetMessage(0, true)).toBe("Week cleared.");
  });
});

describe("successText", () => {
  it("passes a string through", () => {
    expect(successText("Saved.", new FormData())).toBe("Saved.");
  });
  it("calls a function with the submitted form", () => {
    const fd = new FormData();
    fd.set("label", "Final");
    expect(successText((f) => `Round ${f.get("label")} saved.`, fd)).toBe("Round Final saved.");
  });
  it("is null when there is no message", () => {
    expect(successText(undefined, new FormData())).toBeNull();
  });
});

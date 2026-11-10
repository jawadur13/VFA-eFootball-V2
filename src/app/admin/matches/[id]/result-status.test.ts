import { describe, expect, it } from "vitest";
import { savedMessage, scoreValue, statusAfterScoreEdit } from "./result-status";

describe("scoreValue", () => {
  it("reads whole numbers and nothing else", () => {
    expect(scoreValue("3")).toBe(3);
    expect(scoreValue(" 0 ")).toBe(0);
    expect(scoreValue("")).toBeNull();
    expect(scoreValue("-1")).toBeNull();
    expect(scoreValue("1.5")).toBeNull();
    expect(scoreValue("e")).toBeNull();
  });
});

describe("statusAfterScoreEdit", () => {
  const base = { status: "scheduled", home: "2", away: "1", chosenByHand: false };

  it("moves a scheduled match to played once both scores are in", () => {
    expect(statusAfterScoreEdit(base)).toEqual({ status: "played", autoPlayed: true });
    expect(statusAfterScoreEdit({ ...base, home: "0", away: "0" }).status).toBe("played");
  });

  it("waits for the second score", () => {
    expect(statusAfterScoreEdit({ ...base, away: "" })).toEqual({
      status: "scheduled",
      autoPlayed: false,
    });
    expect(statusAfterScoreEdit({ ...base, home: "x" }).status).toBe("scheduled");
  });

  it("leaves any other status alone", () => {
    for (const status of ["live", "postponed", "bye", "played"]) {
      expect(statusAfterScoreEdit({ ...base, status })).toEqual({ status, autoPlayed: false });
    }
  });

  it("respects a status picked by hand", () => {
    expect(statusAfterScoreEdit({ ...base, chosenByHand: true }).status).toBe("scheduled");
  });

  it("moves back to scheduled when a score it relied on is cleared or broken", () => {
    const auto = { ...base, status: "played", autoPlayed: true };
    expect(statusAfterScoreEdit({ ...auto, away: "" })).toEqual({
      status: "scheduled",
      autoPlayed: false,
    });
    expect(statusAfterScoreEdit({ ...auto, home: "-1" }).status).toBe("scheduled");
    expect(statusAfterScoreEdit({ ...auto, home: "3" })).toEqual({
      status: "played",
      autoPlayed: true,
    });
  });

  it("never reverts a played status the form did not set", () => {
    expect(statusAfterScoreEdit({ ...base, status: "played", away: "" })).toEqual({
      status: "played",
      autoPlayed: false,
    });
  });
});

describe("savedMessage", () => {
  it("says a played result counts", () => {
    expect(savedMessage("played")).toBe("Result saved.");
  });

  it("says a scheduled match does not count yet", () => {
    expect(savedMessage("scheduled")).toBe(
      "Scores saved; the match is still scheduled and doesn't count yet.",
    );
  });

  it("names the other statuses", () => {
    expect(savedMessage("live")).toMatch(/live/);
    expect(savedMessage("postponed")).toMatch(/postponed/);
    expect(savedMessage("bye")).toMatch(/bye/);
  });
});

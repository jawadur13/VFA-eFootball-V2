import { describe, expect, it } from "vitest";
import { planParticipants } from "./participants";

const enrolment = (teamId: string) => ({ id: `row-${teamId}`, teamId });

describe("planParticipants", () => {
  it("adds what is newly ticked", () => {
    const plan = planParticipants([enrolment("a")], ["a", "b"]);
    expect(plan.toAdd).toEqual(["b"]);
    expect(plan.toRemove).toEqual([]);
  });

  it("removes what has been unticked", () => {
    const plan = planParticipants([enrolment("a"), enrolment("b")], ["a"]);
    expect(plan.toAdd).toEqual([]);
    expect(plan.toRemove).toEqual([enrolment("b")]);
  });

  it("does nothing when nothing changed", () => {
    // The Save button is disabled in this state, but the action has to be
    // safe if it is reached anyway — a second submit must not enrol twice.
    const plan = planParticipants([enrolment("a"), enrolment("b")], ["b", "a"]);
    expect(plan.toAdd).toEqual([]);
    expect(plan.toRemove).toEqual([]);
  });

  it("adds and removes in the same save", () => {
    const plan = planParticipants([enrolment("a"), enrolment("b")], ["b", "c"]);
    expect(plan.toAdd).toEqual(["c"]);
    expect(plan.toRemove).toEqual([enrolment("a")]);
  });

  it("empties the competition when nothing is ticked", () => {
    const plan = planParticipants([enrolment("a"), enrolment("b")], []);
    expect(plan.toAdd).toEqual([]);
    expect(plan.toRemove).toHaveLength(2);
  });

  it("fills an empty competition", () => {
    const plan = planParticipants([], ["a", "b", "c"]);
    expect(plan.toAdd).toEqual(["a", "b", "c"]);
    expect(plan.toRemove).toEqual([]);
  });

  it("counts a club ticked twice once", () => {
    // A form can submit a repeated value; enrolling twice would violate the
    // unique constraint and fail the whole save.
    expect(planParticipants([], ["a", "a", "b"]).toAdd).toEqual(["a", "b"]);
  });

  it("carries the enrolment row id, not the team id, for deletion", () => {
    // The row to delete is identified by its own id — deleting by team id
    // would reach into other competitions.
    const plan = planParticipants([{ id: "enrolment-7", teamId: "a" }], []);
    expect(plan.toRemove[0].id).toBe("enrolment-7");
  });
});

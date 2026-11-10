import { describe, expect, it } from "vitest";
import { positionHeading, stagePath } from "@/lib/match-context";

const rounds = [
  { number: 1, label: "Quarter-final" },
  { number: 2, label: "Semi-final" },
  { number: 3, label: "Final" },
];

describe("stagePath", () => {
  it("names the round, the aggregate and where the winner goes next", () => {
    expect(
      stagePath({ roundNumber: 2, roundLabel: "Semi-final", rounds, aggregate: { home: 2, away: 2 } }),
    ).toBe("Semi-final · agg. 2–2 → Final");
  });

  it("has no arrow from the last round", () => {
    expect(stagePath({ roundNumber: 3, roundLabel: "Final", rounds, aggregate: null })).toBe("Final");
  });

  it("omits the aggregate for a one-off match", () => {
    expect(stagePath({ roundNumber: 1, roundLabel: "Quarter-final", rounds, aggregate: null })).toBe(
      "Quarter-final → Semi-final",
    );
  });

  it("falls back to Round N when a round has no label", () => {
    expect(
      stagePath({
        roundNumber: 1,
        roundLabel: null,
        rounds: [
          { number: 1, label: null },
          { number: 2, label: null },
        ],
        aggregate: null,
      }),
    ).toBe("Round 1 → Round 2");
  });

  it("is null without a round or without a knockout round list", () => {
    expect(stagePath({ roundNumber: null, roundLabel: null, rounds, aggregate: null })).toBeNull();
    expect(stagePath({ roundNumber: 1, roundLabel: "X", rounds: null, aggregate: null })).toBeNull();
    expect(stagePath({ roundNumber: 1, roundLabel: "X", rounds: [], aggregate: null })).toBeNull();
  });

  it("never points the winner at a third-place playoff", () => {
    expect(
      stagePath({
        roundNumber: 2,
        roundLabel: "Semi Final",
        rounds: [
          { number: 2, label: "Semi Final" },
          { number: 3, label: "Third Place Playoff" },
          { number: 4, label: "Final" },
        ],
        aggregate: null,
      }),
    ).toBe("Semi Final → Final");
  });

  it("gives the third-place game itself no arrow", () => {
    const r = [
      { number: 2, label: "Semi Final" },
      { number: 3, label: "Third Place Playoff" },
      { number: 4, label: "Final" },
    ];
    expect(stagePath({ roundNumber: 3, roundLabel: "Third Place Playoff", rounds: r, aggregate: null })).toBe(
      "Third Place Playoff",
    );
  });

  it("recognises the playoff by its bracket slot when the label does not say", () => {
    const r = [
      { number: 3, label: "Round 3" },
      { number: 4, label: "Final" },
    ];
    expect(stagePath({ roundNumber: 3, roundLabel: null, bracketSlot: "3rd place", rounds: r, aggregate: null })).toBe(
      "Round 3",
    );
  });

  it("treats 3rd Place and Bronze labels as the playoff, as a current round and as a target", () => {
    for (const label of ["3rd Place", "Bronze Final"]) {
      const r = [
        { number: 1, label: "Semi Final" },
        { number: 2, label },
        { number: 3, label: "Final" },
      ];
      expect(stagePath({ roundNumber: 1, roundLabel: "Semi Final", rounds: r, aggregate: null })).toBe(
        "Semi Final → Final",
      );
      expect(stagePath({ roundNumber: 2, roundLabel: label, rounds: r, aggregate: null })).toBe(label);
    }
  });

  it("quotes the settled tie's aggregate for a supermatch (round label of the tie it decided)", () => {
    expect(
      stagePath({ roundNumber: 2, roundLabel: "Semi Final", rounds, aggregate: { home: 6, away: 6 } }),
    ).toBe("Semi Final · agg. 6–6 → Final");
  });

  it("still names the round when its number is not in the list, with no arrow", () => {
    expect(stagePath({ roundNumber: 9, roundLabel: "Odd", rounds, aggregate: null })).toBe("Odd");
  });

  it("skips gaps in round numbers", () => {
    expect(
      stagePath({
        roundNumber: 1,
        roundLabel: "A",
        rounds: [
          { number: 1, label: "A" },
          { number: 4, label: "D" },
        ],
        aggregate: null,
      }),
    ).toBe("A → D");
  });
});

describe("positionHeading", () => {
  it("says which position it is", () => {
    expect(positionHeading(true)).toBe("Final league position");
    expect(positionHeading(false)).toBe("League position now");
  });
});

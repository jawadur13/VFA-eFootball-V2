import { describe, expect, it } from "vitest";
import { byOpponent, meetings, tally, type SidedMatch } from "./head-to-head";

const A = "team-a";
const B = "team-b";
const C = "team-c";

function match(over: Partial<SidedMatch>): SidedMatch {
  return {
    homeTeamId: A,
    awayTeamId: B,
    homeName: "Alpha FC",
    awayName: "Beta FC",
    homeSlug: "alpha-fc",
    awaySlug: "beta-fc",
    homeLogo: null,
    awayLogo: null,
    homeScore: 0,
    awayScore: 0,
    status: "played",
    ...over,
  };
}

describe("tally", () => {
  it("counts a win, a draw and a loss from the club's own side", () => {
    const result = tally(
      [
        match({ homeScore: 3, awayScore: 1 }),
        match({ homeScore: 2, awayScore: 2 }),
        // Away from home, so the scores read the other way round.
        match({ homeTeamId: B, awayTeamId: A, homeScore: 4, awayScore: 0 }),
      ],
      A,
    );

    expect(result).toEqual({
      played: 3,
      won: 1,
      drawn: 1,
      lost: 1,
      goalsFor: 5,
      goalsAgainst: 7,
    });
  });

  it("is the same three matches seen from the other club", () => {
    const list = [
      match({ homeScore: 3, awayScore: 1 }),
      match({ homeScore: 2, awayScore: 2 }),
      match({ homeTeamId: B, awayTeamId: A, homeScore: 4, awayScore: 0 }),
    ];

    const mine = tally(list, A);
    const theirs = tally(list, B);

    expect(theirs.won).toBe(mine.lost);
    expect(theirs.lost).toBe(mine.won);
    expect(theirs.drawn).toBe(mine.drawn);
    expect(theirs.goalsFor).toBe(mine.goalsAgainst);
  });

  it("treats a level score as a draw, however the tie was settled", () => {
    // Penalties decide who goes through; they do not rewrite the scoreline,
    // and the all-time record counts it the same way.
    const result = tally([match({ homeScore: 1, awayScore: 1 })], A);
    expect(result.drawn).toBe(1);
    expect(result.won).toBe(0);
  });

  it("ignores a match that has not been played or has no score", () => {
    const result = tally(
      [
        match({ status: "scheduled", homeScore: null, awayScore: null }),
        // A played match whose score was never recorded counts for nothing.
        match({ homeScore: null, awayScore: null }),
      ],
      A,
    );
    expect(result.played).toBe(0);
  });

  it("ignores a match the club did not play in", () => {
    const result = tally([match({ homeTeamId: B, awayTeamId: C })], A);
    expect(result.played).toBe(0);
  });
});

describe("meetings", () => {
  it("keeps only the matches between the two, either way round", () => {
    const list = [
      match({ homeTeamId: A, awayTeamId: B }),
      match({ homeTeamId: B, awayTeamId: A }),
      match({ homeTeamId: A, awayTeamId: C }),
    ];
    expect(meetings(list, A, B)).toHaveLength(2);
  });

  it("keeps the order it was given", () => {
    const list = [
      match({ homeScore: 1, awayScore: 0 }),
      match({ homeScore: 2, awayScore: 0 }),
    ];
    expect(meetings(list, A, B).map((m) => m.homeScore)).toEqual([1, 2]);
  });
});

describe("byOpponent", () => {
  it("gives one row per opponent, most-played first", () => {
    const rows = byOpponent(
      [
        match({ awayTeamId: B, homeScore: 1, awayScore: 0 }),
        match({ awayTeamId: B, homeScore: 0, awayScore: 1 }),
        match({ awayTeamId: C, awayName: "Gamma FC", homeScore: 2, awayScore: 2 }),
      ],
      A,
    );

    expect(rows.map((row) => row.teamId)).toEqual([B, C]);
    expect(rows[0]).toMatchObject({ played: 2, won: 1, lost: 1, name: "Beta FC" });
    expect(rows[1]).toMatchObject({ played: 1, drawn: 1, name: "Gamma FC" });
  });

  it("names the opponent whichever side of the fixture they were on", () => {
    // Away from home: the opponent is the home side, and the row must take
    // its name and link from there rather than from the away columns.
    const rows = byOpponent(
      [
        match({
          homeTeamId: B,
          awayTeamId: A,
          homeName: "Beta FC",
          homeSlug: "beta-fc",
          awayName: "Alpha FC",
          awaySlug: "alpha-fc",
        }),
      ],
      A,
    );
    expect(rows[0]).toMatchObject({ teamId: B, name: "Beta FC", slug: "beta-fc" });
  });

  it("orders equal opponents by name so the table does not shuffle", () => {
    const rows = byOpponent(
      [
        match({ awayTeamId: C, awayName: "Zulu FC" }),
        match({ awayTeamId: B, awayName: "Beta FC" }),
      ],
      A,
    );
    expect(rows.map((row) => row.name)).toEqual(["Beta FC", "Zulu FC"]);
  });
});

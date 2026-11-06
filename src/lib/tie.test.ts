import { describe, expect, it } from "vitest";
import {
  aggregateFor,
  bothLegsPlayed,
  aggregateSummary,
  games,
  isGame,
  isLeg,
  isTieNode,
  legLabel,
  needsSupermatch,
  roundWithLeg,
  showsAggregate,
  supermatchDefaults,
  tieNodes,
  type TieShaped,
} from "./tie";

const ordinary: TieShaped = { isTwoLegged: false, tieId: null, leg: null };
const tie: TieShaped = { isTwoLegged: true, tieId: null, leg: null };
const legOne: TieShaped = { isTwoLegged: false, tieId: "t1", leg: 1 };
const legTwo: TieShaped = { isTwoLegged: false, tieId: "t1", leg: 2 };

describe("the rule", () => {
  it("counts an ordinary match as a game", () => {
    expect(isGame(ordinary)).toBe(true);
  });

  it("counts a leg as a game — this is the whole change", () => {
    // Before 0025 a leg was not a match at all, which is why Dream Fail Team
    // read 30 played where they had played 33.
    expect(isGame(legOne)).toBe(true);
    expect(isGame(legTwo)).toBe(true);
  });

  it("does not count the tie itself", () => {
    expect(isGame(tie)).toBe(false);
    expect(isTieNode(tie)).toBe(true);
  });

  it("separates a leg from a stand-alone match", () => {
    expect(isLeg(legOne)).toBe(true);
    expect(isLeg(ordinary)).toBe(false);
    expect(isLeg(tie)).toBe(false);
  });

  it("splits a list the two ways, and loses nothing", () => {
    const all = [ordinary, tie, legOne, legTwo];
    expect(games(all)).toEqual([ordinary, legOne, legTwo]);
    expect(tieNodes(all)).toEqual([tie]);
    expect(games(all).length + tieNodes(all).length).toBe(all.length);
  });
});

describe("labels", () => {
  it("names the leg", () => {
    expect(legLabel(legOne)).toBe("Leg 1 of 2");
    expect(legLabel(legTwo)).toBe("Leg 2 of 2");
  });

  it("says nothing about a match that is not one", () => {
    expect(legLabel(ordinary)).toBeNull();
    expect(legLabel(tie)).toBeNull();
  });

  it("puts the leg after the round", () => {
    expect(roundWithLeg("Quarter Final", legTwo)).toBe("Quarter Final · Leg 2 of 2");
  });

  it("carries either half alone", () => {
    expect(roundWithLeg(null, legOne)).toBe("Leg 1 of 2");
    expect(roundWithLeg("Round 12", ordinary)).toBe("Round 12");
    expect(roundWithLeg(null, ordinary)).toBeNull();
  });
});

describe("the aggregate on a leg's card", () => {
  // Season 8's Quarter Final Playoff, both legs, as they are in the database.
  const wtf = "wtf";
  const dft = "dft";
  const played = {
    id: "t1",
    homeTeamId: wtf,
    awayTeamId: dft,
    homeScore: 3,
    awayScore: 10,
    winnerTeamId: dft,
    status: "played",
  };

  it("reads straight when the leg is the way the tie is written", () => {
    const leg = { tieId: "t1", homeTeamId: wtf, awayTeamId: dft };
    expect(aggregateFor(leg, played)).toEqual({
      home: 3,
      away: 10,
      winnerTeamId: dft,
    });
  });

  it("turns round for the second leg, which was played the other way", () => {
    // The hazard this function exists for: printed as-is, DFT's 10–3 would
    // appear on their own card as 3–10.
    const leg = { tieId: "t1", homeTeamId: dft, awayTeamId: wtf };
    expect(aggregateFor(leg, played)).toEqual({
      home: 10,
      away: 3,
      winnerTeamId: dft,
    });
  });

  it("says nothing while the tie is unplayed", () => {
    const leg = { tieId: "t1", homeTeamId: wtf, awayTeamId: dft };
    expect(
      aggregateFor(leg, {
        ...played,
        status: "scheduled",
        homeScore: null,
        awayScore: null,
      }),
    ).toBeNull();
  });

  it("says nothing when only one leg has a score", () => {
    const leg = { tieId: "t1", homeTeamId: wtf, awayTeamId: dft };
    expect(aggregateFor(leg, { ...played, homeScore: null })).toBeNull();
  });

  it("refuses to guess when the clubs do not match the tie", () => {
    const leg = { tieId: "t1", homeTeamId: "someone-else", awayTeamId: dft };
    expect(aggregateFor(leg, played)).toBeNull();
  });

  it("keeps a level aggregate level, and still names who went through", () => {
    // Semi Final: 6–6, settled by a supermatch. Neither leg was a draw.
    const level = { ...played, homeScore: 6, awayScore: 6, winnerTeamId: dft };
    const leg = { tieId: "t1", homeTeamId: dft, awayTeamId: wtf };
    expect(aggregateFor(leg, level)).toEqual({
      home: 6,
      away: 6,
      winnerTeamId: dft,
    });
  });
});

describe("which leg carries the aggregate", () => {
  it("is the second, once played", () => {
    expect(showsAggregate({ ...legTwo, status: "played" })).toBe(true);
  });

  it("is not the first — that would just repeat its own score", () => {
    expect(showsAggregate({ ...legOne, status: "played" })).toBe(false);
  });

  it("is not an unplayed second leg — that would announce a result early", () => {
    expect(showsAggregate({ ...legTwo, status: "scheduled" })).toBe(false);
  });

  it("is never an ordinary match", () => {
    expect(showsAggregate({ ...ordinary, status: "played" })).toBe(false);
  });
});

describe("how a tie finished, in one sentence", () => {
  it("names the aggregate and who went through", () => {
    expect(
      aggregateSummary({
        home: 10,
        away: 3,
        winnerName: "Dream Fail Team",
        settledBySupermatch: false,
      }),
    ).toBe("10–3 on aggregate · Dream Fail Team advance");
  });

  it("says why there was a third match", () => {
    // Season 8's Semi Final: 6–6 over two legs, and a supermatch decided it.
    // Without this clause the cup reads as though the tie was played three
    // times and nobody explains the extra one.
    expect(
      aggregateSummary({
        home: 6,
        away: 6,
        winnerName: "Dream Fail Team",
        settledBySupermatch: true,
      }),
    ).toBe("6–6 on aggregate · settled by a supermatch · Dream Fail Team advance");
  });

  it("stops at the aggregate while nobody has gone through", () => {
    expect(
      aggregateSummary({ home: 2, away: 2, winnerName: null, settledBySupermatch: false }),
    ).toBe("2–2 on aggregate");
  });
});

describe("when a tie is owed a supermatch", () => {
  const level = {
    homeScore: 6,
    awayScore: 6,
    winnerTeamId: null,
    deciderMatchId: null,
    legsScored: 2,
  };

  it("is level after both legs, with nothing to settle it", () => {
    expect(needsSupermatch(level)).toBe(true);
  });

  it("is not owed one when somebody won on aggregate", () => {
    expect(needsSupermatch({ ...level, homeScore: 10, awayScore: 3 })).toBe(false);
  });

  it("is not owed one when away goals already settled it", () => {
    // A level aggregate with a winner means a rule decided it and no third
    // match was ever played. Offering one here would invent a fixture.
    expect(needsSupermatch({ ...level, winnerTeamId: "dft" })).toBe(false);
  });

  it("is not owed a second one", () => {
    expect(needsSupermatch({ ...level, deciderMatchId: "m1" })).toBe(false);
  });

  it("is not owed one on the strength of a single leg", () => {
    // The trap: a tie with one leg entered has an aggregate too — that leg's
    // score. 3–3 in leg 1 is not a level tie, it is half a tie.
    expect(
      needsSupermatch({ ...level, homeScore: 3, awayScore: 3, legsScored: 1 }),
    ).toBe(false);
  });

  it("is not owed one before a ball is kicked", () => {
    expect(
      needsSupermatch({ ...level, homeScore: null, awayScore: null, legsScored: 0 }),
    ).toBe(false);
  });
});

describe("when a tie can be settled", () => {
  const played = { status: "played", home_score: 2, away_score: 1 };

  it("needs both legs played", () => {
    expect(bothLegsPlayed([played, { ...played, home_score: 0, away_score: 0 }])).toBe(true);
  });

  it("is not settled by one played leg and one still to come", () => {
    expect(
      bothLegsPlayed([played, { status: "scheduled", home_score: null, away_score: null }]),
    ).toBe(false);
  });

  it("does not count a live leg as played", () => {
    expect(bothLegsPlayed([played, { status: "live", home_score: 1, away_score: 0 }])).toBe(
      false,
    );
  });

  it("does not count a leg marked played without both scores, as the engine does not", () => {
    expect(bothLegsPlayed([played, { status: "played", home_score: 1, away_score: null }])).toBe(
      false,
    );
    expect(
      bothLegsPlayed([played, { status: "played", home_score: null, away_score: null }]),
    ).toBe(false);
  });

  it("is not settled with no legs at all", () => {
    expect(bothLegsPlayed([])).toBe(false);
  });
});

describe("where a supermatch goes", () => {
  // Season 8's Semi Final, as it is in the database.
  const legs = [
    { leg: 1, homeTeamId: "dft", awayTeamId: "mys", gameweekId: "gw16" },
    { leg: 2, homeTeamId: "mys", awayTeamId: "dft", gameweekId: "gw17" },
  ];

  it("is hosted by the second leg's host, in the second leg's week", () => {
    // Both of Season 8's supermatches were, which is the only evidence there
    // is — and it makes sense as a rule: the tie is still alive at the end of
    // leg 2, so it is settled there and then.
    expect(supermatchDefaults(legs)).toEqual({
      homeTeamId: "mys",
      awayTeamId: "dft",
      gameweekId: "gw17",
    });
  });

  it("does not take leg 1's ground by mistake", () => {
    expect(supermatchDefaults(legs)?.homeTeamId).not.toBe("dft");
  });

  it("carries no Gameweek when the second leg has none", () => {
    expect(
      supermatchDefaults([legs[0], { ...legs[1], gameweekId: null }])?.gameweekId,
    ).toBeNull();
  });

  it("has nothing to say without a second leg", () => {
    expect(supermatchDefaults([legs[0]])).toBeNull();
    expect(supermatchDefaults([])).toBeNull();
  });
});

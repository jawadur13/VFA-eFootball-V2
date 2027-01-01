import { describe, expect, it } from "vitest";
import { possibleClubs, sideLabel, slotSources, slotText, type Feeder } from "./slot-source";

const club = (name: string) => ({ name });
const feeder = (over: Partial<Feeder>): Feeder => ({
  bracket_slot: "QF1",
  next_slot: "home",
  home: null,
  away: null,
  ...over,
});

describe("slotSources", () => {
  it("names the two clubs that can arrive once the earlier match has both", () => {
    const { home, away } = slotSources({
      feeders: [
        feeder({
          bracket_slot: "R1-1",
          next_slot: "away",
          home: club("Mystic Spyder"),
          away: club("RAVENIX"),
        }),
      ],
      leg: null,
      roundLabel: "Quarter Final",
    });
    expect(home).toBeNull();
    expect(away).toEqual({ outcome: "winner", slot: "R1-1", clubs: ["Mystic Spyder", "RAVENIX"] });
    expect(slotText(away!)).toBe("Mystic Spyder / RAVENIX");
  });

  it("names the earlier match while one of its clubs is unknown", () => {
    const { home, away } = slotSources({
      feeders: [
        feeder({ bracket_slot: "QF1", next_slot: "home", home: club("Blaze Dominion FC") }),
        feeder({ bracket_slot: "QF4", next_slot: "away" }),
      ],
      leg: null,
      roundLabel: "Semi Final",
    });
    expect(slotText(home!)).toBe("Winner of QF1");
    expect(slotText(away!)).toBe("Winner of QF4");
  });

  it("turns round for a second leg, which is played the other way about", () => {
    const feeders = [feeder({ bracket_slot: "QF2", next_slot: "away" })];
    expect(slotSources({ feeders, leg: 1, roundLabel: "Semi Final" }).away?.slot).toBe("QF2");
    const second = slotSources({ feeders, leg: 2, roundLabel: "Semi Final" });
    expect(second.home?.slot).toBe("QF2");
    expect(second.away).toBeNull();
  });

  it("sends the semi-final losers to the third place playoff (rulebook 7.1)", () => {
    const { home, away } = slotSources({ feeders: [], leg: null, roundLabel: "Third Place Playoff" });
    expect(slotText(home!)).toBe("Loser of SF1");
    expect(slotText(away!)).toBe("Loser of SF2");
  });

  it("says nothing it does not know", () => {
    expect(slotSources({ feeders: [], leg: null, roundLabel: "Final" })).toEqual({ home: null, away: null });
    expect(slotSources({ feeders: [feeder({ bracket_slot: null })], leg: null, roundLabel: null }).home).toBeNull();
    expect(slotSources({ feeders: [feeder({ next_slot: null })], leg: null, roundLabel: null })).toEqual({
      home: null,
      away: null,
    });
  });
});

describe("sideLabel", () => {
  const from = { outcome: "winner", slot: "QF1", clubs: null } as const;

  it("prefers the club, then where it comes from, then TBD", () => {
    expect(sideLabel("NR Elite", from)).toBe("NR Elite");
    expect(sideLabel(null, from)).toBe("Winner of QF1");
    expect(sideLabel(null, null)).toBe("TBD");
    expect(sideLabel(null, undefined)).toBe("TBD");
  });
});

describe("possibleClubs", () => {
  it("lists the clubs a search should find the match by", () => {
    expect(
      possibleClubs({
        homeFrom: null,
        awayFrom: { outcome: "winner", slot: "R1-1", clubs: ["Mystic Spyder", "RAVENIX"] },
      }),
    ).toEqual(["Mystic Spyder", "RAVENIX"]);
    expect(possibleClubs({ homeFrom: null, awayFrom: null })).toEqual([]);
  });
});

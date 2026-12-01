import { describe, expect, it } from "vitest";
import { DRAWS, clubFixtures, findDraw, isPrefilled, potClubs, type DrawRecord, type PotNo } from "./record";

/*
  The record is the draw. These check that what was written down obeys every
  rule of the draw (rulebook 4.4 and the pot plan), so a damaged or hand-edited
  record fails the build instead of reaching the page.
*/

const potOf = (r: DrawRecord) => new Map(r.clubs.map((c) => [c.id, c.pot]));

describe.each(DRAWS.map((r) => [`${r.season.name} ${r.competition.code}`, r] as const))("%s draw", (_, r) => {
  it("has eleven clubs, four, four and three to a pot, seeded in order", () => {
    expect(r.clubs).toHaveLength(11);
    expect([1, 2, 3].map((p) => potClubs(r, p as PotNo).length)).toEqual([4, 4, 3]);
    const seeds = r.clubs.map((c) => c.seed);
    expect(seeds).toEqual([...seeds].sort((a, b) => a - b));
    for (const c of r.clubs) expect(c.pot).toBe(c.seed <= 4 ? 1 : c.seed <= 8 ? 2 : 3);
  });

  it("has 33 fixtures, no club against itself, no pair twice", () => {
    expect(r.fixtures).toHaveLength(33);
    const pairs = r.fixtures.map((f) => [f.home, f.away].sort().join("|"));
    expect(new Set(pairs).size).toBe(33);
    for (const f of r.fixtures) expect(f.home).not.toBe(f.away);
  });

  it("gives every club six opponents, three at home and three away, as its ticket says", () => {
    const pots = potOf(r);
    for (const c of r.clubs) {
      const games = clubFixtures(r, c.id);
      expect(games, c.name).toHaveLength(6);
      expect(new Set(games.map((g) => g.opponent)).size, c.name).toBe(6);
      expect(games.filter((g) => g.venue === "H"), c.name).toHaveLength(3);
      const wanted = r.slots[c.id].map((s) => `${s.pot}${s.venue}`).sort();
      const got = games.map((g) => `${pots.get(g.opponent)}${g.venue}`).sort();
      expect(got, c.name).toEqual(wanted);
    }
  });

  it("hands out the tickets of the plan", () => {
    const tickets = (p: PotNo) => potClubs(r, p).map((id) => r.tickets[id]).sort();
    expect(tickets(1)).toEqual(["b1away", "b1home", "standard", "standard"]);
    expect(tickets(2)).toEqual(["b2away", "b2home", "standard", "standard"]);
    expect(tickets(3)).toEqual(["standard", "standard", "standard"]);
    expect(r.ticketDraws.map((t) => t.club)).toEqual([...potClubs(r, 1), ...potClubs(r, 2)]);
  });

  it("draws every ball once, a pot at a time, and every pick from its bowl", () => {
    expect(r.clubDraws.map((d) => d.pot)).toEqual([1, 1, 1, 1, 2, 2, 2, 2, 3, 3, 3]);
    expect(new Set(r.clubDraws.map((d) => d.club)).size).toBe(11);
    const drawn = r.clubDraws.flatMap((d) => d.picks.filter((p) => !isPrefilled(p)));
    expect(drawn).toHaveLength(33);
    for (const p of drawn) {
      if (isPrefilled(p)) continue;
      expect(p.options).toContain(p.picked);
      for (const o of p.options) expect(p.eligible).toContain(o);
    }
  });

  it("is what the picks add up to", () => {
    const fromPicks = r.clubDraws.flatMap((d) =>
      d.picks.flatMap((p) => (isPrefilled(p) ? [] : [p.venue === "H" ? `${d.club}>${p.picked}` : `${p.picked}>${d.club}`])),
    );
    expect(fromPicks).toEqual(r.fixtures.map((f) => `${f.home}>${f.away}`));
  });

  it("is found by season and competition", () => {
    expect(findDraw(r.season.number, r.competition.slug)).toBe(r);
    expect(findDraw(r.season.number + 1, r.competition.slug)).toBeNull();
  });
});

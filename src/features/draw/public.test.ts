import { describe, expect, it } from "vitest";
import { DRAWS, toPublicDraw } from "./record";
import { clubGames } from "./public";

/*
  The page shows a random draw. How it was balanced (pots, tickets, the bowl
  for each pick, the seeding) stays on the server, and none of it may reach
  the browser, whose copy is all a visitor can read in the page source.
*/

const record = DRAWS[0];
const draw = toPublicDraw(record);
const pair = (a: string, b: string) => [a, b].sort().join("|");

describe("toPublicDraw", () => {
  it("carries nothing about how the draw was balanced", () => {
    expect(Object.keys(draw).sort()).toEqual(
      ["clubs", "competition", "drawnAt", "fixtures", "reveal", "season", "stage", "title"].sort(),
    );
    for (const c of draw.clubs) expect(Object.keys(c).sort()).toEqual(["id", "name", "slug"]);
    const text = JSON.stringify(draw);
    for (const word of ["pot", "ticket", "seed", "options", "eligible", "b1home", "standard", "seasonEightFinish"]) {
      expect(text.toLowerCase()).not.toContain(word.toLowerCase());
    }
  });

  it("lists the clubs alphabetically and keeps the result exactly", () => {
    const names = draw.clubs.map((c) => c.name);
    expect(names).toEqual([...names].sort((a, b) => a.localeCompare(b)));
    const want = record.fixtures.map((f) => `${f.home}>${f.away}`).sort();
    expect(draw.fixtures.map((f) => `${f.home}>${f.away}`).sort()).toEqual(want);
  });

  it("brings every ball out once and reveals every fixture exactly once", () => {
    expect(draw.reveal.map((r) => r.club).sort()).toEqual(draw.clubs.map((c) => c.id).sort());
    const revealed = draw.reveal.flatMap((r) => r.opponents.map((o) => pair(r.club, o)));
    expect(revealed).toHaveLength(33);
    expect(new Set(revealed)).toEqual(new Set(draw.fixtures.map((f) => pair(f.home, f.away))));
  });

  it("does not bring the balls out in seeding order", () => {
    const seedOrder = [...record.clubs].sort((a, b) => a.seed - b.seed).map((c) => c.id);
    expect(draw.reveal.map((r) => r.club)).not.toEqual(seedOrder);
    expect(draw.reveal.map((r) => r.club)).not.toEqual(record.clubDraws.map((d) => d.club));
  });

  it("plays the same order on every visit", () => {
    expect(toPublicDraw(record)).toEqual(draw);
  });
});

describe("clubGames", () => {
  it("gives every club three home and three away games, home first", () => {
    for (const c of draw.clubs) {
      const games = clubGames(draw, c.id);
      expect(games.map((g) => g.venue)).toEqual(["H", "H", "H", "A", "A", "A"]);
    }
  });
});

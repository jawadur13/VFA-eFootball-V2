import { describe, expect, it } from "vitest";
import { DRAWS, toPublicDraw } from "./record";
import { clubGames } from "./public";
import { buildTimeline, chipState, GAMES_PER_CLUB } from "./timeline";

const draw = toPublicDraw(DRAWS[0]);
const frames = buildTimeline(draw);

describe("buildTimeline", () => {
  it("has a frame for the start, every ball, every opponent drawn and the end", () => {
    // 1 intro + 11 balls + 33 × (drawing + pick) + 1 complete
    expect(frames).toHaveLength(1 + 11 + 33 * 2 + 1);
    expect(frames[0].kind).toBe("intro");
    expect(frames.at(-1)?.kind).toBe("complete");
  });

  it("starts with nothing known", () => {
    expect(frames[0].balls).toEqual([]);
    expect(frames[0].fixtures).toBe(0);
    expect(Object.values(frames[0].known).every((k) => k.length === 0)).toBe(true);
  });

  it("ends with every club's six games known, as the result says", () => {
    const last = frames.at(-1)!;
    expect(last.fixtures).toBe(33);
    expect(last.balls).toHaveLength(11);
    for (const c of draw.clubs) {
      const known = last.known[c.id].map((k) => `${k.venue}${k.opponent}`).sort();
      expect(known, c.name).toEqual(clubGames(draw, c.id).map((g) => `${g.venue}${g.opponent}`).sort());
    }
  });

  it("only ever adds what is known", () => {
    for (let i = 1; i < frames.length; i++) {
      expect(frames[i].fixtures).toBeGreaterThanOrEqual(frames[i - 1].fixtures);
      for (const c of draw.clubs) {
        expect(frames[i].known[c.id].slice(0, frames[i - 1].known[c.id].length)).toEqual(frames[i - 1].known[c.id]);
      }
    }
  });

  it("draws every opponent from clubs still in the draw", () => {
    frames.forEach((f, i) => {
      if (f.kind !== "pick") return;
      const before = frames[i - 1];
      expect(before.kind).toBe("drawing");
      expect(before.pool).toContain(f.picked);
      expect(before.pool).not.toContain(f.current);
      for (const id of before.pool) expect(before.known[id].length).toBeLessThan(GAMES_PER_CLUB);
    });
  });

  it("marks the start, every ball and the end", () => {
    const markers = frames.filter((f) => f.marker);
    expect(markers).toHaveLength(1 + 11 + 1);
    expect(markers.filter((f) => f.marker?.club).map((f) => f.marker?.club)).toEqual(draw.reveal.map((r) => r.club));
  });

  it("holds every frame but the last for a while", () => {
    frames.slice(0, -1).forEach((f) => expect(f.durationMs).toBeGreaterThan(0));
  });
});

describe("chipState", () => {
  it("lights the clubs still in the draw and dims the rest", () => {
    const f = frames.find((x) => x.kind === "drawing" && x.pool.length < 10)!;
    expect(chipState(f, f.pool[0])).toBe("pool");
    expect(chipState(f, f.current!)).toBe("current");
    const out = draw.clubs.find((c) => c.id !== f.current && !f.pool.includes(c.id))!;
    expect(chipState(f, out.id)).toBe("dim");
  });

  it("marks a club whose six are all known", () => {
    const last = frames.at(-1)!;
    expect(chipState(last, draw.clubs[0].id)).toBe("full");
  });
});

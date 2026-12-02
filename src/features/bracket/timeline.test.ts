import { describe, expect, it } from "vitest";
import { findBracket } from "./record";
import { BYES, TIES, type BracketRecord } from "./structure";
import { buildTimeline } from "./timeline";

const record = findBracket(9, "vfa-crown-cup") as BracketRecord;
const frames = buildTimeline(record);

describe("buildTimeline", () => {
  it("goes intro, seeding, byes, then each round, then the finished bracket", () => {
    // intro + seeding rule + 11 seeds + byes + 4 round rules + 10 ties + complete
    expect(frames).toHaveLength(29);
    expect(frames.flatMap((f) => (f.marker ? [f.marker.label] : []))).toEqual([
      "Start",
      "Step 1: the seeding",
      "Step 2: the byes",
      "Step 3: Round 1",
      "Step 4: the Quarter-finals",
      "Step 5: the Semi-finals",
      "Step 6: the Final",
      "Complete",
    ]);
  });

  it("starts empty and ends with every seed and every tie in place", () => {
    expect(frames[0]).toMatchObject({ kind: "intro", seeded: 0, byes: false, placed: [] });
    const end = frames[frames.length - 1];
    expect(end).toMatchObject({ kind: "complete", seeded: 11, byes: true, durationMs: 0, active: null, lit: [] });
    expect(end.placed).toEqual(TIES.map((t) => t.id));
  });

  it("never takes back a seed, a bye or a tie", () => {
    for (let i = 1; i < frames.length; i++) {
      const [a, b] = [frames[i - 1], frames[i]];
      expect(b.seeded).toBeGreaterThanOrEqual(a.seeded);
      expect(Number(b.byes)).toBeGreaterThanOrEqual(Number(a.byes));
      expect(b.placed.slice(0, a.placed.length)).toEqual(a.placed);
    }
  });

  it("lights a step's own clubs and tie, and nothing left over from the step before", () => {
    for (const f of frames) {
      if (f.kind === "seed") expect(f.lit).toEqual([f.seeded]);
      if (f.kind === "byes") expect(f.lit).toHaveLength(BYES);
      if (f.kind === "tie") expect(f.active).toBe(f.placed[f.placed.length - 1]);
      else expect(f.active).toBeNull();
      if (f.kind === "round" || f.kind === "intro") expect(f.lit).toEqual([]);
    }
  });

  it("shows a tie with its own round", () => {
    for (const f of frames.filter((x) => x.kind === "tie"))
      expect(TIES.find((t) => t.id === f.active)?.round).toBe(f.round);
  });

  it("says why a seed is not the club's place in the table", () => {
    const line = (seed: number) => frames.find((f) => f.kind === "seed" && f.seeded === seed)?.detail;
    expect(line(1)).toBe("1st in Season 08");
    expect(line(4)).toBe("5th in Season 08. The club in 4th is not in Season 09, so those below move up");
    expect(line(11)).toMatch(/was not in the Season 08 table/i);
  });

  it("names clubs where they are known and feeding ties where they are not", () => {
    const tie = (id: string) => frames.find((f) => f.active === id);
    expect(tie("R1-1")).toMatchObject({
      caption: "Mystic Spyder v RAVENIX",
      detail: "Round 1 · seed 6 v seed 11 · Mystic Spyder at home",
    });
    expect(tie("QF1")?.caption).toBe("Blaze Dominion FC v winner of 8 v 9");
    expect(tie("QF4")?.detail).toBe("Quarter-final 4 · seed 4 v seed 5 · Invincible Gunners at home");
    expect(tie("SF1")).toMatchObject({
      caption: "Winner of QF1 v winner of QF4",
      detail: "Semi-final 1 · the higher seed plays at home",
    });
    expect(tie("Final")?.detail).toBe("Final · the higher seed plays at home");
  });

  it("runs for about a minute and a half at most", () => {
    const total = frames.reduce((sum, f) => sum + f.durationMs, 0);
    expect(total).toBeGreaterThan(45_000);
    expect(total).toBeLessThan(100_000);
  });
});

import { describe, expect, it } from "vitest";
import { tenureRecord, type TenureSeason } from "@/lib/manager-tenure";

const season = (n: number, over: Partial<TenureSeason> = {}): TenureSeason => ({
  seasonNumber: n,
  competitionName: "VPL",
  honour: null,
  record: { played: 10, won: 5, drawn: 3, lost: 2, goalsFor: 15, goalsAgainst: 9 },
  ...over,
});

describe("tenureRecord", () => {
  it("sums only the seasons the manager held the club", () => {
    const out = tenureRecord(
      [{ teamId: "t1", name: "Alpha", seasons: [3, 4], current: false }],
      { t1: [season(2), season(3), season(4), season(5)] },
      null,
    );
    expect(out.record).toEqual({ played: 20, won: 10, drawn: 6, lost: 4, goalsFor: 30, goalsAgainst: 18 });
    expect(out.seasons).toBe(2);
  });

  it("adds the live season for the club they run now", () => {
    const out = tenureRecord(
      [{ teamId: "t1", name: "Alpha", seasons: [], current: true }],
      { t1: [season(8)] },
      8,
    );
    expect(out.record.played).toBe(10);
    expect(out.seasons).toBe(1);
  });

  it("does not count the live season twice or for a past club", () => {
    const out = tenureRecord(
      [
        { teamId: "t1", name: "Alpha", seasons: [8], current: true },
        { teamId: "t2", name: "Beta", seasons: [1], current: false },
      ],
      { t1: [season(8)], t2: [season(1), season(8)] },
      8,
    );
    expect(out.record.played).toBe(20);
    expect(out.seasons).toBe(2);
  });

  it("lists trophies and runners-up inside the tenure only", () => {
    const out = tenureRecord(
      [{ teamId: "t1", name: "Alpha", seasons: [3, 4], current: false }],
      {
        t1: [
          season(2, { honour: "champion" }),
          season(3, { honour: "champion", competitionName: "Premier League" }),
          season(4, { honour: "runner_up" }),
        ],
      },
      null,
    );
    expect(out.trophies).toEqual([{ seasonNumber: 3, competitionName: "Premier League", clubName: "Alpha" }]);
    expect(out.runnersUp).toBe(1);
  });

  it("counts only seasons that have history rows", () => {
    const out = tenureRecord(
      [{ teamId: "t1", name: "Alpha", seasons: [3, 4, 5], current: false }],
      { t1: [season(3)] },
      null,
    );
    expect(out.seasons).toBe(1);
  });

  it("is empty for a manager with no history", () => {
    const out = tenureRecord([], {}, 8);
    expect(out.record.played).toBe(0);
    expect(out.seasons).toBe(0);
    expect(out.trophies).toEqual([]);
  });

  it("tolerates a club with no history loaded", () => {
    const out = tenureRecord([{ teamId: "t1", name: "A", seasons: [1], current: false }], {}, null);
    expect(out.record.played).toBe(0);
  });
});

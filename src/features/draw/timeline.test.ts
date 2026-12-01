import { describe, expect, it } from "vitest";
import { DRAWS, clubFixtures } from "./model";
import { buildTimeline, chipState } from "./timeline";

const record = DRAWS[0];
const frames = buildTimeline(record);

describe("buildTimeline", () => {
  it("has a frame for the pots, both ticket draws, every ball, every pick and the end", () => {
    // 1 intro + 2 × (1 intro + 4 tickets) + 11 balls + 33 × (options + pick) + 1 complete
    expect(frames).toHaveLength(1 + 2 * 5 + 11 + 33 * 2 + 1);
    expect(frames[0].kind).toBe("intro");
    expect(frames.at(-1)?.kind).toBe("complete");
  });

  it("starts empty", () => {
    const first = frames[0];
    expect(first.drawn).toEqual([]);
    expect(first.fixtures).toBe(0);
    expect(Object.values(first.slots).flat().every((v) => v === null)).toBe(true);
  });

  it("ends with every slot filled as the fixtures say", () => {
    const last = frames.at(-1)!;
    expect(last.fixtures).toBe(33);
    expect(last.drawn).toHaveLength(11);
    for (const c of record.clubs) {
      const opponents = last.slots[c.id];
      expect(opponents.every((v) => v !== null), c.name).toBe(true);
      expect([...opponents].sort()).toEqual(clubFixtures(record, c.id).map((g) => g.opponent).sort());
      // Each slot holds an opponent from the pot and at the venue the slot names.
      record.slots[c.id].forEach((slot, k) => {
        const game = clubFixtures(record, c.id).find((g) => g.opponent === opponents[k]);
        expect(game?.pot, `${c.name} slot ${k}`).toBe(slot.pot);
        expect(game?.venue, `${c.name} slot ${k}`).toBe(slot.venue);
      });
    }
  });

  it("only ever adds: fixtures and slots never go backwards", () => {
    for (let i = 1; i < frames.length; i++) {
      expect(frames[i].fixtures).toBeGreaterThanOrEqual(frames[i - 1].fixtures);
      for (const c of record.clubs) {
        frames[i - 1].slots[c.id].forEach((v, k) => {
          if (v !== null) expect(frames[i].slots[c.id][k]).toBe(v);
        });
      }
    }
  });

  it("picks only from the bowl it shows", () => {
    frames.forEach((f, i) => {
      if (f.kind !== "pick") return;
      expect(frames[i - 1].kind).toBe("options");
      expect(frames[i - 1].options).toContain(f.picked);
    });
  });

  it("marks the pots, both ticket draws, every ball and the end", () => {
    const markers = frames.filter((f) => f.marker);
    expect(markers).toHaveLength(1 + 2 + 11 + 1);
    expect(markers.filter((f) => f.marker?.club).map((f) => f.marker?.club)).toEqual(
      record.clubDraws.map((d) => d.club),
    );
  });

  it("holds every frame but the last for a while", () => {
    frames.slice(0, -1).forEach((f) => expect(f.durationMs).toBeGreaterThan(0));
  });
});

describe("chipState", () => {
  it("lights the bowl and dims the rest while a slot is drawn", () => {
    const f = frames.find((x) => x.kind === "options" && x.options.length > 1)!;
    const optionId = f.options[0];
    const option = record.clubs.find((c) => c.id === optionId)!;
    expect(chipState(f, option.id, option.pot)).toBe("option");
    expect(chipState(f, f.current!, 1)).toBe("current");
    const outsider = record.clubs.find((c) => c.id !== f.current && !f.options.includes(c.id) && !f.ruledOut.includes(c.id))!;
    expect(chipState(f, outsider.id, outsider.pot)).toBe("dim");
  });

  it("dims the pots not drawing tickets", () => {
    const f = frames.find((x) => x.kind === "ticketsIntro" && x.ticketPot === 1)!;
    const p1 = record.clubs.find((c) => c.pot === 1)!;
    const p3 = record.clubs.find((c) => c.pot === 3)!;
    expect(chipState(f, p1.id, 1)).toBe("idle");
    expect(chipState(f, p3.id, 3)).toBe("dim");
  });
});

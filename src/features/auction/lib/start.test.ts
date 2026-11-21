import { describe, expect, it } from "vitest";
import { AUCTION_STARTS_AT } from "../promo";
import { hasStarted, startMs, startText, startsIn, youtubeId } from "./start";

describe("the auction start", () => {
  it("is 9 PM Bangladesh time on Sunday 22 November 2026 (15:00 UTC)", () => {
    expect(new Date(startMs()).toISOString()).toBe("2026-11-22T15:00:00.000Z");
    expect(AUCTION_STARTS_AT).toMatch(/\+06:00$/);
  });
  it("reads the same in words wherever the code runs", () => {
    expect(startText("en")).toBe("Sunday 22 November, 9:00 PM");
    expect(startText("en", { short: true })).toBe("Sun 22 Nov, 9 PM");
    expect(startText("bn")).toBe("রবিবার ২২ নভেম্বর, রাত ৯টা");
    expect(startText("en", { iso: "2026-12-01T10:30:00+06:00" })).toBe("Tuesday 1 December, 10:30 AM");
    expect(startText("bn", { iso: "2026-12-01T10:30:00+06:00" })).toBe("মঙ্গলবার ১ ডিসেম্বর, সকাল ১০:৩০");
  });
  it("counts down, then stops", () => {
    const s = startMs();
    const H = 3600000;
    expect(startsIn(s - (26 * H + 5 * 60000), "en")).toBe("in 1 day 2 h");
    expect(startsIn(s - 2 * 86400000, "en")).toBe("in 2 days");
    expect(startsIn(s - (3 * H + 20 * 60000), "en")).toBe("in 3 h 20 min");
    expect(startsIn(s - 12 * 60000, "en")).toBe("in 12 min");
    expect(startsIn(s - 20000, "en")).toBe("any minute now");
    expect(startsIn(s, "en")).toBeNull();
    expect(startsIn(s - (3 * H + 20 * 60000), "bn")).toBe("শুরু হতে ৩ ঘণ্টা ২০ মিনিট বাকি");
    expect(hasStarted(s - 1)).toBe(false);
    expect(hasStarted(s)).toBe(true);
  });
});

describe("youtubeId", () => {
  it("takes any YouTube link", () => {
    for (const url of [
      "https://www.youtube.com/watch?v=dQw4w9WgXcQ",
      "https://youtube.com/watch?feature=share&v=dQw4w9WgXcQ",
      "https://youtu.be/dQw4w9WgXcQ?si=abc",
      "https://www.youtube.com/shorts/dQw4w9WgXcQ",
      "https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ",
    ]) expect(youtubeId(url), url).toBe("dQw4w9WgXcQ");
    expect(youtubeId("https://example.com/video.mp4")).toBeNull();
  });
});

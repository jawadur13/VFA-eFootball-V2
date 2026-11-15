import { describe, expect, it } from "vitest";
import { PAIRS } from "./labels-i18n";
import {
  SPONSOR,
  SPONSOR_PLACEMENT_KEYS,
  SPONSOR_PLACEMENTS,
  SPONSOR_REL,
  SPONSOR_SEASON,
  STORE,
  STORE_PLACEMENT_KEYS,
  STORE_PLACEMENTS,
  STRIP_ROTATION_MS,
  offSeasonPartnerShown,
  seasonPartnerShown,
  sponsorShown,
  storeShown,
  stripPhaseAt,
  stripPhases,
  type SponsorPlacement,
} from "./sponsor";

const all = (value: boolean) =>
  Object.fromEntries(SPONSOR_PLACEMENT_KEYS.map((k) => [k, value])) as Record<SponsorPlacement, boolean>;

describe("SPONSOR", () => {
  it("links to Cashly with no tracking tags", () => {
    expect(SPONSOR.url).toBe("https://cashly.mvp.bd/");
    expect(SPONSOR.url).not.toMatch(/[?#]/);
    expect(SPONSOR.label).toBe("Official partner");
    expect(SPONSOR_REL).toBe("sponsored noopener");
  });
  it("has a switch for every placement", () => {
    expect(Object.keys(SPONSOR_PLACEMENTS).sort()).toEqual([...SPONSOR_PLACEMENT_KEYS].sort());
  });
});

describe("sponsorShown", () => {
  it("needs both the master switch and the placement switch", () => {
    expect(sponsorShown("footer", { on: true, placements: all(true) })).toBe(true);
    expect(sponsorShown("footer", { on: false, placements: all(true) })).toBe(false);
    expect(sponsorShown("footer", { on: true, placements: { ...all(true), footer: false } })).toBe(false);
    expect(sponsorShown("home", { on: true, placements: { ...all(true), footer: false } })).toBe(true);
  });
  it("is on everywhere as shipped", () => {
    for (const key of SPONSOR_PLACEMENT_KEYS) expect(sponsorShown(key), key).toBe(true);
  });
});

describe("season naming", () => {
  const on = { on: true, placements: all(true) };
  it("names the partner on the running or upcoming sponsored season", () => {
    expect(seasonPartnerShown({ status: "active", number: SPONSOR_SEASON }, on)).toBe(true);
    expect(seasonPartnerShown({ status: "upcoming", number: SPONSOR_SEASON }, on)).toBe(true);
  });
  it("never on an archived season, Season 01–08 included", () => {
    for (let n = 1; n <= 8; n++) {
      expect(seasonPartnerShown({ status: "completed", number: n }, on)).toBe(false);
      expect(seasonPartnerShown({ status: "active", number: n }, on)).toBe(false);
    }
    expect(seasonPartnerShown({ status: "completed", number: SPONSOR_SEASON }, on)).toBe(false);
    expect(seasonPartnerShown(null, on)).toBe(false);
  });
  it("respects the switch", () => {
    const off = { on: true, placements: { ...all(true), season: false } };
    expect(seasonPartnerShown({ status: "active", number: SPONSOR_SEASON }, off)).toBe(false);
    expect(offSeasonPartnerShown(SPONSOR_SEASON, off)).toBe(false);
  });
  it("off-season: only when the next season is the sponsored one", () => {
    expect(offSeasonPartnerShown(SPONSOR_SEASON, on)).toBe(true);
    expect(offSeasonPartnerShown(10, on)).toBe(false);
    expect(offSeasonPartnerShown(null, on)).toBe(false);
  });
});

describe("STORE (the second sponsor)", () => {
  it("links to the shop with no tracking tags, as the Official Store Partner", () => {
    expect(STORE.url).toBe("https://shop.jawadurrafid.com/");
    expect(STORE.url).not.toMatch(/[?#]/);
    expect(STORE.label).toBe("Official Store Partner");
    expect(STORE.markSrc.startsWith("/sponsors/")).toBe(true);
  });
  it("has a switch for every placement, and none on the auction screens", () => {
    expect(Object.keys(STORE_PLACEMENTS).sort()).toEqual([...STORE_PLACEMENT_KEYS].sort());
    for (const k of ["auctionBar", "projector", "clubTable", "soldStamp"]) {
      expect(STORE_PLACEMENT_KEYS as readonly string[]).not.toContain(k);
    }
  });
  it("needs both its master switch and the placement switch", () => {
    const every = Object.fromEntries(STORE_PLACEMENT_KEYS.map((k) => [k, true])) as typeof STORE_PLACEMENTS;
    expect(storeShown("footer", { on: true, placements: every })).toBe(true);
    expect(storeShown("footer", { on: false, placements: every })).toBe(false);
    expect(storeShown("footer", { on: true, placements: { ...every, footer: false } })).toBe(false);
    for (const k of STORE_PLACEMENT_KEYS) expect(storeShown(k)).toBe(true);
  });
  it("has every store string in the Bangla dictionary", () => {
    const keys = new Set<string>(PAIRS.map(([en]) => en));
    for (const en of [STORE.label, STORE.tagline, STORE.line, "Visit the shop", "Our partners"]) {
      expect(keys.has(en), en).toBe(true);
    }
  });
});

describe("live strip rotation", () => {
  it("alternates status and partner every 6 s", () => {
    expect(STRIP_ROTATION_MS).toBe(6000);
    const phases = stripPhases({ reduceMotion: false, partner: true });
    expect(phases).toEqual(["status", "partner"]);
    expect([0, 1, 2, 3].map((t) => stripPhaseAt(t, phases))).toEqual([
      "status",
      "partner",
      "status",
      "partner",
    ]);
  });
  it("never rotates under reduced motion or with the placement off", () => {
    expect(stripPhases({ reduceMotion: true, partner: true })).toEqual(["status"]);
    expect(stripPhases({ reduceMotion: false, partner: false })).toEqual(["status"]);
    expect(stripPhaseAt(7, ["status"])).toBe("status");
  });
  it("is safe with odd input", () => {
    expect(stripPhaseAt(-1, ["status", "partner"])).toBe("partner");
    expect(stripPhaseAt(2.7, ["status", "partner"])).toBe("status");
    expect(stripPhaseAt(3, [])).toBe("status");
  });
});

describe("partner copy", () => {
  it("every partner string the site shows has a Bangla pair", () => {
    const keys = new Set<string>(PAIRS.map(([en]) => en));
    for (const en of [
      "Official partner",
      "Official partner: {name}",
      "Our partner",
      "Official partner · Your money, beautifully clear",
      SPONSOR.tagline,
      SPONSOR.line,
      SPONSOR.pitch,
      "{name} is free, private and set up in under a minute.",
      "Try {name}",
      "Keep your own budget as sharp as your squad's.",
      "Try {name}, free.",
      "VFA is supported by {name} — personal finance, made calm.",
      "Visit {name} →",
      "(opens in a new tab)",
      "{season} · Official partner: {name}",
    ]) {
      expect(keys.has(en), en).toBe(true);
    }
  });
  it("keeps the brand name Latin in Bangla", () => {
    for (const [en, bn] of PAIRS) if (en.includes("{name}")) expect(bn).toContain("{name}");
  });
});

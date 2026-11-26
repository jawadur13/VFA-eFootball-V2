import { describe, expect, it } from "vitest";
import { offSeasonBody } from "./off-season";
import { bnDigits, offSeasonLine, PAIRS, seasonName, tr, trLabel } from "./labels-i18n";

const placeholders = (s: string) => [...s.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort();

describe("dictionary", () => {
  it("has no duplicate English key and no empty Bangla", () => {
    const keys = PAIRS.map(([en]) => en);
    expect(new Set(keys).size).toBe(keys.length);
    for (const [, bn] of PAIRS) expect(bn.trim().length).toBeGreaterThan(0);
  });
  it("keeps the same placeholders in both languages", () => {
    for (const [en, bn] of PAIRS) expect(placeholders(bn)).toEqual(placeholders(en));
  });
  it("every Bangla string actually contains Bangla, except the toggle back to English", () => {
    for (const [en, bn] of PAIRS) {
      if (en === "বাংলা") continue;
      expect(/[ঀ-৿]/.test(bn), en).toBe(true);
    }
  });
});

describe("tr", () => {
  it("returns English as written and Bangla from the dictionary", () => {
    expect(tr("Fixtures", "en")).toBe("Fixtures");
    expect(tr("Fixtures", "bn")).toBe("ফিকচার");
  });
  it("falls back to English for an unknown string", () => {
    expect(tr("Not in the dictionary", "bn")).toBe("Not in the dictionary");
  });
  it("fills placeholders in both languages", () => {
    expect(tr("{season} archive", "en", { season: "Season 08" })).toBe("Season 08 archive");
    expect(tr("{season} archive", "bn", { season: "সিজন ০৮" })).toBe("সিজন ০৮ আর্কাইভ");
  });
});

describe("trLabel (what <Tr> renders)", () => {
  it("marks Bangla only when the Bangla text differs from the English", () => {
    expect(trLabel("Fixtures", "bn")).toEqual({ text: "ফিকচার", bn: true });
    expect(trLabel("Fixtures", "en")).toEqual({ text: "Fixtures", bn: false });
  });
  it("a data string with no Bangla entry (a club name, an article title) stays plain", () => {
    expect(trLabel("Dhaka Dynamos FC", "bn")).toEqual({ text: "Dhaka Dynamos FC", bn: false });
    expect(trLabel("Transfer window opens on Friday", "bn")).toEqual({
      text: "Transfer window opens on Friday",
      bn: false,
    });
  });
  it("fills placeholders before comparing", () => {
    expect(trLabel("{season} archive", "bn", { season: "সিজন ০৮" })).toEqual({
      text: "সিজন ০৮ আর্কাইভ",
      bn: true,
    });
  });
});

describe("season names and the off-season line", () => {
  it("names a season in Bangla digits", () => {
    expect(bnDigits("09")).toBe("০৯");
    expect(seasonName(9, "bn")).toBe("সিজন ০৯");
    expect(seasonName(9, "en")).toBe("Season 09");
  });
  it("English matches the server helper exactly", () => {
    expect(offSeasonLine(8, 9, "en")).toBe(offSeasonBody(8, 9));
    expect(offSeasonLine(null, 9, "en")).toBe(offSeasonBody(null, 9));
    expect(offSeasonLine(8, null, "en")).toBe(offSeasonBody(8, null));
    expect(offSeasonLine(null, null, "en")).toBe(offSeasonBody(null, null));
  });
  it("Bangla line", () => {
    expect(offSeasonLine(8, 9, "bn")).toBe("সিজন ০৮ শেষ হয়েছে · সিজন ০৯ শুরু হবে ট্রান্সফার উইন্ডোর পর");
  });
});

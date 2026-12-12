import { describe, expect, it } from "vitest";
import { allPhotoCredits, creditFor, creditsInUse, needsCredit } from "./photo-credits";

const base = "https://x.supabase.co/storage/v1/object/public/media/players/abc/";

describe("creditFor", () => {
  const [known] = allPhotoCredits();

  it("finds the credit by the photo's own file name", () => {
    expect(creditFor(base + known.file)).toEqual(known);
    expect(creditFor(`${base}${known.file}?v=1`)).toEqual(known);
  });

  it("has nothing to say about a photo it does not know, so a replaced photo drops the old name", () => {
    expect(creditFor(`${base}mxk12jr4.webp`)).toBeNull();
    expect(creditFor(null)).toBeNull();
    expect(creditFor("")).toBeNull();
  });
});

describe("creditsInUse", () => {
  const [first, second] = allPhotoCredits();

  it("lists the photos on show, by player, and leaves out the rest", () => {
    const shown = creditsInUse([base + second.file, null, `${base}admin-upload.webp`, base + first.file]);
    expect(shown).toEqual([first, second]);
  });

  it("drops a photo's credit once another photo has taken its place", () => {
    expect(creditsInUse([base + first.file])).not.toContainEqual(second);
  });
});

describe("the credits on record", () => {
  const credits = allPhotoCredits();

  it("are listed by player", () => {
    const names = credits.map((c) => c.player);
    expect(names).toEqual([...names].sort((a, b) => a.localeCompare(b)));
  });

  it.each(credits.map((c) => [c.player, c] as const))("%s is complete", (_, credit) => {
    expect(credit.file).toMatch(/^photo-[0-9a-f]{12}\.webp$/);
    expect(credit.licence).toMatch(/^(Public domain|CC0|CC BY(-SA)? [1-4]\.[05]( [A-Z]{2})?)$/);
    expect(credit.source).toMatch(/^https:\/\/commons\.wikimedia\.org\/wiki\/File:/);
    if (needsCredit(credit.licence)) {
      expect(credit.author.length).toBeGreaterThan(1);
      expect(credit.licenceUrl).toMatch(/^https:\/\/creativecommons\.org\/licenses\//);
    }
  });
});

it("knows which licences ask for the author's name", () => {
  expect(needsCredit("CC BY-SA 4.0")).toBe(true);
  expect(needsCredit("CC BY 2.0")).toBe(true);
  expect(needsCredit("CC0")).toBe(false);
  expect(needsCredit("Public domain")).toBe(false);
});

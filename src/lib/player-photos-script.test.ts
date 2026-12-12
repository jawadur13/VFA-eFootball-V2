import { describe, expect, it } from "vitest";
import {
  PHOTO_SIZE as SCRIPT_SIZE,
  creditProblem,
  matchPhotos,
  playerKey,
} from "../../scripts/lib/player-photos.mjs";
import { PHOTO_SIZE } from "./photo-resize";

const player = (name: string, photo_url: string | null = null) => ({
  id: name,
  name,
  search_key: playerKey(name),
  photo_url,
});

describe("playerKey", () => {
  it.each([
    // What players.search_key holds for these names (migration 0018).
    ["Uli Hoeneß", "ulihoeness"],
    ["Ferdi Kadıoğlu", "ferdikadioglu"],
    ["Kenan Yıldız", "kenanyildiz"],
    ["Rasmus Højlund", "rasmushojlund"],
    ["Martin Ødegaard", "martinodegaard"],
    ["Samuel Eto'o", "samueletoo"],
    ["Myles Lewis-Skelly", "myleslewisskelly"],
    ["Tomáš Rosický", "tomasrosicky"],
  ])("folds %s as the database does", (name, key) => {
    expect(playerKey(name)).toBe(key);
  });
});

describe("matchPhotos", () => {
  it("matches a file to a player however the name is typed", () => {
    const players = [player("Ousmane Dembélé"), player("Martin Ødegaard")];
    const out = matchPhotos(["ousmane_dembele.JPG", "Martin Ødegaard.png"], players);
    expect(out.matched.map((m) => [m.file, m.player.name])).toEqual([
      ["ousmane_dembele.JPG", "Ousmane Dembélé"],
      ["Martin Ødegaard.png", "Martin Ødegaard"],
    ]);
  });

  it("never guesses: a near miss is reported with suggestions", () => {
    const players = [player("Lionel Messi"), player("Kylian Mbappé")];
    const out = matchPhotos(["messi.jpg", "Kylian Mbape.jpg", "holiday.png"], players);
    expect(out.matched).toEqual([]);
    expect(out.unknown).toEqual([
      { file: "messi.jpg", suggestions: ["Lionel Messi"] },
      { file: "Kylian Mbape.jpg", suggestions: ["Kylian Mbappé"] },
      { file: "holiday.png", suggestions: [] },
    ]);
  });

  it("leaves a player who already has a photo alone", () => {
    const out = matchPhotos(["Adriano.jpg"], [player("Adriano", "https://x/a.webp")]);
    expect(out.matched).toEqual([]);
    expect(out.hasPhoto).toEqual([{ file: "Adriano.jpg", name: "Adriano" }]);
  });

  it("replaces a photo only where it is told it may", () => {
    const ours = player("Adriano", "https://x/photo-1.webp");
    const theirs = player("Pedri", "https://x/hand-picked.jpg");
    const out = matchPhotos(["Adriano.jpg", "Pedri.jpg"], [ours, theirs], (p) => p === ours);
    expect(out.matched).toEqual([{ file: "Adriano.jpg", player: ours }]);
    expect(out.hasPhoto).toEqual([{ file: "Pedri.jpg", name: "Pedri" }]);
  });

  it("uses neither of two files for the same player", () => {
    const out = matchPhotos(["Adriano.jpg", "adriano.png"], [player("Adriano")]);
    expect(out.matched).toEqual([]);
    expect(out.twice).toEqual([{ name: "Adriano", files: ["Adriano.jpg", "adriano.png"] }]);
  });

  it("ignores files that are not pictures", () => {
    const out = matchPhotos(["Thumbs.db", "notes.txt", "Adriano.webp"], [player("Adriano")]);
    expect(out.ignored).toEqual(["Thumbs.db", "notes.txt"]);
    expect(out.matched).toHaveLength(1);
  });
});

describe("creditProblem", () => {
  it("holds back a picture whose licence asks for a credit that is not on record", () => {
    expect(creditProblem({ licence: "CC BY-SA 4.0" }, undefined)).toMatch(/needs a credit/);
    expect(creditProblem({ licence: "CC BY-SA 4.0" }, { author: "A" })).toBeNull();
  });

  it("lets through public domain, CC0 and the owner's own pictures", () => {
    expect(creditProblem({ licence: "Public domain" }, undefined)).toBeNull();
    expect(creditProblem({ licence: "CC0" }, undefined)).toBeNull();
    expect(creditProblem(undefined, undefined)).toBeNull();
  });
});

it("the script and the admin upload save the same size", () => {
  expect(SCRIPT_SIZE).toBe(PHOTO_SIZE);
});

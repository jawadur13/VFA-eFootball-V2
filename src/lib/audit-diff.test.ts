import { describe, expect, it } from "vitest";
import { diffFields } from "./audit-diff";

/**
 * The diff is what makes an entry readable: `before` and `after` are whole
 * rows, and almost every field in them is unchanged.
 */
describe("diffFields", () => {
  it("keeps only the fields that differ", () => {
    const changes = diffFields(
      { home_score: 1, away_score: 0, status: "played" },
      { home_score: 2, away_score: 0, status: "played" },
    );
    expect(changes).toEqual([{ field: "home_score", before: 1, after: 2 }]);
  });

  it("reports a field that appeared", () => {
    expect(diffFields({ name: "A" }, { name: "A", nickname: "Ace" })).toEqual([
      { field: "nickname", before: undefined, after: "Ace" },
    ]);
  });

  it("reports a field that went away", () => {
    expect(diffFields({ name: "A", nickname: "Ace" }, { name: "A" })).toEqual([
      { field: "nickname", before: "Ace", after: undefined },
    ]);
  });

  it("treats a create as every field arriving", () => {
    // `before` is null on an insert, and the entry should still say what was
    // written rather than showing nothing.
    const changes = diffFields(null, { name: "New club", short_name: "NEW" });
    expect(changes.map((change) => change.field)).toEqual(["name", "short_name"]);
  });

  it("treats a delete as every field leaving", () => {
    const changes = diffFields({ name: "Old club" }, null);
    expect(changes).toEqual([{ field: "name", before: "Old club", after: undefined }]);
  });

  it("compares nested values by content, not by reference", () => {
    // Two equal objects are not `===`, so a naive compare would report every
    // jsonb column as changed on every edit.
    expect(diffFields({ socials: { x: "a" } }, { socials: { x: "a" } })).toEqual([]);
    expect(diffFields({ socials: { x: "a" } }, { socials: { x: "b" } })).toHaveLength(1);
  });

  it("sorts the fields, so the same edit reads the same way twice", () => {
    const changes = diffFields({ b: 1, a: 1 }, { b: 2, a: 2 });
    expect(changes.map((change) => change.field)).toEqual(["a", "b"]);
  });

  it("says nothing when there is nothing to compare", () => {
    expect(diffFields(null, null)).toEqual([]);
    expect(diffFields("a string", 42)).toEqual([]);
  });

  it("distinguishes a null value from an absent one", () => {
    // "cleared the bio" and "never had a bio" are different events.
    expect(diffFields({ bio: "hello" }, { bio: null })).toEqual([
      { field: "bio", before: "hello", after: null },
    ]);
  });
});

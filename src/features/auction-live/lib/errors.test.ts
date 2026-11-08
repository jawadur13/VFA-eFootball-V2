import { describe, expect, it } from "vitest";
import { friendlyBidError } from "./errors";
import { L } from "./i18n";

describe("friendlyBidError", () => {
  it("falls back to a friendly line for anything unknown", () =>
    expect(friendlyBidError("duplicate key value violates unique constraint", "bn")).toBe(L.bn.bidFailed));
  it("maps time up", () => expect(friendlyBidError("Time is up for this player.", "bn")).toBe(L.bn.timeUp));
  it("maps paused", () => expect(friendlyBidError("The auction is paused.", "en")).toBe(L.en.paused));
  it("maps the minimum with its amount", () =>
    expect(friendlyBidError("Bid at least 12.4 CR.", "en")).toBe("Next valid bid is 12.4 CR"));
  it("maps above max with its amount", () =>
    expect(friendlyBidError("Above your max bid (61.0 CR).", "en")).toBe("Above your max (61.0 CR)"));
  it("maps goalkeeper slots", () =>
    expect(friendlyBidError("Your last slots are for goalkeepers.", "en")).toBe(L.en.gkOnlySlots));
  it("maps already-leading to a whole sentence", () => {
    expect(friendlyBidError("You are already the highest bidder.", "en")).toBe("You are already the highest bidder.");
    expect(friendlyBidError("You are already the highest bidder.", "bn")).toBe(L.bn.alreadyLeading);
  });
});

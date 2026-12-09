import { describe, expect, it } from "vitest";
import { followsLive } from "./open-auction-status";

describe("followsLive", () => {
  it("leaves the browser alone when the server says there is no auction, or it is finished", () => {
    expect(followsLive(null)).toBe(false);
    expect(followsLive("finished")).toBe(false);
  });

  it("follows an auction that can change without a rebuild", () => {
    expect(followsLive("setup")).toBe(true);
    expect(followsLive("live")).toBe(true);
    expect(followsLive("paused")).toBe(true);
  });

  it("reads it in the browser where the server gave no answer (the dashboard)", () => {
    expect(followsLive(undefined)).toBe(true);
  });
});

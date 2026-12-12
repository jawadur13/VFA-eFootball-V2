import { describe, expect, it } from "vitest";
import { PHOTO_SIZE, photoCrop } from "./photo-resize";

describe("photoCrop", () => {
  it("keeps the top of a portrait, where the face is", () => {
    expect(photoCrop(1000, 1500)).toEqual({ left: 0, top: 0, side: 1000, size: PHOTO_SIZE });
  });

  it("keeps the middle of a landscape picture", () => {
    expect(photoCrop(1600, 900)).toEqual({ left: 350, top: 0, side: 900, size: PHOTO_SIZE });
  });

  it("never enlarges a small picture", () => {
    expect(photoCrop(120, 160)).toEqual({ left: 0, top: 0, side: 120, size: 120 });
  });

  it("starts on a whole pixel", () => {
    expect(photoCrop(801, 600).left).toBe(100);
  });
});

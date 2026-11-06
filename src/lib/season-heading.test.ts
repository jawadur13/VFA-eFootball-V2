import { describe, expect, it } from "vitest";
import { seasonHeadingTag } from "./season-heading";

describe("seasonHeadingTag", () => {
  it("is the h1 on the season overview and its section pages", () => {
    for (const segments of [[], ["competitions"], ["standings"], ["results"], ["stats"]]) {
      expect(seasonHeadingTag(segments)).toBe("h1");
    }
  });
  it("steps down on a competition page, which has its own h1", () => {
    expect(seasonHeadingTag(["competitions", "premier"])).toBe("p");
  });
});

import { describe, expect, it } from "vitest";
import { screenMotion } from "./screen-motion";

describe("screenMotion", () => {
  it.each([
    ["/teams", "/teams/blaze-fc"],
    ["/results", "/matches/abc"],
    ["/teams/blaze-fc", "/players/12"],
    ["/standings", "/teams/blaze-fc"],
    ["/more", "/news"],
    ["/news", "/news/a-story"],
    ["/seasons/s08", "/seasons/s08/standings"],
    ["/", "/matches/abc"],
  ])("%s → %s slides in (push)", (from, to) => {
    expect(screenMotion(from, to)).toBe("push");
  });

  it.each([
    ["/teams/blaze-fc", "/teams"],
    ["/matches/abc", "/results"],
    ["/news/a-story", "/news"],
    ["/news/a-story", "/more"],
    ["/seasons/s08/standings", "/seasons/s08"],
  ])("%s → %s slides back (pop)", (from, to) => {
    expect(screenMotion(from, to)).toBe("pop");
  });

  it.each([
    ["/", "/results"],
    ["/results", "/standings"],
    ["/standings", "/teams"],
    ["/teams", "/more"],
    ["/more", "/"],
    ["/teams/blaze-fc", "/standings"],
    ["/players/12", "/"],
    ["/teams", "/auction"],
  ])("%s → %s fades (tab)", (from, to) => {
    expect(screenMotion(from, to)).toBe("tab");
  });

  it("doesn't move on the first screen or the same screen", () => {
    expect(screenMotion(null, "/teams")).toBe("none");
    expect(screenMotion("/teams", "/teams")).toBe("none");
    expect(screenMotion("/teams/", "/teams")).toBe("none");
  });
});

import { describe, expect, it } from "vitest";
import { startsNavigation, type ClickInfo } from "./link-click";

const base: ClickInfo = {
  button: 0,
  metaKey: false,
  ctrlKey: false,
  shiftKey: false,
  altKey: false,
  href: "https://vfa.test/results",
  target: null,
  download: false,
  current: "https://vfa.test/standings",
};

describe("startsNavigation", () => {
  it("follows a plain same-origin link click", () => {
    expect(startsNavigation(base)).toBe(true);
  });
  it("ignores modified and non-primary clicks", () => {
    expect(startsNavigation({ ...base, ctrlKey: true })).toBe(false);
    expect(startsNavigation({ ...base, metaKey: true })).toBe(false);
    expect(startsNavigation({ ...base, shiftKey: true })).toBe(false);
    expect(startsNavigation({ ...base, button: 1 })).toBe(false);
  });
  it("ignores new tabs, downloads and non-links", () => {
    expect(startsNavigation({ ...base, target: "_blank" })).toBe(false);
    expect(startsNavigation({ ...base, download: true })).toBe(false);
    expect(startsNavigation({ ...base, href: null })).toBe(false);
  });
  it("ignores other origins and non-http schemes", () => {
    expect(startsNavigation({ ...base, href: "https://example.com/x" })).toBe(false);
    expect(startsNavigation({ ...base, href: "mailto:a@b.c" })).toBe(false);
  });
  it("ignores the same page and hash-only moves, but not a new query", () => {
    expect(startsNavigation({ ...base, href: base.current })).toBe(false);
    expect(startsNavigation({ ...base, href: `${base.current}#top` })).toBe(false);
    expect(startsNavigation({ ...base, href: `${base.current}?a=1` })).toBe(true);
  });
});

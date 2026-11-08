import { describe, expect, it } from "vitest";
import { canGoBack, nextStack } from "./history-stack";

describe("nextStack", () => {
  it("starts with the first page", () => {
    expect(nextStack([], "/teams/x", false)).toEqual(["/teams/x"]);
  });

  it("pushes a new page", () => {
    expect(nextStack(["/"], "/teams", false)).toEqual(["/", "/teams"]);
  });

  it("ignores the same page again (a reload or a query change)", () => {
    expect(nextStack(["/", "/teams"], "/teams", false)).toEqual(["/", "/teams"]);
  });

  it("pops on a back traversal to the previous page", () => {
    expect(nextStack(["/", "/teams", "/teams/x"], "/teams", true)).toEqual(["/", "/teams"]);
  });

  it("pushes on a forward traversal", () => {
    expect(nextStack(["/", "/teams"], "/teams/x", true)).toEqual(["/", "/teams", "/teams/x"]);
  });

  it("is capped", () => {
    const long = Array.from({ length: 60 }, (_, i) => `/p${i}`);
    const next = nextStack(long, "/end", false);
    expect(next.length).toBe(50);
    expect(next.at(-1)).toBe("/end");
  });
});

describe("canGoBack", () => {
  it("needs an in-app page before this one and browser history", () => {
    expect(canGoBack(["/", "/teams"], 3)).toBe(true);
    expect(canGoBack(["/teams"], 3)).toBe(false); // arrived from another site
    expect(canGoBack(["/", "/teams"], 1)).toBe(false);
  });
});

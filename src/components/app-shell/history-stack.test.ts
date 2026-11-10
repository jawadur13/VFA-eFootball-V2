import { describe, expect, it } from "vitest";
import { backStep, canGoBack, initialStack, nextStack, replaceTop } from "./history-stack";
import { parentPath } from "./titles";

describe("replaceTop", () => {
  it("swaps the top entry", () => {
    expect(replaceTop(["/", "/players/1"], "/players")).toEqual(["/", "/players"]);
  });
});

describe("initialStack", () => {
  const stored = ["/", "/teams"];
  it("starts over on a fresh visit from another site or from nowhere", () => {
    expect(initialStack(stored, { navigationType: "navigate", referrerSameOrigin: false })).toEqual([]);
  });
  it("keeps the stack on a same-origin full load, a reload or back/forward", () => {
    expect(initialStack(stored, { navigationType: "navigate", referrerSameOrigin: true })).toEqual(stored);
    expect(initialStack(stored, { navigationType: "reload", referrerSameOrigin: false })).toEqual(stored);
    expect(initialStack(stored, { navigationType: "back_forward", referrerSameOrigin: false })).toEqual(stored);
  });
});

/** Presses Back until there is nothing left to do, the way the app bar would. */
function pressBackRepeatedly(start: string, startStack: string[], historyLength: number) {
  let path = start;
  let stack = nextStack(startStack, start, false);
  const visited: string[] = [];
  for (let i = 0; i < 10; i++) {
    const step = backStep(stack, path, historyLength, parentPath(path));
    if (step === null) break;
    if (step.type === "back") {
      const previous = stack.at(-2)!;
      stack = nextStack(stack, previous, true);
      path = previous;
    } else {
      stack = step.stack;
      path = step.href;
      // The pathname effect then sees the replaced page: no new entry.
      stack = nextStack(stack, path, false);
    }
    visited.push(path);
  }
  return { visited, stack };
}

describe("backStep", () => {
  it("deep link: climbs to the tab root without bouncing back", () => {
    const { visited, stack } = pressBackRepeatedly("/players/1", [], 2);
    expect(visited).toEqual(["/players", "/teams"]);
    expect(stack).toEqual(["/teams"]);
  });

  it("deep link into an archived season climbs one level at a time", () => {
    const { visited } = pressBackRepeatedly("/seasons/season-08/standings", [], 1);
    expect(visited).toEqual(["/seasons/season-08", "/seasons", "/more"]);
  });

  it("in-app history goes back through it", () => {
    const { visited } = pressBackRepeatedly("/teams/x", ["/", "/teams"], 5);
    expect(visited).toEqual(["/teams", "/"]);
  });

  it("does nothing on a tab root", () => {
    expect(backStep(["/teams"], "/teams", 3, parentPath("/teams"))).toBeNull();
  });
});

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

import { describe, expect, it } from "vitest";
import {
  PULL_MAX,
  PULL_THRESHOLD,
  canStartPull,
  decideAxis,
  hasPullToRefresh,
  pullDistance,
  pullProgress,
  releaseAction,
  releaseRefreshes,
} from "./pull-gesture";

describe("hasPullToRefresh", () => {
  it.each(["/matchday", "/standings", "/standings/", "/auction", "/dashboard/auction", "/matches/abc-123"])(
    "%s has it",
    (p) => expect(hasPullToRefresh(p)).toBe(true),
  );
  it.each(["/", "/results", "/teams", "/teams/x", "/matches", "/matches/a/b", "/auction-rule", "/dashboard", "/news/x"])(
    "%s doesn't",
    (p) => expect(hasPullToRefresh(p)).toBe(false),
  );
});

describe("pullDistance", () => {
  it("is zero for no pull or an upward one", () => {
    expect(pullDistance(0)).toBe(0);
    expect(pullDistance(-40)).toBe(0);
  });

  it("follows the finger closely at first", () => {
    expect(pullDistance(10)).toBeGreaterThan(9.5);
    expect(pullDistance(10)).toBeLessThanOrEqual(10);
  });

  it("gets heavier and never passes the cap", () => {
    let last = 0;
    for (let dy = 10; dy <= 2000; dy += 10) {
      const d = pullDistance(dy);
      expect(d).toBeGreaterThan(last);
      expect(d).toBeLessThan(PULL_MAX);
      expect(d).toBeLessThanOrEqual(dy);
      last = d;
    }
  });

  it("reaches the threshold with a deliberate pull, not a nudge", () => {
    expect(releaseRefreshes(pullDistance(80))).toBe(false);
    expect(releaseRefreshes(pullDistance(140))).toBe(true);
  });
});

describe("pullProgress / releaseRefreshes", () => {
  it("fills to 1 at the threshold and stays there", () => {
    expect(pullProgress(0)).toBe(0);
    expect(pullProgress(PULL_THRESHOLD / 2)).toBeCloseTo(0.5);
    expect(pullProgress(PULL_THRESHOLD)).toBe(1);
    expect(pullProgress(PULL_MAX)).toBe(1);
  });
  it("refreshes from the threshold on", () => {
    expect(releaseRefreshes(PULL_THRESHOLD - 0.1)).toBe(false);
    expect(releaseRefreshes(PULL_THRESHOLD)).toBe(true);
  });
});

describe("releaseAction", () => {
  it("does nothing short of the threshold, online or not", () => {
    expect(releaseAction(PULL_THRESHOLD - 1, true)).toBe("none");
    expect(releaseAction(PULL_THRESHOLD - 1, false)).toBe("none");
  });
  it("refreshes past the threshold when online", () => {
    expect(releaseAction(PULL_THRESHOLD, true)).toBe("refresh");
  });
  it("never refreshes offline: it says so instead", () => {
    expect(releaseAction(PULL_THRESHOLD, false)).toBe("still-offline");
    expect(releaseAction(PULL_MAX, false)).toBe("still-offline");
  });
});

describe("canStartPull", () => {
  const ok = { scrollY: 0, excluded: false, overlayOpen: false, multiTouch: false };
  it("starts at the top of the page", () => expect(canStartPull(ok)).toBe(true));
  it("not once the page has scrolled", () => expect(canStartPull({ ...ok, scrollY: 1 })).toBe(false));
  it("not inside an excluded element", () => expect(canStartPull({ ...ok, excluded: true })).toBe(false));
  it("not under an open sheet", () => expect(canStartPull({ ...ok, overlayOpen: true })).toBe(false));
  it("not with two fingers", () => expect(canStartPull({ ...ok, multiTouch: true })).toBe(false));
});

describe("decideAxis", () => {
  it("waits until the finger has moved", () => expect(decideAxis(2, 3)).toBe("pending"));
  it("is a pull when mostly downward", () => expect(decideAxis(4, 20)).toBe("pull"));
  it("ignores upward and sideways moves", () => {
    expect(decideAxis(0, -20)).toBe("ignore");
    expect(decideAxis(20, 10)).toBe("ignore");
    expect(decideAxis(-15, 15)).toBe("ignore");
  });
});

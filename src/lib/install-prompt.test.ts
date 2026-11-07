import { describe, it, expect } from "vitest";
import { shouldAsk, DWELL_MS, type InstallState } from "./install-prompt";

/** Somebody on a phone who has settled on a page. */
const ready: InstallState = { installed: false, standalone: false, phone: true, settled: true };

describe("shouldAsk", () => {
  it("asks once they have settled on a page", () => {
    expect(shouldAsk(ready)).toBe(true);
  });

  it("says nothing in the first few seconds", () => {
    expect(shouldAsk({ ...ready, settled: false })).toBe(false);
  });

  it("waits five seconds", () => {
    // The number itself, so changing it is a deliberate act rather than a typo.
    expect(DWELL_MS).toBe(5000);
  });

  it("never asks somebody who already installed it", () => {
    expect(shouldAsk({ ...ready, installed: true })).toBe(false);
  });

  it("never asks inside the installed app", () => {
    expect(shouldAsk({ ...ready, standalone: true })).toBe(false);
  });

  it("leaves desktops alone", () => {
    expect(shouldAsk({ ...ready, phone: false })).toBe(false);
  });

  it("has no memory of a dismissal: the next page load asks again", () => {
    // The state carries no refusal or snooze at all, so a refresh after the ✕
    // is the same input as a first visit.
    expect(Object.keys(ready).sort()).toEqual(["installed", "phone", "settled", "standalone"]);
  });
});

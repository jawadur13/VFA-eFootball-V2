import { describe, expect, it } from "vitest";
import { successText } from "./success-text";

describe("successText", () => {
  it("passes a string through", () => {
    expect(successText("Saved.", new FormData())).toBe("Saved.");
  });
  it("calls a function with the submitted form", () => {
    const fd = new FormData();
    fd.set("label", "Final");
    expect(successText((f) => `Round ${f.get("label")} saved.`, fd)).toBe("Round Final saved.");
  });
  it("is null when there is no message", () => {
    expect(successText(undefined, new FormData())).toBeNull();
  });
});

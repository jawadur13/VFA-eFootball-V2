import { describe, expect, it } from "vitest";
import { formLabel } from "./form-guide.logic";

describe("formLabel", () => {
  it("spells results out, oldest first, and marks the latest", () => {
    expect(formLabel(["W", "D", "L"])).toBe("Form, oldest to latest: won, drew, lost (latest)");
  });
  it("handles a single result", () => {
    expect(formLabel(["W"])).toBe("Form, oldest to latest: won (latest)");
  });
  it("handles no results", () => {
    expect(formLabel([])).toBe("No form yet");
  });
});

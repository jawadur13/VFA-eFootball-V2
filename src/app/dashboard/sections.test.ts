import { describe, expect, it } from "vitest";
import { dashboardSection, dashboardTitle } from "./sections";

describe("dashboardTitle", () => {
  it.each([
    ["/dashboard", "Overview"],
    ["/dashboard/", "Overview"],
    ["/dashboard/squad", "Squad"],
    ["/dashboard/team", "Branding"],
    ["/dashboard/profile", "Profile"],
    ["/dashboard/auction", "Auction"],
    ["/dashboard/auction/anything", "Auction"],
    ["/dashboard/unknown", "My club"],
  ])("%s → %s", (path, title) => {
    expect(dashboardTitle(path)).toBe(title);
  });
});

describe("dashboardSection", () => {
  it("does not let /dashboard swallow its children", () => {
    expect(dashboardSection("/dashboard/unknown")).toBeNull();
  });
  it("ignores look-alike prefixes", () => {
    expect(dashboardSection("/dashboard/squadron")).toBeNull();
  });
});

import { describe, expect, it } from "vitest";
import { adminSection, adminSectionTitle, isSectionActive } from "./admin-section";

const GROUPS = [
  {
    title: "Match day",
    items: [
      { href: "/admin", label: "Overview" },
      { href: "/admin/matches", label: "Matches" },
      { href: "/admin/stats", label: "Leaderboards" },
    ],
  },
  {
    title: "Setup",
    items: [
      { href: "/admin/seasons", label: "Seasons" },
      { href: "/admin/auction", label: "Auction" },
    ],
  },
];

describe("adminSectionTitle", () => {
  it.each([
    ["/admin", "Overview"],
    ["/admin/", "Overview"],
    ["/admin/matches", "Matches"],
    ["/admin/matches/abc-123", "Matches"],
    ["/admin/matches/abc-123/edit", "Matches"],
    ["/admin/stats", "Leaderboards"],
    ["/admin/auction", "Auction"],
    ["/admin/seasons/new", "Seasons"],
  ])("%s → %s", (path, title) => {
    expect(adminSectionTitle(path, GROUPS)).toBe(title);
  });

  it("falls back to Admin for a page the nav does not list", () => {
    expect(adminSectionTitle("/admin/admins", GROUPS)).toBe("Admin");
  });

  it("falls back to Admin when the admin may open nothing", () => {
    expect(adminSectionTitle("/admin", [])).toBe("Admin");
  });

  it("does not match a look-alike prefix", () => {
    expect(adminSectionTitle("/admin/matchesx", GROUPS)).toBe("Admin");
  });
});

describe("adminSection", () => {
  it("prefers the longest href", () => {
    const nested = [
      { items: [{ href: "/admin/matches", label: "Matches" }, { href: "/admin/matches/live", label: "Live" }] },
    ];
    expect(adminSection("/admin/matches/live/1", nested)?.label).toBe("Live");
  });
});

describe("isSectionActive", () => {
  it("keeps Overview to /admin itself", () => {
    expect(isSectionActive("/admin/matches", "/admin")).toBe(false);
    expect(isSectionActive("/admin", "/admin")).toBe(true);
  });
});

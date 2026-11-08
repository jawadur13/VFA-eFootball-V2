import { describe, expect, it } from "vitest";
import { adminSectionTitle } from "@/components/admin-section";
import { NAV } from "./nav";

const ITEMS = NAV.flatMap((group) => group.items);

describe("admin NAV", () => {
  it.each(ITEMS.map((item) => [item.href, item.label]))(
    "%s is titled %s (no other entry claims it)",
    (href, label) => {
      expect(adminSectionTitle(href, NAV)).toBe(label);
    },
  );

  it.each(ITEMS.filter((item) => item.href !== "/admin").map((item) => [item.href, item.label]))(
    "a page under %s is still %s",
    (href, label) => {
      expect(adminSectionTitle(`${href}/some-id`, NAV)).toBe(label);
    },
  );

  it("has no duplicate hrefs", () => {
    const hrefs = ITEMS.map((item) => item.href);
    expect(new Set(hrefs).size).toBe(hrefs.length);
  });
});

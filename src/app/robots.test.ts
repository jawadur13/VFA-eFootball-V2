import { describe, expect, it } from "vitest";
import robots from "./robots";
import { LINK_PREVIEW_BOTS } from "@/lib/crawlers";

describe("robots.txt", () => {
  const { rules, sitemap, host } = robots();
  const list = Array.isArray(rules) ? rules : [rules];

  it("shuts every crawler out", () => {
    expect(list).toContainEqual({ userAgent: "*", disallow: "/" });
  });

  it("still lets link-preview bots read a shared page", () => {
    expect(list).toContainEqual({ userAgent: LINK_PREVIEW_BOTS, allow: "/" });
    expect(LINK_PREVIEW_BOTS).toEqual(expect.arrayContaining(["facebookexternalhit", "WhatsApp", "TelegramBot"]));
  });

  it("points no one at a sitemap", () => {
    expect(sitemap).toBeUndefined();
    expect(host).toBeUndefined();
  });
});

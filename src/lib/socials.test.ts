import { describe, expect, it } from "vitest";
import { SOCIALS, SOCIAL_KEYS, socialLabel, socialLinks } from "./socials";

const href = (key: string, value: string) =>
  SOCIALS.find((social) => social.key === key)!.toHref(value);

describe("turning what people type into an address", () => {
  it("leaves a real address alone", () => {
    expect(href("facebook", "https://facebook.com/vfa")).toBe("https://facebook.com/vfa");
    expect(href("instagram", "http://instagram.com/vfa")).toBe(
      "http://instagram.com/vfa",
    );
  });

  it("turns a handle into one", () => {
    expect(href("instagram", "@rafid")).toBe("https://instagram.com/rafid");
    expect(href("twitter", "rafid")).toBe("https://x.com/rafid");
    expect(href("facebook", "vfa.efootball")).toBe("https://facebook.com/vfa.efootball");
    expect(href("telegram", "@vfa")).toBe("https://t.me/vfa");
    expect(href("twitch", "vfa/")).toBe("https://twitch.tv/vfa");
  });

  it("keeps the @ where the platform's own URLs have one", () => {
    expect(href("youtube", "vfaefootball")).toBe("https://youtube.com/@vfaefootball");
    expect(href("tiktok", "@vfa")).toBe("https://tiktok.com/@vfa");
  });

  it("makes a phone number dialable, however it was typed", () => {
    expect(href("whatsapp", "+880 1712-345678")).toBe("https://wa.me/8801712345678");
    expect(href("whatsapp", "8801712345678")).toBe("https://wa.me/8801712345678");
  });

  it("refuses a phone number that is too short to be one", () => {
    expect(href("whatsapp", "12345")).toBeNull();
  });

  it("links a Discord invite and leaves a username as text", () => {
    expect(href("discord", "discord.gg/vfa")).toBe("https://discord.gg/vfa");
    expect(href("discord", "https://discord.com/invite/vfa")).toBe(
      "https://discord.com/invite/vfa",
    );
    // A username is a name to copy, not a place to go.
    expect(href("discord", "rafid#1234")).toBeNull();
  });

  it("accepts a website with or without the scheme", () => {
    expect(href("website", "vfa-efootball.pro.bd")).toBe("https://vfa-efootball.pro.bd");
    expect(href("website", "https://vfa.com")).toBe("https://vfa.com");
    expect(href("website", "not a domain")).toBeNull();
  });

  it("gives nothing back for an empty value", () => {
    for (const social of SOCIALS) expect(social.toHref("   ")).toBeNull();
  });
});

describe("socialLinks", () => {
  it("is empty for a club that has filled nothing in", () => {
    expect(socialLinks(null)).toEqual([]);
    expect(socialLinks({})).toEqual([]);
    expect(socialLinks({ facebook: "  " })).toEqual([]);
  });

  it("returns them in the order the form asks, not the order they were stored", () => {
    const links = socialLinks({ twitter: "vfa", facebook: "vfa", whatsapp: "8801712345678" });
    expect(links.map((l) => l.key)).toEqual(["facebook", "whatsapp", "twitter"]);
  });

  it("carries the label and the resolved address", () => {
    const [link] = socialLinks({ twitter: "@rafid" });
    expect(link).toEqual({
      key: "twitter",
      label: "X / Twitter",
      value: "@rafid",
      href: "https://x.com/rafid",
    });
  });

  it("keeps a value that cannot be linked, so it can still be read", () => {
    const [link] = socialLinks({ discord: "rafid#1234" });
    expect(link.value).toBe("rafid#1234");
    expect(link.href).toBeNull();
  });

  it("does not drop a key the list no longer offers", () => {
    // Data outlives a list; an old key still shows, and still links if it can.
    const links = socialLinks({ myspace: "https://myspace.com/vfa" });
    expect(links).toEqual([
      {
        key: "myspace",
        label: "myspace",
        value: "https://myspace.com/vfa",
        href: "https://myspace.com/vfa",
      },
    ]);
  });

  it("ignores anything that is not a string", () => {
    expect(socialLinks({ facebook: 42, instagram: null, twitter: ["a"] })).toEqual([]);
  });
});

describe("the list itself", () => {
  it("has no duplicate keys", () => {
    expect(new Set(SOCIAL_KEYS).size).toBe(SOCIAL_KEYS.length);
  });

  it("still stores X under `twitter`, because that is what the rows say", () => {
    expect(SOCIAL_KEYS).toContain("twitter");
    expect(SOCIAL_KEYS).not.toContain("x");
    expect(socialLabel("twitter")).toBe("X / Twitter");
  });

  it("names a key it does not know rather than hiding it", () => {
    expect(socialLabel("myspace")).toBe("myspace");
  });
});

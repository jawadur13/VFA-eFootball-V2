/**
 * The places a club or a manager can be found.
 *
 * One list, used by both forms and both public pages, so adding a platform is
 * a line here rather than an edit in six files that will drift.
 *
 * Two things this has to get right, because the forms ask for "a link" and
 * people type what they know:
 *
 *   - **A handle is not a URL.** Somebody typing `@rafid` for Instagram used
 *     to produce `<a href="@rafid">`, which the browser reads as a path on
 *     this site. Every platform here knows how to turn its own handle into an
 *     address.
 *   - **Not everything is linkable.** A Discord username is a name, not a
 *     place; a WhatsApp entry may be a phone number. Those render as text
 *     rather than as a link that goes nowhere.
 */

export type Social = {
  /** The key stored in `socials`. Never rename one — it is data. */
  key: string;
  label: string;
  placeholder: string;
  /**
   * A bare handle turned into an address, or null when this platform's value
   * is not a place you can go.
   */
  toHref: (value: string) => string | null;
};

/** `https://x.com/@rafid/` → `rafid` */
function handle(value: string): string {
  return value.trim().replace(/^@+/, "").replace(/\/+$/, "");
}

/** Anything that already looks like an address is left exactly as it is. */
function absolute(value: string): string | null {
  return /^https?:\/\//i.test(value.trim()) ? value.trim() : null;
}

/** A platform whose handle slots into one address. */
function at(base: string, keepAt = false) {
  return (value: string): string | null => {
    const already = absolute(value);
    if (already) return already;
    const name = handle(value);
    return name ? `${base}${keepAt ? "@" : ""}${name}` : null;
  };
}

/*
  Ordered as they are asked for, which is roughly how much they are used
  around here rather than alphabetically. Facebook and WhatsApp first for the
  obvious reason.
*/
export const SOCIALS: Social[] = [
  {
    key: "facebook",
    label: "Facebook",
    placeholder: "username or page link",
    toHref: at("https://facebook.com/"),
  },
  {
    key: "whatsapp",
    label: "WhatsApp",
    placeholder: "8801XXXXXXXXX",
    toHref: (value) => {
      const already = absolute(value);
      if (already) return already;
      // wa.me wants digits and nothing else — no +, no spaces, no dashes.
      const digits = value.replace(/[^0-9]/g, "");
      return digits.length >= 8 ? `https://wa.me/${digits}` : null;
    },
  },
  {
    key: "instagram",
    label: "Instagram",
    placeholder: "@username",
    toHref: at("https://instagram.com/"),
  },
  {
    // Stored as `twitter` because that is what the existing rows say. The
    // label moved on; the key is data and does not get to.
    key: "twitter",
    label: "X / Twitter",
    placeholder: "@username",
    toHref: at("https://x.com/"),
  },
  {
    key: "youtube",
    label: "YouTube",
    placeholder: "@channel",
    toHref: at("https://youtube.com/", true),
  },
  {
    key: "tiktok",
    label: "TikTok",
    placeholder: "@username",
    toHref: at("https://tiktok.com/", true),
  },
  {
    key: "discord",
    label: "Discord",
    placeholder: "username or invite",
    toHref: (value) => {
      const already = absolute(value);
      if (already) return already;
      // An invite is a place; a username is just a name to copy.
      const invite = value.trim().match(/^(?:discord\.gg|discord\.com\/invite)\/(.+)$/i);
      return invite ? `https://discord.gg/${handle(invite[1])}` : null;
    },
  },
  {
    key: "telegram",
    label: "Telegram",
    placeholder: "@username",
    toHref: at("https://t.me/"),
  },
  {
    key: "twitch",
    label: "Twitch",
    placeholder: "username",
    toHref: at("https://twitch.tv/"),
  },
  {
    key: "website",
    label: "Website",
    placeholder: "https://…",
    toHref: (value) => absolute(value) ?? (value.includes(".") ? `https://${value.trim()}` : null),
  },
];

export const SOCIAL_KEYS = SOCIALS.map((social) => social.key);

const BY_KEY = new Map(SOCIALS.map((social) => [social.key, social]));

/** What to call a stored key, including one nobody offers any more. */
export function socialLabel(key: string): string {
  return BY_KEY.get(key)?.label ?? key;
}

export type SocialLink = { key: string; label: string; value: string; href: string | null };

/**
 * Everything filled in, in the order the form asks for it.
 *
 * A key that is no longer offered still comes through — data outlives a list —
 * and is linked if it looks like an address.
 */
export function socialLinks(socials: unknown): SocialLink[] {
  if (!socials || typeof socials !== "object") return [];
  const entries = socials as Record<string, unknown>;

  const known = SOCIALS.filter((social) => {
    const value = entries[social.key];
    return typeof value === "string" && value.trim() !== "";
  }).map((social) => {
    const value = String(entries[social.key]).trim();
    return { key: social.key, label: social.label, value, href: social.toHref(value) };
  });

  const rest = Object.entries(entries)
    .filter(([key, value]) => !BY_KEY.has(key) && typeof value === "string" && value.trim())
    .map(([key, value]) => ({
      key,
      label: socialLabel(key),
      value: String(value).trim(),
      href: absolute(String(value)),
    }));

  return [...known, ...rest];
}

import type { Database } from "@/lib/database.types";

type Code = Database["public"]["Enums"]["competition_code"];

/**
 * What a link to this site looks like when it is shared.
 *
 * Every card is 1200×630, which is the size Facebook, WhatsApp, Discord and X
 * all measure against — anything else is letterboxed or cropped by whoever is
 * rendering it.
 */
export const OG_SIZE = { width: 1200, height: 630 } as const;

export const OG_CONTENT_TYPE = "image/png";

/**
 * The fields every page's `openGraph` block should carry.
 *
 * A page that sets `openGraph` at all replaces the layout's block whole, so
 * anything not repeated here is simply lost — which is how eleven pages came
 * to share under the site's name instead of their own. `url: "./"` resolves
 * against the page's own path, so each one is canonical to itself rather than
 * to the home page.
 */
export const OG_BASE = {
  siteName: "Virtual Football Alliance",
  url: "./",
} as const;

/**
 * The card for everything without a generated one.
 *
 * A plain object rather than an `opengraph-image` file at the root, for the
 * same reason as above: a page's own `openGraph` block replaces the inherited
 * one, images included. Pages without a card of their own spread this in.
 */
export const DEFAULT_OG_IMAGE = {
  url: "/og.jpg",
  width: OG_SIZE.width,
  height: OG_SIZE.height,
  alt: "VFA — Virtual Football Alliance",
};

/**
 * The palette, in hex.
 *
 * `globals.css` is the source of truth for all of these; a generated image has
 * no stylesheet and no custom properties, so the values are repeated here and
 * nowhere else. Keep the two in step.
 */
export const OG_COLOUR = {
  bg: "#050d1a",
  elev: "#132443",
  raised: "#20365c",
  border: "#2a4570",
  fg: "#ffffff",
  body: "#d7e3ff",
  muted: "#b3c2de",
  subtle: "#98add4",
  gold: "#f4c542",
} as const;

/** The competition accents, same source, same rule. */
export const OG_ACCENT: Record<Code, string> = {
  VPL: "#6badff",
  VCL: "#b79dfb",
  VCC: "#e0a82e",
  VSS: "#14b8a6",
};

/**
 * A club's initials, for the card's crest.
 *
 * The card draws initials rather than the uploaded crest. That began because
 * three quarters of the clubs had no crest; all twenty-nine have one now, so
 * only the second reason still stands, and it is the one that mattered — a
 * card is generated at request time by a crawler that will not wait, and a
 * card that fetches a remote image is a card that can fail to render.
 */
export function ogInitials(name: string): string {
  return name
    .split(/\s+/)
    .filter((word) => /[a-z0-9]/i.test(word))
    .slice(0, 2)
    .map((word) => word[0]?.toUpperCase() ?? "")
    .join("");
}

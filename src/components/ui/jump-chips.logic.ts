/**
 * The in-page anchor for a jump-to chip's target: `<prefix>-<key>`, with
 * anything that is not safe in an id (and in `#…` and a CSS selector) turned
 * into a dash. Keys are things like "s08-gw3" or a season slug.
 */
export function jumpId(prefix: string, key: string): string {
  const safe = key.toLowerCase().replace(/[^a-z0-9_-]+/g, "-").replace(/^-+|-+$/g, "");
  return `${prefix}-${safe || "x"}`;
}

/**
 * A chip's short text for a Gameweek group label: "Gameweek 3" → "GW3",
 * "GW19 · Final week" → "GW19", "Season 08 · Gameweek 3" → "S08 GW3".
 * Anything else ("Not yet in a Gameweek") is kept as it is.
 */
export function gameweekChip(label: string): string {
  const gw = /\b(?:gameweek\s+|gw\s*)(\d+)/i.exec(label);
  if (!gw) return label;
  const season = /season\s+(\d+)/i.exec(label);
  return season ? `S${season[1]} GW${gw[1]}` : `GW${gw[1]}`;
}

/**
 * A jump target's class: lands 0.75rem under the sticky site header / app bar.
 * <html> already pads every scroll target by `--sticky-top` + 3rem (room for a
 * stuck table header, globals.css), so this takes 2.25rem of it back rather
 * than adding the bar's height a second time.
 */
export const JUMP_TARGET = "scroll-mt-[-2.25rem]";

import { clsx, type ClassValue } from "clsx";
import { extendTailwindMerge } from "tailwind-merge";

/**
 * The design system's custom theme keys from `@theme` in globals.css.
 * tailwind-merge only knows Tailwind's defaults, so without these it reads
 * `text-body` as a text *colour* (and drops it when `text-fg-muted` follows)
 * and doesn't see `shadow-e1` as a shadow. utils.test.ts checks these lists
 * against globals.css, so adding a `--text-*` / `--shadow-e*` there without
 * adding it here fails the tests.
 */
export const DESIGN_TEXT_SIZES = [
  "display",
  "title",
  "subtitle",
  "body",
  "small",
  "score",
  "stat",
  "rank",
] as const;
export const DESIGN_SHADOWS = ["e1", "e2", "e3"] as const;
/** Radius roles (`--radius-control|card|sheet`): `rounded-card` replaces `rounded-xl`. */
export const DESIGN_RADII = ["control", "card", "sheet"] as const;

const twMerge = extendTailwindMerge({
  extend: {
    theme: {
      text: [...DESIGN_TEXT_SIZES],
      shadow: [...DESIGN_SHADOWS],
      // The t-shirt radii (`--radius-sm…2xl`) are Tailwind's own names and
      // tailwind-merge knows them; the role names are ours.
      radius: [...DESIGN_RADII],
      // `font-display` is a plain family name: tailwind-merge handles it.
    },
  },
  override: {
    /*
      Stock tailwind-merge drops an earlier `leading-*` when a font size
      follows (`cn("leading-none", "text-small")` -> `text-small`). In
      Tailwind v4 that's not what the CSS does: a size sets
      `line-height: var(--tw-leading, <its own>)`, so a `leading-*` on the
      same element wins whatever the order. Keep both, so the merged string
      renders the way the classes read. (Without this, registering the custom
      sizes would start stripping `leading-none` from every `<Label
      className="text-small">`.)
    */
    conflictingClassGroups: { "font-size": [] },
  },
});

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

/** Convert a name to a URL-safe slug. */
export function slugify(input: string): string {
  return input
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9\s-]/g, "")
    .replace(/[\s_-]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

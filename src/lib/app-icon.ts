/**
 * The app icon's theme: what an installed VFA app, the browser tab and the
 * install prompt show. One line to change for an event.
 *
 * Every theme's files live in public/icons/themes/<theme>/, made from
 * scripts/app-icons/<theme>.svg by `node scripts/make-app-icons.mjs` (run it
 * after changing a theme, or after switching, so /favicon.ico follows).
 *
 * Installed apps pick a change up on their own: Android within a day or so of
 * the next launch, desktop Chrome after the user accepts its "icon changed"
 * prompt. iOS keeps the icon it was added with. So change it for big events
 * only — a few times a year — not week to week. The manifest `id` stays "/"
 * whatever the theme, or every install would become a second app.
 */
export const APP_ICON_THEMES = ["default", "auction-s09"] as const;

export type AppIconTheme = (typeof APP_ICON_THEMES)[number];

/** The theme in use. "auction-s09": the gold hexagon with the S09 tag, for the Season 09 auction. */
export const APP_ICON_THEME: AppIconTheme = "auction-s09";

export type AppIconFile =
  | "icon-192.png"
  | "icon-512.png"
  | "icon.png"
  | "maskable-192.png"
  | "maskable-512.png"
  | "monochrome-512.png"
  | "apple-icon.png"
  | "favicon.ico";

/** The URL of one icon file in a theme (the one in use unless told otherwise). */
export function appIcon(file: AppIconFile, theme: AppIconTheme = APP_ICON_THEME): string {
  return `/icons/themes/${theme}/${file}`;
}

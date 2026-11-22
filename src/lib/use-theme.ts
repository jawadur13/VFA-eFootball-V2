"use client";

import { useSyncExternalStore } from "react";
import { createThemeStore, THEME_COLOR, type Theme } from "./theme";

export type { Theme } from "./theme";

function apply(theme: Theme) {
  if (typeof document === "undefined") return;
  const html = document.documentElement;
  if (theme === "light") html.dataset.theme = "light";
  else delete html.dataset.theme;
  const meta = document.querySelector<HTMLMetaElement>('meta[name="theme-color"]');
  if (meta) meta.content = THEME_COLOR[theme];
}

export const themeStore = createThemeStore({
  storage: () => (typeof localStorage === "undefined" ? null : localStorage),
  target: () => (typeof window === "undefined" ? null : window),
  apply,
});

/**
 * The device's theme. Renders Dark on the server and during hydration, then
 * the saved choice (the head script has already painted it). Follows the
 * `storage` event, so another tab's switch applies here too. `[theme, toggle]`.
 */
export function useTheme(): [Theme, () => void] {
  const theme = useSyncExternalStore(themeStore.subscribe, themeStore.getSnapshot, themeStore.getServerSnapshot);
  return [theme, themeStore.toggle];
}

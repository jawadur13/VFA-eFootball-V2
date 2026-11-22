/**
 * Dark or light, chosen per device. Dark is the default and stays the default:
 * nobody's site changes until they pick Light.
 *
 * The choice is `data-theme` on <html>, read by globals.css. It is written
 * before the first paint by `themeScriptSource()` (in the root layout's head),
 * so a light page never flashes dark; the pages are cached and static, which
 * is why this is a script and not a cookie the server reads.
 *
 * Pure and injectable like `lang.ts`; `use-theme.ts` binds it to the browser.
 */
export type Theme = "dark" | "light";

export const THEME_KEY = "vfa-theme";
export const DEFAULT_THEME: Theme = "dark";

/** The browser bar / status bar colour for each theme: the page colour (--bg). */
export const THEME_COLOR: Record<Theme, string> = { dark: "#050d1a", light: "#eef2f8" };

export function parseTheme(raw: string | null | undefined): Theme | null {
  return raw === "dark" || raw === "light" ? raw : null;
}

type StorageLike = Pick<Storage, "getItem" | "setItem">;
type StorageEventLike = { key: string | null };
type EventTargetLike = {
  addEventListener(type: "storage", fn: (e: StorageEventLike) => void): void;
  removeEventListener(type: "storage", fn: (e: StorageEventLike) => void): void;
};

export type ThemeStore = {
  subscribe(listener: () => void): () => void;
  getSnapshot(): Theme;
  getServerSnapshot(): Theme;
  set(theme: Theme): void;
  toggle(): void;
};

export function createThemeStore(env: {
  storage: () => StorageLike | null;
  target?: () => EventTargetLike | null;
  /** Puts the theme on the page (data-theme, the theme-color meta). */
  apply?: (theme: Theme) => void;
}): ThemeStore {
  const listeners = new Set<() => void>();
  let memory: Theme | null = null;

  const stored = (): Theme | null => {
    try {
      return parseTheme(env.storage()?.getItem(THEME_KEY));
    } catch {
      return null; // storage blocked
    }
  };
  const emit = () => listeners.forEach((l) => l());
  const onStorage = (e: StorageEventLike) => {
    if (e.key === null || e.key === THEME_KEY) {
      env.apply?.(store.getSnapshot());
      emit();
    }
  };

  const store: ThemeStore = {
    subscribe(listener) {
      if (listeners.size === 0) env.target?.()?.addEventListener("storage", onStorage);
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
        if (listeners.size === 0) env.target?.()?.removeEventListener("storage", onStorage);
      };
    },
    getSnapshot: () => stored() ?? memory ?? DEFAULT_THEME,
    getServerSnapshot: () => DEFAULT_THEME,
    set(theme) {
      let written = false;
      try {
        const s = env.storage();
        if (s) {
          s.setItem(THEME_KEY, theme);
          written = true;
        }
      } catch {
        /* storage blocked: keep it for this page view */
      }
      memory = written ? null : theme;
      env.apply?.(theme);
      emit();
    },
    toggle() {
      store.set(store.getSnapshot() === "light" ? "dark" : "light");
    },
  };
  return store;
}

/**
 * Runs in <head> before the first paint. Only a saved "light" changes
 * anything; anything else (nothing saved, storage blocked, an error) leaves
 * the page exactly as it is today: dark.
 */
export function themeScriptSource(): string {
  // The theme-color meta may come after this script in <head>, so it is set
  // again once the document has been parsed.
  return `try{if(localStorage.getItem(${JSON.stringify(THEME_KEY)})==="light"){document.documentElement.dataset.theme="light";var c=function(){var m=document.querySelector('meta[name="theme-color"]');if(m)m.content=${JSON.stringify(THEME_COLOR.light)}};c();document.addEventListener("DOMContentLoaded",c)}}catch(e){}`;
}

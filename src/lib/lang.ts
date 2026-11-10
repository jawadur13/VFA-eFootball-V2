/**
 * The site's language (English / Bangla) for key labels, and the one place the
 * remembered choice lives. The auction's own toggle uses it too: the key is
 * the one the Season 09 explainer and live auction already wrote, so a visitor's
 * choice carries across the whole site.
 *
 * Pure and injectable (storage and the `storage` event target are passed in),
 * so it is tested without a browser. `use-lang.ts` binds it to `window`.
 */
export type Lang = "en" | "bn";

export const LANG_KEY = "vfa-s9-lang";
export const DEFAULT_LANG: Lang = "en";

export function parseLang(raw: string | null | undefined): Lang | null {
  return raw === "en" || raw === "bn" ? raw : null;
}

/** A saved choice wins; otherwise a Bangla browser gets Bangla; otherwise English. */
export function resolveLang(saved: string | null | undefined, browserLanguage: string | undefined): Lang {
  const choice = parseLang(saved);
  if (choice) return choice;
  return browserLanguage?.toLowerCase().startsWith("bn") ? "bn" : DEFAULT_LANG;
}

type StorageLike = Pick<Storage, "getItem" | "setItem">;
type StorageEventLike = { key: string | null };
type EventTargetLike = {
  addEventListener(type: "storage", fn: (e: StorageEventLike) => void): void;
  removeEventListener(type: "storage", fn: (e: StorageEventLike) => void): void;
};

export type LangStore = {
  subscribe(listener: () => void): () => void;
  getSnapshot(): Lang;
  getServerSnapshot(): Lang;
  /** `persist: false` keeps the choice for this page view only (nothing written). */
  set(lang: Lang, persist?: boolean): void;
  toggle(): void;
};

export function createLangStore(env: {
  storage: () => StorageLike | null;
  target?: () => EventTargetLike | null;
}): LangStore {
  const listeners = new Set<() => void>();
  /** Used only when the key cannot be read or written, or on request. */
  let memory: Lang | null = null;

  const stored = (): Lang | null => {
    try {
      return parseLang(env.storage()?.getItem(LANG_KEY));
    } catch {
      return null; // storage blocked
    }
  };
  const emit = () => listeners.forEach((l) => l());
  const onStorage = (e: StorageEventLike) => {
    if (e.key === null || e.key === LANG_KEY) emit();
  };

  const store: LangStore = {
    subscribe(listener) {
      if (listeners.size === 0) env.target?.()?.addEventListener("storage", onStorage);
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
        if (listeners.size === 0) env.target?.()?.removeEventListener("storage", onStorage);
      };
    },
    getSnapshot: () => stored() ?? memory ?? DEFAULT_LANG,
    getServerSnapshot: () => DEFAULT_LANG,
    set(lang, persist = true) {
      let written = false;
      if (persist) {
        try {
          const s = env.storage();
          if (s) {
            s.setItem(LANG_KEY, lang);
            written = true;
          }
        } catch {
          /* storage blocked: keep it in memory */
        }
      }
      memory = written ? null : lang;
      emit();
    },
    toggle() {
      store.set(store.getSnapshot() === "en" ? "bn" : "en");
    },
  };
  return store;
}

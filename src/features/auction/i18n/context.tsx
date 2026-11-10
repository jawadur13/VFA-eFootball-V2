"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, type ReactNode } from "react";
import { useSearchParams } from "next/navigation";
import { en, type Dict } from "./en";
import { bn } from "./bn";
import { langStore, useLang } from "@/lib/use-lang";
import { LANG_KEY, parseLang, resolveLang, type Lang } from "@/lib/lang";

export type { Lang };
const BN_DIGITS = "০১২৩৪৫৬৭৮৯";

export const formatNum = (n: number, lang: Lang) =>
  lang === "bn" ? String(n).replace(/\d/g, (d) => BN_DIGITS[+d]) : String(n);

interface Ctx {
  lang: Lang;
  t: Dict;
  n: (v: number) => string;
  toggle: () => void;
  /** Set by `?lang=` — wins over the remembered choice. */
  force: (l: Lang) => void;
}

const I18n = createContext<Ctx | null>(null);

/*
  The page is prerendered, so the server cannot know the visitor's language:
  the first render is always English (what the server printed), and the
  remembered choice — or the browser's language — is read once mounted. That
  keeps hydration exact. `?lang=` is applied by <LangFromQuery />, which reads
  the URL through useSearchParams inside its own Suspense boundary.
*/
export function I18nProvider({ children }: { children: ReactNode }) {
  // The shared site-wide language (`vfa-s9-lang`): English until mounted, then the saved choice.
  const [lang, flip] = useLang();
  const forced = useRef(false);

  useEffect(() => {
    // A child's effect runs first, so a `?lang=` override is already in place.
    if (forced.current) return;
    let saved: string | null = null;
    try {
      saved = localStorage.getItem(LANG_KEY);
    } catch {
      /* storage unavailable */
    }
    // Nothing saved: a Bangla browser gets Bangla for this visit (not remembered, as before).
    if (parseLang(saved) === null && resolveLang(null, navigator.language) === "bn") {
      const raf = requestAnimationFrame(() => {
        // Intended: a Bangla-browser visit to the explainer shows the site chrome in
        // Bangla for this page session too (the language is shared). Nothing is saved.
        if (!forced.current) langStore.set("bn", false);
      });
      return () => cancelAnimationFrame(raf);
    }
  }, []);

  /*
    The tab title in Bangla, as the original did. Only while Bangla is on: the
    cleanup puts the page's own title back on switching to English or leaving
    the page — unless something else (the next page) has already replaced it.
  */
  useEffect(() => {
    if (lang !== "bn") return;
    const previous = document.title;
    document.title = bn.meta.title;
    return () => {
      if (document.title === bn.meta.title) document.title = previous;
    };
  }, [lang]);

  const toggle = flip;
  const force = useCallback((l: Lang) => {
    forced.current = true;
    langStore.set(l);
  }, []);

  const value = useMemo<Ctx>(
    () => ({ lang, t: lang === "bn" ? bn : en, n: (v: number) => formatNum(v, lang), toggle, force }),
    [lang, toggle, force],
  );
  return <I18n.Provider value={value}>{children}</I18n.Provider>;
}

/** `?lang=bn` / `?lang=en`. Render inside a Suspense boundary. */
export function LangFromQuery() {
  const q = useSearchParams().get("lang");
  const { force } = useI18n();
  useEffect(() => {
    if (q === "bn" || q === "en") force(q);
  }, [q, force]);
  return null;
}

export function useI18n() {
  const c = useContext(I18n);
  if (!c) throw new Error("useI18n outside provider");
  return c;
}

"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { useSearchParams } from "next/navigation";
import { en, type Dict } from "./en";
import { bn } from "./bn";

export type Lang = "en" | "bn";
const BN_DIGITS = "০১২৩৪৫৬৭৮৯";
const KEY = "vfa-s9-lang";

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

function remember(l: Lang) {
  try {
    localStorage.setItem(KEY, l);
  } catch {
    /* storage unavailable */
  }
}

/*
  The page is prerendered, so the server cannot know the visitor's language:
  the first render is always English (what the server printed), and the
  remembered choice — or the browser's language — is read once mounted. That
  keeps hydration exact. `?lang=` is applied by <LangFromQuery />, which reads
  the URL through useSearchParams inside its own Suspense boundary.
*/
export function I18nProvider({ children }: { children: ReactNode }) {
  const [lang, setLang] = useState<Lang>("en");
  const forced = useRef(false);

  useEffect(() => {
    // A child's effect runs first, so a `?lang=` override is already in place.
    if (forced.current) return;
    let saved: string | null = null;
    try {
      saved = localStorage.getItem(KEY);
    } catch {
      /* storage unavailable */
    }
    const next: Lang =
      saved === "bn" || saved === "en" ? saved : navigator.language?.toLowerCase().startsWith("bn") ? "bn" : "en";
    if (next !== "en") {
      const raf = requestAnimationFrame(() => {
        if (!forced.current) setLang(next);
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

  const toggle = useCallback(() => {
    const next: Lang = lang === "en" ? "bn" : "en";
    remember(next);
    setLang(next);
  }, [lang]);
  const force = useCallback((l: Lang) => {
    forced.current = true;
    remember(l);
    setLang(l);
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

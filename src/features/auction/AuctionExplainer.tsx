"use client";

import { Suspense, useCallback, type MouseEvent } from "react";
import { SubNav } from "./components/SubNav";
import { Hero } from "./components/Hero";
import { Rules } from "./components/Rules";
import { Simulator } from "./components/Simulator";
import { Scenarios } from "./components/Scenarios";
import { Retention } from "./components/Retention";
import { Completion } from "./components/Completion";
import { LiveAuction } from "./components/LiveAuction";
import { Faq } from "./components/Faq";
import { Closing } from "./components/Closing";
import { useSimulator } from "./hooks/useSimulator";
import { usePrefersReducedMotion } from "./hooks/motion";
import { I18nProvider, LangFromQuery, useI18n } from "./i18n/context";
import type { Scenario } from "./data/scenarios";

/**
 * The Season 09 auction explainer, as one client island.
 *
 * `fontClassName` carries the Hind Siliguri variable from the route, which is
 * the only place that font is loaded.
 */
export function AuctionExplainer({ fontClassName }: { fontClassName?: string }) {
  return (
    <I18nProvider>
      {/* `?lang=` reads the URL, so it suspends; the page around it still prerenders. */}
      <Suspense fallback={null}>
        <LangFromQuery />
      </Suspense>
      <Explainer fontClassName={fontClassName} />
    </I18nProvider>
  );
}

function Explainer({ fontClassName }: { fontClassName?: string }) {
  const { lang } = useI18n();
  const sim = useSimulator();
  const reduce = usePrefersReducedMotion();
  const { loadScenario } = sim;

  const tryScenario = useCallback(
    (sc: Scenario) => {
      document
        .getElementById("simulator")
        ?.scrollIntoView({ behavior: reduce ? "auto" : "smooth", block: "start" });
      loadScenario(sc);
    },
    [loadScenario, reduce],
  );

  /*
    In-page links (section bar, hero, closing CTA) scroll smoothly from here
    rather than through scroll-behavior on <html>, which would also animate
    Next's scroll-to-top when arriving at the page. scroll-margin-top in
    globals.css keeps the target clear of the two sticky bars.
  */
  const onAnchorClick = useCallback(
    (e: MouseEvent<HTMLDivElement>) => {
      if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const a = (e.target as Element).closest<HTMLAnchorElement>('a[href^="#"]');
      if (!a) return;
      const hash = a.getAttribute("href")!;
      const el = hash.length > 1 ? document.getElementById(decodeURIComponent(hash.slice(1))) : null;
      if (!el) return;
      e.preventDefault();
      el.scrollIntoView({ behavior: reduce ? "auto" : "smooth", block: "start" });
      history.pushState(null, "", hash);
    },
    [reduce],
  );

  return (
    /*
      `auction-scope` is where every explainer style lives (globals.css), and
      `lang` drives its Bangla typography — set here rather than on <html>, so
      leaving the page leaves the rest of the site untouched. The negative
      margins undo the site <main>'s padding, so the sections reach its edges
      as they did in the standalone page.
    */
    <div
      onClick={onAnchorClick}
      lang={lang}
      className={`auction-scope ${fontClassName ?? ""} -mx-4 -my-6 overflow-x-clip sm:-my-8`}
    >
      <SubNav />
      <Hero />
      <Rules />
      <Retention />
      <Simulator sim={sim} />
      <Scenarios onTry={tryScenario} disabled={sim.playing} />
      <Completion />
      <LiveAuction />
      <Faq />
      <Closing />
    </div>
  );
}

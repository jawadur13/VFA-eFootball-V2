"use client";

import { Suspense, useCallback } from "react";
import { SubNav } from "./components/SubNav";
import { Hero } from "./components/Hero";
import { Rules } from "./components/Rules";
import { Simulator } from "./components/Simulator";
import { Scenarios } from "./components/Scenarios";
import { Retention } from "./components/Retention";
import { Completion } from "./components/Completion";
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

  return (
    /*
      `auction-scope` is where every explainer style lives (globals.css), and
      `lang` drives its Bangla typography — set here rather than on <html>, so
      leaving the page leaves the rest of the site untouched. The negative
      margins undo the site <main>'s padding, so the sections reach its edges
      as they did in the standalone page.
    */
    <div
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
      <Faq />
      <Closing />
    </div>
  );
}

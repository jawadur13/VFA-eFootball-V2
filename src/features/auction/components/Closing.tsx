"use client";

import { useI18n } from "../i18n/context";
import { Reveal } from "./ui";

export function Closing() {
  const { t, n } = useI18n();
  return (
    <>
      <section className="border-t border-auc-line/60 bg-auc-brand">
        <div className="mx-auto max-w-6xl px-4 py-16 sm:px-6 lg:py-20">
          <Reveal>
            <blockquote className="display max-w-4xl text-2xl font-bold sm:text-4xl">
              <span className="text-auc-gold">“</span>
              {t.close.quote}
              <span className="text-auc-gold">”</span>
            </blockquote>
          </Reveal>
          <Reveal delay={120}>
            <ol className="mt-10 grid gap-3 md:grid-cols-3">
              {t.close.principles.map((p, i) => (
                <li key={i} className="flex items-start gap-3 rounded-lg bg-auc-bg/50 px-4 py-3.5 ring-1 ring-auc-line">
                  <span className="display tnum text-2xl font-bold text-auc-auction">{n(i + 1)}</span>
                  <span className="pt-1 text-sm font-medium text-auc-fg">{p}</span>
                </li>
              ))}
            </ol>
          </Reveal>
          <a href="#simulator" className="mt-8 inline-block rounded-lg bg-auc-gold px-5 py-3 text-sm font-bold text-auc-bg transition hover:brightness-105">
            {t.close.back} →
          </a>
        </div>
      </section>

      {/*
        The explainer's own footer is gone — the site footer carries the
        copyright and the way back to the platform. Its note about the
        simulator still matters, so it stays, under the closing call to action.
      */}
      <div className="border-t border-auc-line/60">
        <p className="mx-auto max-w-6xl px-4 py-6 text-small text-auc-subtle sm:px-6">{t.footer.note}</p>
      </div>
    </>
  );
}

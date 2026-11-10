"use client";

import { useI18n } from "../i18n/context";
import { liveBn, liveEn } from "../i18n/live";
import { Reveal, SectionHead } from "./ui";

/** "Auction day": how the live auction runs in the app. */
export function LiveAuction() {
  const { lang, n } = useI18n();
  const t = lang === "bn" ? liveBn : liveEn;

  return (
    <section id="live" aria-labelledby="live-title" className="border-t border-border/60">
      <div className="mx-auto max-w-6xl px-4 py-20 sm:px-6 lg:py-28">
        <div id="live-title">
          <SectionHead kicker={t.kicker} title={t.title} lead={t.lead} />
        </div>

        <div className="mt-10 grid gap-4 md:grid-cols-2">
          {t.groups.map((group, i) => (
            <Reveal key={group.title} delay={(i % 2) * 80}>
              <div className="h-full rounded-xl bg-bg-elev p-5 sm:p-6">
                <h3 className="display flex items-center gap-3 text-base font-semibold text-fg">
                  <span className="display tnum text-sm font-bold text-accent-blue">
                    {n(i + 1).padStart(2, n(0))}
                  </span>
                  {group.title}
                </h3>
                <ul className="mt-4 space-y-2.5">
                  {group.points.map((point) => (
                    <li key={point} className="flex gap-2.5 text-sm text-fg-body sm:text-[0.95rem]">
                      <span aria-hidden className="mt-2 size-1.5 shrink-0 rounded-full bg-accent-blue" />
                      <span>{point}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </Reveal>
          ))}

          <Reveal delay={80}>
            <div className="h-full rounded-xl border border-gold/30 bg-gold/[0.06] p-5 sm:p-6">
              <h3 className="display text-base font-semibold text-gold">{t.timerExample.title}</h3>
              <ol className="mt-4 space-y-2.5">
                {t.timerExample.steps.map((step, i) => (
                  <li key={step} className="flex gap-2.5 text-sm text-fg-body sm:text-[0.95rem]">
                    <span className="tnum mt-0.5 flex size-5 shrink-0 items-center justify-center rounded-full bg-gold text-[13px] font-bold text-bg">
                      {n(i + 1)}
                    </span>
                    <span>{step}</span>
                  </li>
                ))}
              </ol>
            </div>
          </Reveal>
        </div>
      </div>
    </section>
  );
}

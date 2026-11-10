"use client";

import { useI18n } from "../i18n/context";
import { useInView } from "../hooks/motion";
import { PLAYERS } from "../data/players";
import { Reveal, SectionHead, cx } from "./ui";

const FILLED = 14;
const LEFT = 10;

export function Completion() {
  const { t, n } = useI18n();
  const [ref, inView] = useInView<HTMLDivElement>(0.35);
  const low = PLAYERS.filter((p) => !p.highlighted).slice(-4);
  const high = PLAYERS.filter((p) => p.highlighted).slice(0, 3);

  return (
    <section aria-labelledby="completion-title" className="border-t border-border/60 bg-bg">
      <div className="mx-auto max-w-6xl px-4 py-20 sm:px-6 lg:py-28">
        <div id="completion-title">
          <SectionHead kicker={t.out.kicker} title={t.out.title} lead={t.out.lead} />
        </div>

        <div className="mt-10 grid gap-6 lg:grid-cols-[1fr_1.15fr]">
          <Reveal>
            <ol className="space-y-3">
              {t.out.points.map((p, i) => (
                <li key={i} className="flex gap-3 rounded-lg bg-bg-elev px-4 py-3.5">
                  <span className="display tnum mt-0.5 text-sm font-bold text-accent-blue">{n(i + 1).padStart(2, n(0))}</span>
                  <span className="text-sm text-fg-body sm:text-[0.95rem]">{p}</span>
                </li>
              ))}
            </ol>
          </Reveal>

          <Reveal delay={120}>
            <div ref={ref} className="rounded-xl bg-bg-elev p-5 sm:p-6">
              <h3 className="display text-base font-semibold">{t.out.exampleTitle}</h3>
              <p className="tnum mt-1 text-sm text-gold">{t.out.exampleState}</p>

              <ol className="mt-5 grid grid-cols-6 gap-1.5 sm:grid-cols-8" aria-label={t.out.exampleTitle}>
                {Array.from({ length: FILLED + LEFT }, (_, i) => {
                  const isFilled = i < FILLED;
                  return (
                    <li
                      key={i}
                      className={cx(
                        "relative flex aspect-[4/3.4] items-center justify-center rounded-md text-[13px] font-bold",
                        isFilled ? "bg-bg-raised/70 text-fg-subtle" : "border border-dashed border-success/60 bg-success/[0.06]",
                      )}
                    >
                      {isFilled ? (
                        "✓"
                      ) : (
                        <span
                          className={cx(
                            "tnum flex h-6 w-6 items-center justify-center rounded-full bg-success text-[13px] text-bg transition-all duration-500",
                            inView ? "scale-100 opacity-100" : "scale-50 opacity-0",
                          )}
                          style={{ transitionDelay: `${(i - FILLED) * 70}ms` }}
                        >
                          {n(1)}
                        </span>
                      )}
                    </li>
                  );
                })}
              </ol>
              <p className="mt-3 text-small text-fg-subtle">{t.out.exampleNote}</p>

              <div className="mt-6 grid gap-3 sm:grid-cols-2">
                <div className="rounded-lg bg-bg-raised/50 p-3">
                  <p className="text-[13px] font-semibold text-success">{t.out.poolLow}</p>
                  <ul className="mt-2 space-y-1 text-sm text-fg-body">
                    {low.map((p) => (
                      <li key={p.name} className="flex justify-between gap-2">
                        <span className="truncate">{p.name}</span>
                        <span className="text-[13px] text-fg-subtle">{p.pos}</span>
                      </li>
                    ))}
                  </ul>
                </div>
                <div className="rounded-lg bg-bg-raised/50 p-3">
                  <p className="text-[13px] font-semibold text-gold">★ {t.out.poolHigh}</p>
                  <ul className="mt-2 space-y-1 text-sm text-fg-body">
                    {high.map((p) => (
                      <li key={p.name} className="flex justify-between gap-2">
                        <span className="truncate">{p.name}</span>
                        <span className="text-[13px] text-fg-subtle">{p.pos}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
            </div>
          </Reveal>
        </div>

        <Reveal className="mt-6">
          <aside className="rounded-xl border-l-4 border-gold bg-brand px-5 py-4 ring-1 ring-border">
            <h3 className="display text-base font-semibold">{t.out.cautionTitle}</h3>
            <p className="mt-1.5 text-sm text-fg-body">{t.out.caution}</p>
          </aside>
        </Reveal>
      </div>
    </section>
  );
}

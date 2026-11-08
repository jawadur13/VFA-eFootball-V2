"use client";

import { useEffect, useState } from "react";
import { useI18n } from "../i18n/context";
import { useInView, usePrefersReducedMotion } from "../hooks/motion";
import { AUCTION_BUDGET, RESERVED_BUDGET } from "../lib/auction";
import { BudgetBar, CR, Num, Reveal, SectionHead, cx } from "./ui";

function BudgetSplit() {
  const { t, n } = useI18n();
  const [ref, inView] = useInView<HTMLDivElement>(0.3);
  const [active, setActive] = useState<"auction" | "protected" | null>(null);

  const panels = [
    { k: "auction" as const, c: t.budget.auction, v: AUCTION_BUDGET, color: "var(--auc-auction)" },
    { k: "protected" as const, c: t.budget.protected, v: RESERVED_BUDGET, color: "var(--auc-protect)" },
  ];

  return (
    <div className="mt-10" ref={ref}>
      <div className="rounded-xl bg-auc-elev p-4 sm:p-6" onMouseLeave={() => setActive(null)}>
        <div className="mb-3 flex items-baseline justify-between text-[13px] text-auc-subtle">
          <span className="tnum">{n(0)}</span>
          <span className="display tnum text-sm font-semibold text-auc-fg">{n(100)} CR</span>
        </div>
        <BudgetBar
          size="lg"
          spent={0}
          auction={inView ? AUCTION_BUDGET : 0}
          protectedCr={inView ? RESERVED_BUDGET : 0}
          active={active}
          onHover={setActive}
        />
        <p className="mt-3 text-small text-auc-subtle">{t.budget.hint}</p>

        <div className="mt-5 grid gap-3 md:grid-cols-[1.35fr_1fr]">
          {panels.map((p) => (
            <button
              key={p.k}
              type="button"
              onMouseEnter={() => setActive(p.k)}
              onFocus={() => setActive(p.k)}
              onClick={() => setActive(p.k)}
              className={cx(
                "rounded-lg border-t-[3px] bg-auc-raised/60 p-4 text-left transition-all duration-200",
                active && active !== p.k ? "opacity-50" : "opacity-100",
                active === p.k && "bg-auc-raised",
              )}
              style={{ borderColor: p.color }}
            >
              <span className="text-[13px] font-semibold uppercase tracking-wider" style={{ color: p.color }}>
                {p.c.label}
              </span>
              <span className="display tnum mt-1 block text-3xl font-bold">
                {n(p.v)}
                <CR />
              </span>
              <span className="mt-2 block text-sm font-semibold text-auc-fg">{p.c.title}</span>
              <span className="mt-1 block text-sm text-auc-muted">{p.c.body}</span>
            </button>
          ))}
        </div>
      </div>

      <Reveal className="mt-4 flex flex-col gap-3 rounded-xl bg-auc-brand px-5 py-4 ring-1 ring-auc-line sm:flex-row sm:items-center sm:justify-between">
        <p className="text-sm text-auc-body sm:text-base">{t.budget.notBonus}</p>
        <p className="display tnum shrink-0 text-xl font-bold">
          <span className="text-auc-auction">{n(76)}</span>
          <span className="text-auc-subtle"> + </span>
          <span className="text-auc-protect">{n(24)}</span>
          <span className="text-auc-subtle"> = </span>
          <span className="text-auc-fg">{n(100)}</span>
          <CR />
        </p>
      </Reveal>
    </div>
  );
}

/** One signing, animated: 27 CR splits into 26 (auction) + 1 (slot). */
function SigningDemo() {
  const { t, n } = useI18n();
  const reduce = usePrefersReducedMotion();
  const [ref, inView] = useInView<HTMLDivElement>(0.4);
  const [stage, setStage] = useState(0);
  const [run, setRun] = useState(0);

  useEffect(() => {
    // Reduced motion shows the end state straight away (see `shown` below);
    // a replay resets to stage 0 in its click handler.
    if (!inView || reduce) return;
    const a = setTimeout(() => setStage(1), 700);
    const b = setTimeout(() => setStage(2), 1700);
    return () => {
      clearTimeout(a);
      clearTimeout(b);
    };
  }, [inView, run, reduce]);

  const shown = inView && reduce ? 2 : stage;
  const done = shown >= 2;
  const auction = done ? 50 : 76;
  const slots = done ? 23 : 24;

  return (
    <div ref={ref} className="rounded-xl bg-auc-elev p-5 sm:p-6">
      <div className="flex items-center justify-between gap-3">
        <p className="display text-base font-semibold">{t.how.demoTitle}</p>
        <button
          type="button"
          onClick={() => {
            setStage(0);
            setRun((r) => r + 1);
          }}
          className="rounded-md px-2.5 py-1 text-[13px] font-semibold text-auc-auction ring-1 ring-auc-input transition hover:bg-auc-raised"
        >
          ↻ {t.how.replay}
        </button>
      </div>
      <p className="mt-1 text-sm text-auc-muted">{t.how.demoCaption}</p>

      <div className="mt-5 flex flex-wrap items-center gap-3">
        <span
          className={cx(
            "display tnum rounded-lg bg-auc-gold px-3 py-2 text-xl font-bold text-auc-bg transition-all duration-500",
            shown >= 1 && "scale-95 opacity-70",
          )}
        >
          {n(27)} CR
        </span>
        <span className={cx("text-auc-subtle transition-opacity duration-500", shown >= 1 ? "opacity-100" : "opacity-0")}>→</span>
        <span
          className={cx(
            "tnum rounded-md bg-auc-auction/15 px-2.5 py-1.5 text-sm text-auc-auction ring-1 ring-auc-auction/40 transition-all duration-500",
            shown >= 1 ? "translate-x-0 opacity-100" : "-translate-x-2 opacity-0",
          )}
        >
          <b className="font-bold">{n(26)} CR</b> {t.how.demoFromAuction}
        </span>
        <span
          className={cx(
            "tnum rounded-md bg-auc-protect/15 px-2.5 py-1.5 text-sm text-auc-protect ring-1 ring-auc-protect/40 transition-all delay-150 duration-500",
            shown >= 1 ? "translate-x-0 opacity-100" : "-translate-x-2 opacity-0",
          )}
        >
          <b className="font-bold">{n(1)} CR</b> {t.how.demoFromSlot}
        </span>
      </div>

      <div className="mt-6">
        <BudgetBar size="md" spent={done ? 27 : 0} auction={auction} protectedCr={slots} />
      </div>

      <dl className="mt-5 grid grid-cols-3 gap-3 text-center">
        {[
          { l: t.how.auctionBudget, v: auction, c: "text-auc-auction" },
          { l: t.how.slots, v: slots, c: "text-auc-protect" },
          { l: t.how.maxBid, v: auction + 1, c: "text-auc-gold" },
        ].map((s) => (
          <div key={s.l} className="rounded-lg bg-auc-raised/60 px-2 py-3">
            <dt className="text-[13px] text-auc-subtle">{s.l}</dt>
            <dd className={cx("display mt-1 text-2xl font-bold", s.c)}>
              <Num value={s.v} />
            </dd>
          </div>
        ))}
      </dl>
    </div>
  );
}

function Formula() {
  const { t } = useI18n();
  return (
    <div className="flex flex-col rounded-xl bg-auc-brand p-5 ring-1 ring-auc-line sm:p-6">
      <p className="kicker text-auc-gold!">{t.how.formulaTitle}</p>
      <p className="display mt-3 text-2xl font-bold leading-snug sm:text-[1.7rem]">
        {t.how.formula.split("=")[0]}= <span className="text-auc-auction">B</span> <span className="text-auc-gold">+ 1</span>
      </p>
      <p className="mt-1 text-sm text-auc-muted">{t.how.formula}</p>
      <ul className="mt-5 space-y-1.5 text-sm">
        <li><b className="text-auc-auction">B</b> <span className="text-auc-muted">{t.how.legendB.slice(1)}</span></li>
        <li><b className="text-auc-protect">S</b> <span className="text-auc-muted">{t.how.legendS.slice(1)}</span></li>
        <li><b className="text-auc-gold">P</b> <span className="text-auc-muted">{t.how.legendP.slice(1)}</span></li>
      </ul>
      <div className="mt-auto pt-5">
        <p className="text-[13px] font-semibold uppercase tracking-wider text-auc-subtle">{t.how.after}</p>
        <ul className="mt-2 space-y-1 font-mono text-[13px] text-auc-body">
          <li>{t.how.afterB}</li>
          <li>{t.how.afterS}</li>
        </ul>
        <p className="mt-4 rounded-md bg-auc-gold/10 px-3 py-2 text-[13px] text-auc-gold ring-1 ring-auc-gold/30">{t.how.after24}</p>
      </div>
    </div>
  );
}

export function Rules() {
  const { t, n } = useI18n();
  return (
    <section id="rules" className="relative">
      <div className="mx-auto max-w-6xl px-4 py-20 sm:px-6 lg:py-28">
        <SectionHead kicker={t.budget.kicker} title={t.budget.title} lead={t.budget.lead} />
        <BudgetSplit />

        <SectionHead className="mt-24" kicker={t.how.kicker} title={t.how.title} />
        <ol className="relative mt-10 grid gap-4 md:grid-cols-3">
          <span aria-hidden className="absolute left-6 right-6 top-6 hidden h-px bg-auc-line md:block" />
          {t.how.steps.map((s, i) => (
            <Reveal key={i} delay={i * 120}>
              <li className="relative list-none">
                <span className="display tnum relative z-10 flex h-12 w-12 items-center justify-center rounded-full bg-auc-brand-2 text-lg font-bold text-auc-fg ring-4 ring-auc-bg">
                  {n(i + 1)}
                </span>
                <h3 className="display mt-4 text-lg font-semibold">{s.title}</h3>
                <p className="mt-2 text-sm text-auc-muted">{s.body}</p>
              </li>
            </Reveal>
          ))}
        </ol>

        <div className="mt-10 grid gap-4 lg:grid-cols-[1.5fr_1fr]">
          <Reveal>
            <SigningDemo />
          </Reveal>
          <Reveal delay={120} className="flex">
            <Formula />
          </Reveal>
        </div>
      </div>
    </section>
  );
}

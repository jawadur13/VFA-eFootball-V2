"use client";

import { useI18n } from "../i18n/context";
import { SCENARIOS, keptNames, type Scenario } from "../data/scenarios";
import { KEEP_CUTS, MIN_SQUAD, TOTAL_BUDGET } from "../lib/auction";
import { BudgetBar, Reveal, SectionHead, cx } from "./ui";

export function Scenarios({ onTry, disabled }: { onTry: (s: Scenario) => void; disabled: boolean }) {
  const { t, n } = useI18n();

  return (
    <section id="scenarios">
      <div className="mx-auto max-w-6xl px-4 py-20 sm:px-6 lg:py-28">
        <SectionHead kicker={t.scen.kicker} title={t.scen.title} lead={t.scen.lead} />

        <div className="mt-10 grid gap-4 md:grid-cols-2">
          {SCENARIOS.map((sc, i) => {
            const c = t.scen.items[sc.id];
            const e = sc.expect;
            const slots = Math.max(0, MIN_SQUAD - e.acquired);
            const rows = [
              { l: t.scen.spent, v: e.spent, cls: "text-auc-fg" },
              { l: t.scen.additional, v: e.additional, cls: "text-auc-auction" },
              { l: t.scen.reserved, v: e.reserved, cls: "text-auc-protect" },
              { l: t.scen.acquired, v: e.acquired, cls: "text-auc-fg", unitless: true },
              { l: t.scen.slots, v: slots, cls: "text-auc-fg", unitless: true },
              { l: t.scen.maxNext, v: e.maxBid, cls: "text-auc-gold" },
            ];
            return (
              <Reveal key={sc.id} delay={(i % 2) * 100} className="flex">
                <article className="flex w-full flex-col rounded-xl bg-auc-elev p-5 sm:p-6">
                  <header className="flex items-start gap-4">
                    <span className="display flex h-11 w-11 shrink-0 items-center justify-center rounded-lg bg-auc-brand-2 text-lg font-bold text-auc-gold">
                      {sc.id}
                    </span>
                    <div>
                      <h3 className="display text-lg font-semibold">{c.name}</h3>
                      <p className="mt-0.5 text-sm text-auc-muted">{c.desc}</p>
                    </div>
                  </header>

                  {sc.keep && (
                    <div className="mt-5">
                      <p className="mb-1.5 text-[13px] font-semibold uppercase tracking-wider text-auc-subtle">
                        {t.scen.keptBefore} · {sc.keep.mode === "retain" ? t.keep.keptTag : t.keep.directTag}
                      </p>
                      <ul className="flex flex-wrap gap-1.5">
                        {keptNames(sc.keep.mode, sc.keep.count).map((p, k) => (
                          <li key={p} className="tnum rounded-md bg-auc-keep/15 px-2 py-1 text-[13px] text-auc-body ring-1 ring-auc-keep/40">
                            {p.startsWith("#draft") ? t.keep.draftPick(n(k + 1)) : p} ·{" "}
                            <b className="text-auc-keep">−{n(KEEP_CUTS[k])} CR</b>
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}

                  {sc.buys.length > 0 && (
                    <div className="mt-5">
                      <p className="mb-1.5 text-[13px] font-semibold uppercase tracking-wider text-auc-subtle">{t.scen.purchases}</p>
                      <ul className="flex flex-wrap gap-1.5">
                        {sc.buys.map((b) => (
                          <li key={b.player} className="tnum rounded-md bg-auc-raised/70 px-2 py-1 text-[13px] text-auc-body">
                            {b.player} · <b className="text-auc-gold">{n(b.price)} CR</b>
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}

                  <div className="mt-5">
                    <BudgetBar
                      size="sm"
                      cut={TOTAL_BUDGET - e.budget}
                      spent={e.spent}
                      auction={e.additional}
                      protectedCr={e.reserved}
                    />
                    <p className="tnum mt-1 text-right text-[13px] text-auc-subtle">
                      {e.budget < TOTAL_BUDGET && (
                        <span className="mr-2 text-auc-keep">
                          {t.scen.startBudget} {n(e.budget)} CR ·
                        </span>
                      )}
                      {n(e.additional + e.reserved)} / {n(TOTAL_BUDGET)} CR
                    </p>
                  </div>

                  <dl className="mt-3 grid grid-cols-3 gap-x-3 gap-y-3">
                    {rows.map((r) => (
                      <div key={r.l}>
                        <dt className="text-[13px] leading-tight text-auc-subtle">{r.l}</dt>
                        <dd className={cx("display tnum mt-0.5 text-lg font-bold", r.cls)}>
                          {n(r.v)}
                          {!r.unitless && <span className="ml-1 text-[length:max(0.6em,13px)]">CR</span>}
                        </dd>
                      </div>
                    ))}
                  </dl>

                  <p className="mt-5 border-l-2 border-auc-auction/60 pl-3 text-sm text-auc-body">{c.explain}</p>

                  <div className="mt-auto pt-5">
                    <button
                      type="button"
                      disabled={disabled}
                      onClick={() => onTry(sc)}
                      className="w-full rounded-lg bg-auc-auction px-4 py-2.5 text-sm font-semibold text-auc-bg transition hover:brightness-110 active:translate-y-px disabled:cursor-wait disabled:opacity-50 sm:w-auto"
                    >
                      {t.scen.try} →
                    </button>
                  </div>
                </article>
              </Reveal>
            );
          })}
        </div>
      </div>
    </section>
  );
}

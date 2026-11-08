"use client";

import { useSyncExternalStore } from "react";
import { useI18n } from "../i18n/context";
import { MAX_KEPT, initialState, keptCost, maxBid, reserved } from "../lib/auction";
import { BudgetBar, CR, Reveal, SectionHead, cx } from "./ui";

/** Whole days from today (Dhaka) to the retention deadline. */
function daysToDeadline() {
  try {
    const today = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Dhaka" }).format(new Date());
    return Math.round((Date.UTC(2026, 10, 10) - Date.parse(`${today}T00:00:00Z`)) / 86_400_000);
  } catch {
    return null;
  }
}

/*
  The clock is read on the client only. The page is prerendered, and reading
  the time while rendering on the server would make it per-request; until
  mounted, `d` is null and the countdown pill simply is not shown.
*/
const noSubscribe = () => () => {};
const serverDays = () => null;

function Deadline() {
  const { t, n } = useI18n();
  const d = useSyncExternalStore(noSubscribe, daysToDeadline, serverDays);
  const status =
    d === null ? null : d > 1 ? t.keep.daysLeft(n(d)) : d === 1 ? t.keep.oneDay : d === 0 ? t.keep.today : t.keep.closed;
  return (
    <div className="flex flex-wrap items-center gap-x-4 gap-y-1 rounded-xl bg-auc-brand px-5 py-4 ring-1 ring-auc-gold/40">
      <span className="text-[13px] font-semibold uppercase tracking-wider text-auc-subtle">{t.keep.deadlineLabel}</span>
      <span className="display text-xl font-bold text-auc-gold">{t.keep.deadline}</span>
      {status && (
        <span
          className={cx(
            "rounded-full px-2.5 py-0.5 text-[13px] font-semibold",
            d !== null && d < 0 ? "bg-auc-raised text-auc-subtle" : "bg-auc-gold text-auc-bg",
          )}
        >
          {status}
        </span>
      )}
    </div>
  );
}

function RuleCard({ kind }: { kind: "retain" | "direct" }) {
  const { t, n } = useI18n();
  const c = t.keep[kind];
  return (
    <article className="flex h-full flex-col rounded-xl border-t-[3px] border-auc-keep bg-auc-elev p-5 sm:p-6">
      <p className="text-[13px] font-semibold uppercase tracking-wider text-auc-keep">{c.tag}</p>
      <h3 className="display mt-1 text-2xl font-bold">{c.title}</h3>
      <p className="mt-0.5 text-sm text-auc-muted">{c.who}</p>
      <ul className="mt-4 space-y-2.5">
        {c.points.map((p, i) => (
          <li key={i} className="flex gap-3 text-sm text-auc-body">
            <span className="display tnum mt-px w-4 shrink-0 text-[13px] font-bold text-auc-keep">{n(i + 1)}</span>
            <span>{p}</span>
          </li>
        ))}
      </ul>
      <div className="mt-auto flex gap-2 pt-5">
        {[6, 12].map((cut, i) => (
          <span key={cut} className="tnum rounded-md bg-auc-keep/15 px-2.5 py-1.5 text-sm text-auc-keep ring-1 ring-auc-keep/40">
            {n(i + 1)} → <b>−{n(cut)} CR</b>
          </span>
        ))}
      </div>
    </article>
  );
}

function BudgetTable() {
  const { t, n } = useI18n();
  const rows = Array.from({ length: MAX_KEPT + 1 }, (_, k) => {
    const s = initialState(Array.from({ length: k }, (_, i) => `p${i}`));
    return { k, s, cut: keptCost(s), budget: s.budget, prot: reserved(s), auction: s.additional, max: maxBid(s) };
  });
  return (
    <div className="rounded-xl bg-auc-elev p-5 sm:p-6">
      <h3 className="display text-base font-semibold">{t.keep.tableTitle}</h3>
      <div className="mt-4 space-y-4">
        {rows.map((r) => (
          <div key={r.k}>
            <div className="mb-1.5 flex items-baseline justify-between gap-3 text-sm">
              <span className="font-medium text-auc-fg">
                {t.keep.cols[0]}: <b className="display text-base">{n(r.k)}</b>
              </span>
              <span className="display tnum font-bold text-auc-fg">
                {n(r.budget)}
                <CR />
              </span>
            </div>
            <BudgetBar size="md" cut={r.cut} spent={0} auction={r.auction} protectedCr={r.prot} />
          </div>
        ))}
      </div>

      <div className="mt-5 overflow-x-auto">
        <table className="w-full min-w-[30rem] text-left text-sm">
          <thead className="text-[13px] uppercase tracking-wider text-auc-subtle">
            <tr>
              {t.keep.cols.map((c, i) => (
                <th key={c} scope="col" className={cx("py-2 pr-3 font-semibold", i > 0 && "text-right")}>
                  {c}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="tnum">
            {rows.map((r) => (
              <tr key={r.k} className="border-t border-auc-line/60">
                <td className="display py-2.5 pr-3 font-bold text-auc-fg">{n(r.k)}</td>
                <td className="py-2.5 pr-3 text-right text-auc-keep">{r.cut ? `−${n(r.cut)}` : n(0)}</td>
                <td className="py-2.5 pr-3 text-right font-semibold text-auc-fg">{n(r.budget)}</td>
                <td className="py-2.5 pr-3 text-right text-auc-protect">{n(r.prot)}</td>
                <td className="py-2.5 pr-3 text-right text-auc-auction">{n(r.auction)}</td>
                <td className="py-2.5 text-right font-bold text-auc-gold">{n(r.max)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="mt-4 text-sm text-auc-muted">{t.keep.note}</p>
    </div>
  );
}

export function Retention() {
  const { t, n } = useI18n();
  return (
    <section id="retention" className="border-t border-auc-line/60">
      <div className="mx-auto max-w-6xl px-4 py-20 sm:px-6 lg:py-28">
        <SectionHead kicker={t.keep.kicker} title={t.keep.title} lead={t.keep.lead} />
        <Reveal className="mt-8">
          <Deadline />
        </Reveal>
        <div className="mt-4 grid gap-4 md:grid-cols-2">
          <Reveal className="h-full">
            <RuleCard kind="retain" />
          </Reveal>
          <Reveal delay={100} className="h-full">
            <RuleCard kind="direct" />
          </Reveal>
        </div>
        <div className="mt-4 grid gap-4 lg:grid-cols-[1.6fr_1fr]">
          <Reveal className="min-w-0">
            <BudgetTable />
          </Reveal>
          <Reveal delay={100}>
            <aside className="rounded-xl border-l-4 border-auc-gold bg-auc-brand px-5 py-5 ring-1 ring-auc-line">
              <p className="display tnum text-4xl font-extrabold text-auc-gold">
                {n(6)} → {n(12)}
                <CR />
              </p>
              <p className="mt-3 text-sm text-auc-body">{t.keep.tip}</p>
            </aside>
          </Reveal>
        </div>
      </div>
    </section>
  );
}

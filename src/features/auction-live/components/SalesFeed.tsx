"use client";
import { useId, useState } from "react";
import { ClubBadge } from "@/components/public/team-crest";
import { formatCR } from "../lib/engine";
import type { Snapshot } from "../lib/snapshot";
import { digits, fill, L, type Lang } from "../lib/i18n";
import { salesFeed, salesStats } from "../lib/squads";

const LATEST = 8;

/**
 * "Sold so far": how the auction is going (players sold and unsold, money spent, the top
 * price), then every sale, the latest first. The latest few show; the rest open on request,
 * so the column does not grow by a row with every sale.
 */
export function SalesFeed({ snap, lang }: { snap: Snapshot; lang: Lang }) {
  const t = L[lang];
  const id = useId();
  const [all, setAll] = useState(false);
  const n = (v: number) => digits(String(v), lang);
  const cr = (tenths: number) => digits(formatCR(tenths), lang);
  const sales = salesFeed(snap);
  const st = salesStats(snap);
  const club = (tid: string | null) => snap.clubs.find((c) => c.team_id === tid);
  const shown = all ? sales : sales.slice(0, LATEST);
  return (
    <section aria-labelledby={id} className="flex min-w-0 flex-col gap-2 rounded-xl bg-bg-elev p-4 shadow-e1">
      <h3 id={id} className="text-subtitle font-display text-fg">{t.soldSoFar}</h3>
      {sales.length === 0 ? (
        <p className="text-small text-fg-muted">{t.noSales}</p>
      ) : (
        <>
          <p className="text-small text-fg-muted tabular-nums">
            {[fill(t.statSold, { n: n(st.sold) }), st.unsold > 0 ? fill(t.statUnsold, { n: n(st.unsold) }) : null,
              fill(t.statSpent, { amount: cr(st.spentTenths) })].filter(Boolean).join(" · ")}
          </p>
          {st.top ? (
            <p className="text-small text-gold">
              {fill(t.topPrice, { player: st.top.player_name ?? "", amount: cr(st.top.sold_price_tenths ?? 0), club: club(st.top.sold_team_id)?.name ?? "" })}
            </p>
          ) : null}
          <ol className="flex flex-col divide-y divide-border/50 text-small">
            {shown.map((l) => {
              const c = club(l.sold_team_id);
              return (
                <li key={l.id} className="flex min-h-11 min-w-0 items-center gap-2 py-1.5">
                  <span className="w-7 shrink-0 text-fg-subtle">{l.position}</span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-fg">{l.player_name}</span>
                    <span className="flex min-w-0 items-center gap-1.5 text-fg-muted">
                      {c ? <ClubBadge name={c.name} logoUrl={c.logo_url} size={20} className="shrink-0" /> : null}
                      <span className="truncate">{c?.name}</span>
                    </span>
                  </span>
                  <span className="shrink-0 tabular-nums text-gold">{cr(l.sold_price_tenths ?? 0)} CR</span>
                </li>
              );
            })}
          </ol>
          {sales.length > LATEST ? (
            <button type="button" aria-expanded={all} onClick={() => setAll((v) => !v)}
              className="min-h-11 w-fit rounded-md border border-border px-4 text-small text-fg">
              {all ? t.showFewerSales : fill(t.showAllSales, { n: n(sales.length) })}
            </button>
          ) : null}
        </>
      )}
    </section>
  );
}

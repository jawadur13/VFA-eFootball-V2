import { Check } from "lucide-react";
import { ClubBadge } from "@/components/public/team-crest";
import { formatCR } from "../lib/engine";
import type { ClubRow } from "../lib/snapshot";
import { digits, fill, L, type Lang } from "../lib/i18n";
import { SPONSOR, sponsorShown } from "@/lib/sponsor";
import { CashlyMark } from "@/components/sponsor/cashly-mark";
import { mineFirst } from "../lib/pool";
import { PartnerLink } from "@/components/sponsor/partner";
import { useMyClub } from "@/lib/use-my-club";

/** The signed-in manager's row: a 3px accent edge on its first cell, painted (a border would widen the column). */
const OWN_EDGE = "bg-linear-to-r from-accent-blue to-accent-blue bg-size-[3px_100%] bg-no-repeat";

/**
 * `onOpen` makes each row open that club's squad (the whole row is the button's hit area).
 * `mine` puts the manager's own club first. The signed-in manager's club is also picked
 * out on the public views (accent edge, light wash, sr-only "Your club"), found in the
 * browser after the table is drawn, so it is never reordered there: that would move rows.
 */
export function ClubTable({ clubs, highlight, lang, mine, onOpen }: {
  clubs: ClubRow[]; highlight?: string; lang: Lang; mine?: string; onOpen?: (teamId: string, opener: HTMLElement) => void;
}) {
  const t = L[lang];
  const rows = mineFirst(clubs, mine);
  const myClub = useMyClub();
  const own = mine ?? myClub?.id;
  const n = (v: string) => digits(v, lang);
  const partner = sponsorShown("clubTable");
  return (
    <div className="overflow-x-auto rounded-xl bg-bg-elev shadow-e1">
      <table className="w-full text-small">
        <caption className="sr-only">{t.clubs}</caption>
        <thead className="text-fg-subtle"><tr>
          <th scope="col" className="px-4 py-2 text-left">{t.clubs}</th><th scope="col" className="px-2 text-right">
            {/* From sm only: at 360 the mark would widen the column, so a phone has it in the legend line alone. */}
            {partner ? <CashlyMark className="mr-1 hidden size-3.5 align-[-2px] sm:inline-block" /> : null}{t.money}
          </th>
          <th scope="col" className="px-2 text-right">{t.maxBid}</th><th scope="col" className="px-2 text-right">{t.squad}</th><th scope="col" className="px-4 text-right">{t.gk}</th>
        </tr></thead>
        <tbody>{rows.map((c) => (
          // A tap anywhere on the row opens the squad: the row's click is delegated to the button in its first
          // cell, which is what a keyboard or screen reader uses (its own Enter/Space click bubbles up here once).
          // No positioned <tr> and no overlay, which old iOS Safari does not lay out.
          <tr key={c.team_id}
            onClick={onOpen ? (e) => { const b = e.currentTarget.querySelector("button"); if (b) onOpen(c.team_id, b); } : undefined}
            className={`border-t border-border tabular-nums ${c.team_id === highlight ? "bg-bg-hover" : c.team_id === own ? "bg-accent-blue/10" : onOpen ? "hover:bg-bg-hover/50" : ""} ${onOpen ? "cursor-pointer" : ""}`}>
            <td className={`px-4 py-2 font-medium text-fg ${c.team_id === own ? OWN_EDGE : ""}`}>
              {onOpen ? (
                <button type="button" aria-haspopup="dialog" aria-label={fill(t.openSquad, { club: c.name })}
                  className="flex min-w-0 items-center gap-2 rounded-sm text-left pointer-coarse:min-h-11">
                  <ClubBadge name={c.name} logoUrl={c.logo_url} size={20} className="shrink-0" /><span className="min-w-0 break-words">{c.name}</span>
                </button>
              ) : (
                <span className="flex min-w-0 items-center gap-2"><ClubBadge name={c.name} logoUrl={c.logo_url} size={20} className="shrink-0" /><span className="min-w-0 break-words">{c.name}</span></span>
              )}
              {c.team_id === own ? <span className="sr-only"> — {t.yourClub}</span> : null}
            </td>
            <td className="px-2 text-right">{n(formatCR(c.start_tenths - c.spent_tenths))}</td>
            <td className="px-2 text-right text-gold">{n(formatCR(c.max_bid_tenths))}</td>
            <td className="px-2 text-right">{n(`${c.signed}/24`)}</td>
            <td className="px-4 text-right">
              {c.gk_needed > 0 ? (
                <span className="inline-flex items-center rounded-full bg-warning/15 px-2 py-0.5 text-warning" title={t.gkNeeded}>
                  {n(`${c.gk}/2`)}<span className="sr-only"> — {t.gkNeeded}</span>
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 rounded-full bg-success/15 px-2 py-0.5 text-success">
                  {n(String(c.gk))}<Check aria-hidden className="size-3.5" /><span className="sr-only"> — {t.gkDone}</span>
                </span>
              )}
            </td>
          </tr>))}
        </tbody>
      </table>
      <p className="px-4 pb-3 text-small text-fg-subtle">{t.legend}{onOpen ? <><br />{t.squadHint}</> : null}</p>
      {partner ? (
        <PartnerLink
          newTab={t.newTab}
          className="mx-4 mb-3 flex w-fit items-center gap-1.5 rounded-md text-small text-fg-subtle transition-colors hover:text-fg"
        >
          <CashlyMark className="size-4" />
          {fill(t.partnerLegend, { name: SPONSOR.name })}
        </PartnerLink>
      ) : null}
    </div>
  );
}

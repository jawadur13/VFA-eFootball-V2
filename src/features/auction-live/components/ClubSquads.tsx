"use client";
import { useEffect, useRef, useState } from "react";
import { Check } from "lucide-react";
import { ClubBadge } from "@/components/public/team-crest";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { formatCR } from "../lib/engine";
import type { Snapshot } from "../lib/snapshot";
import { digits, fill, L, type Lang } from "../lib/i18n";
import { squadSummary } from "../lib/squads";
import type { ClubRow, LotRow } from "../lib/snapshot";
import { ChipGroup } from "@/components/ui/toggle-chip";
import { ClubTable } from "./ClubTable";

type View = "clubs" | "squads";
const POSITIONS = ["GK", "DF", "MF", "FW"] as const;

/** A club's numbers in one line: squad /24, GK /2, money left, spent. */
function ClubLine({ club, spent, lang }: { club: ClubRow; spent: number; lang: Lang }) {
  const t = L[lang];
  const n = (v: string) => digits(v, lang);
  return (
    <span className="tabular-nums">
      {t.squad} {n(`${club.signed}/24`)} · {t.gk} {n(`${club.gk}/2`)} · {t.money} {n(formatCR(club.start_tenths - club.spent_tenths))} CR · {t.spent} {n(formatCR(spent))} CR
    </span>
  );
}

/** One squad's players: position, name, then "Kept" or the price. */
function SquadList({ players, lang, dense = false }: { players: LotRow[]; lang: Lang; dense?: boolean }) {
  const t = L[lang];
  const n = (v: string) => digits(v, lang);
  return (
    <ol className="flex flex-col text-small">
      {players.map((l) => (
        <li key={l.id} className={`flex items-center justify-between gap-3 border-b border-border/50 last:border-b-0 ${dense ? "min-h-8 py-1" : "min-h-11 py-1.5"}`}>
          <span className="flex min-w-0 items-baseline gap-2">
            <span className="w-7 shrink-0 text-fg-subtle">{l.position}</span>
            <span className="min-w-0 break-words text-fg">{l.player_name}</span>
          </span>
          <span className="shrink-0 tabular-nums">
            {l.status === "kept"
              ? <span className="inline-flex items-center gap-1 text-fg-muted"><Check aria-hidden className="size-3.5" />{t.keptTag}</span>
              : <span className="text-gold">{n(formatCR(l.sold_price_tenths ?? 0))} CR</span>}
          </span>
        </li>
      ))}
    </ol>
  );
}

/**
 * Every club's squad side by side: one card per club, its numbers and its players.
 * As many cards to a row as the column fits (16rem each): one on a phone, more on wider screens.
 */
function AllSquads({ snap, lang, mine }: { snap: Snapshot; lang: Lang; mine?: string }) {
  const t = L[lang];
  const n = (v: number) => digits(String(v), lang);
  const clubs = mine ? [...snap.clubs].sort((a, b) => Number(b.team_id === mine) - Number(a.team_id === mine)) : snap.clubs;
  return (
    <ul className="grid grid-cols-[repeat(auto-fill,minmax(min(100%,16rem),1fr))] gap-3">
      {clubs.map((c) => {
        const sq = squadSummary(snap, c.team_id);
        return (
          <li key={c.team_id} className={`flex min-w-0 flex-col gap-2 rounded-xl bg-bg-elev p-4 shadow-e1 ${c.team_id === mine ? "ring-1 ring-accent-blue/60" : ""}`}>
            <h4 className="flex min-w-0 items-center gap-2 font-medium text-fg">
              <span aria-hidden className="shrink-0"><ClubBadge name={c.name} logoUrl={c.logo_url} size={28} /></span>
              <span className="min-w-0 break-words">{c.name}</span>
              {c.team_id === mine ? <span className="ml-auto shrink-0 text-small text-accent-blue">{t.yourClub}</span> : null}
            </h4>
            <p className="text-small text-fg-muted"><ClubLine club={c} spent={sq.spentTenths} lang={lang} /></p>
            <p className="text-small text-fg-subtle tabular-nums">{POSITIONS.map((p) => `${p} ${n(sq.byPosition[p])}`).join(" · ")}</p>
            {sq.players.length === 0 ? <p className="text-small text-fg-muted">{t.noSquad}</p> : <SquadList players={sq.players} lang={lang} dense />}
          </li>
        );
      })}
    </ul>
  );
}

/*
 * A bottom sheet on a phone; from lg the same dialog is a panel down the right edge
 * (the sheet's drag handle hidden, sliding in from the side instead of from below).
 */
const PANEL = [
  "lg:inset-y-0 lg:left-auto lg:right-0 lg:mx-0 lg:h-dvh lg:max-h-none lg:max-w-md",
  "lg:rounded-none lg:rounded-l-[var(--radius-sheet,20px)] lg:border-b lg:border-r-0",
  "lg:data-[state=open]:slide-in-from-bottom-0 lg:data-[state=open]:slide-in-from-right",
  "lg:data-[state=closed]:slide-out-to-bottom-0 lg:data-[state=closed]:slide-out-to-right",
  "lg:[&>[data-slot=sheet-handle]]:hidden lg:pt-3",
].join(" ");

/**
 * The clubs table with a squad for every club: tap a row to see who the club kept and
 * bought, at what price, with GK n/2 and squad n/24. Everything comes from the live
 * snapshot, so it updates as players sell. `mine` puts the manager's club first.
 *
 * "Clubs | All squads" switches the card to every squad side by side, for everyone
 * (and the projector). A link to #squads opens on that view.
 */
export function ClubSquads({ snap, lang, highlight, mine }: { snap: Snapshot; lang: Lang; highlight?: string; mine?: string }) {
  const t = L[lang];
  const n = (v: string) => digits(v, lang);
  const [open, setOpen] = useState(false);
  // Kept after closing, so the sheet keeps its content while it slides away.
  const [teamId, setTeamId] = useState<string | null>(null);
  // The row's button that opened it: focus goes back there on close (there is no Radix trigger).
  const opener = useRef<HTMLElement | null>(null);
  const club = snap.clubs.find((c) => c.team_id === teamId);
  const sq = teamId ? squadSummary(snap, teamId) : null;
  const [view, setView] = useState<View>("clubs");
  // A link to #squads opens on every squad (read after mount, so the first paint matches the server).
  useEffect(() => {
    const fromHash = () => { if (window.location.hash === "#squads") setView("squads"); };
    fromHash();
    window.addEventListener("hashchange", fromHash);
    return () => window.removeEventListener("hashchange", fromHash);
  }, []);

  return (
    <div id="squads" className="flex min-w-0 scroll-mt-20 flex-col gap-3">
      <ChipGroup<View>
        label={t.squadsView} value={view} onChange={(v) => setView(v ?? "clubs")}
        options={[{ value: "clubs", label: t.clubsView }, { value: "squads", label: t.allSquads }]}
      />
      {view === "squads" ? <AllSquads snap={snap} lang={lang} mine={mine} /> : (
        <ClubTable clubs={snap.clubs} highlight={highlight} lang={lang} mine={mine}
          onOpen={(id, el) => { opener.current = el; setTeamId(id); setOpen(true); }} />
      )}
      <Sheet open={open && !!club} onOpenChange={setOpen}>
        <SheetContent className={PANEL} lang={lang}
          onCloseAutoFocus={(e) => { if (opener.current?.isConnected) { e.preventDefault(); opener.current.focus(); } }}>
          {club ? (
            <>
              <SheetHeader>
                <SheetTitle className="flex min-w-0 items-center gap-2">
                  <span aria-hidden className="shrink-0"><ClubBadge name={club.name} logoUrl={club.logo_url} size={28} /></span>
                  <span className="min-w-0 break-words">{fill(t.squadTitle, { club: club.name })}</span>
                </SheetTitle>
                <SheetDescription className="flex flex-col gap-0.5 text-small">
                  <ClubLine club={club} spent={sq?.spentTenths ?? 0} lang={lang} />
                  <span className="tabular-nums">
                    {t.maxBid} {n(formatCR(club.max_bid_tenths))} CR · {t.placesLeft} {n(String(club.open_slots))}
                  </span>
                  {sq ? <span className="tabular-nums">{t.byPosition}: {POSITIONS.map((p) => `${p} ${n(String(sq.byPosition[p]))}`).join(" · ")}</span> : null}
                  {club.gk_needed > 0 ? <span className="text-warning">{fill(t.gkStill, { n: n(String(club.gk_needed)) })}</span> : null}
                </SheetDescription>
              </SheetHeader>
              {!sq || sq.players.length === 0 ? (
                <p className="pb-4 text-body text-fg-muted">{t.noSquad}</p>
              ) : (
                <div className="pb-4"><SquadList players={sq.players} lang={lang} /></div>
              )}
            </>
          ) : null}
        </SheetContent>
      </Sheet>
    </div>
  );
}

"use client";
import { useRef, useState } from "react";
import { Check } from "lucide-react";
import { ClubBadge } from "@/components/public/team-crest";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { formatCR } from "../lib/engine";
import type { Snapshot } from "../lib/snapshot";
import { digits, fill, L, type Lang } from "../lib/i18n";
import { squadOf } from "../lib/pool";
import { ClubTable } from "./ClubTable";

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
  const squad = teamId ? squadOf(snap, teamId) : [];

  return (
    <>
      <ClubTable clubs={snap.clubs} highlight={highlight} lang={lang} mine={mine}
        onOpen={(id, el) => { opener.current = el; setTeamId(id); setOpen(true); }} />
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
                <SheetDescription className="text-small tabular-nums">
                  {t.squad} {n(`${club.signed}/24`)} · {t.gk} {n(`${club.gk}/2`)} · {t.money} {n(formatCR(club.start_tenths - club.spent_tenths))} CR
                </SheetDescription>
              </SheetHeader>
              {squad.length === 0 ? (
                <p className="pb-4 text-body text-fg-muted">{t.noSquad}</p>
              ) : (
                <ol className="flex flex-col pb-4 text-small">
                  {squad.map((l) => (
                    <li key={l.id} className="flex min-h-11 items-center justify-between gap-3 border-b border-border/50 py-1.5 last:border-b-0">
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
              )}
            </>
          ) : null}
        </SheetContent>
      </Sheet>
    </>
  );
}

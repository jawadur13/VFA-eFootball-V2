"use client";
import { useId } from "react";
import { Star } from "lucide-react";
import type { Snapshot } from "../lib/snapshot";
import { digits, L, type Lang } from "../lib/i18n";
import { nextUp } from "../lib/pool";
import { useShortlist } from "../client/use-shortlist";

/**
 * The next few players to come up (a forecast from the queue; the admin can still pick out
 * of order). `row`: one line that scrolls sideways, for a phone. `list`: a column, for the
 * side of a wide layout and the projector. Its height does not depend on the players, and the
 * end-of-queue line keeps it, so a sale never shifts what is below.
 * Only while the auction runs (live or paused).
 */
export function NextUp({ snap, lang, layout, className }: {
  snap: Snapshot; lang: Lang; layout: "row" | "list";
  /** On a wrapper, so a caller's `hidden lg:block` never fights the section's own display. */
  className?: string;
}) {
  const t = L[lang];
  const id = useId();
  const [starred] = useShortlist(snap.auction.id, snap.auction.status);
  if (snap.auction.status !== "live" && snap.auction.status !== "paused") return null;
  const lots = nextUp(snap, 5);
  const row = layout === "row";
  const category = (cid: string | null | undefined) => snap.categories.find((c) => c.id === cid)?.name;

  return (
    <div className={`min-w-0 ${className ?? ""}`}>
    <section aria-labelledby={id} className="flex min-w-0 flex-col gap-2 rounded-xl bg-bg-elev p-4 shadow-e1">
      <h3 id={id} className="text-subtitle font-display text-fg">{t.nextUp}</h3>
      {lots.length === 0 ? (
        <p className={`flex items-center text-small text-fg-muted ${row ? "min-h-14" : ""}`}>{t.queueEmpty}</p>
      ) : (
        <ol
          // A sideways row is a scroll container, so it takes focus for keyboard scrolling.
          tabIndex={row ? 0 : undefined} aria-labelledby={row ? id : undefined}
          className={row
            ? "-mx-4 flex snap-x gap-2 overflow-x-auto px-4 pb-1 no-scrollbar"
            : "flex flex-col divide-y divide-border/50 text-small"}
        >
          {lots.map((l, i) => {
            const on = starred.includes(l.player_id);
            const cat = category(l.category_id);
            return (
              <li key={l.id} className={row
                ? "flex min-h-14 w-40 shrink-0 snap-start flex-col justify-center rounded-lg bg-bg-hover px-3 py-1.5 text-small"
                : "flex min-h-11 min-w-0 items-center gap-2 py-1.5"}>
                <span className={`flex min-w-0 items-center gap-1.5 ${row ? "" : "flex-1"}`}>
                  <span aria-hidden className="shrink-0 text-fg-subtle tabular-nums">{digits(String(i + 1), lang)}.</span>
                  <span className="min-w-0 truncate font-medium text-fg">{l.player_name}</span>
                  {on ? <><Star aria-hidden className="size-3.5 shrink-0 fill-current text-gold" /><span className="sr-only">({t.onShortlist})</span></> : null}
                </span>
                <span className={`truncate text-fg-muted ${row ? "" : "min-w-0 max-w-[45%] text-right"}`}>
                  {l.position}{cat ? ` · ${cat}` : ""}
                </span>
              </li>
            );
          })}
        </ol>
      )}
    </section>
    </div>
  );
}

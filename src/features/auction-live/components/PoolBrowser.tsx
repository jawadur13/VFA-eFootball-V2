"use client";
import { memo, useDeferredValue, useMemo, useRef, useState } from "react";
import { ChevronDown, RotateCcw, Star, Trophy } from "lucide-react";
import type { Position } from "../lib/engine";
import type { LotRow, Snapshot } from "../lib/snapshot";
import { digits, fill, L, type Lang } from "../lib/i18n";
import { lotLine } from "../lib/line";
import { aheadOf, inStatus, matchesPlayer, shortlistLots, type StatusFilter } from "../lib/pool";
import { usePrevSeasonStats } from "../client/prev-stats";
import { useShortlist, useShortlistStatus } from "../client/use-shortlist";
import { usePoolFilters } from "../client/use-pool-filters";
import { anyPoolFilter } from "../lib/pool-filters";
import { ChipGroup } from "@/components/ui/toggle-chip";
import { useMyClub } from "@/lib/use-my-club";
import {
  goalkeeperGap, inShortlistFilter, positionCoverage, shortlistTally, type ShortlistFilter,
} from "../lib/shortlist-insights";
import { NoPoolMatch, PoolSearch } from "./PoolSearch";

const POSITIONS: Position[] = ["GK", "DF", "MF", "FW"];
const OTHER = "__other__";
type View = "pool" | "shortlist";
type Stat = { goals: number; assists: number };

/**
 * Whether the shortlist shows the selling order ("comes up in about N") while the
 * auction is still in setup. Off: before Start the pool is listed by name only, as
 * the order is the admin's to reveal one player at a time (and can still be
 * reshuffled). From Start the order is forecast from the queue.
 */
const REVEAL_ORDER_IN_SETUP = false;

/** The ★ toggle: 44 px, a pressed state, and the player's name in its label. */
export function StarButton({ name, on, onToggle, lang }: { name: string; on: boolean; onToggle: () => void; lang: Lang }) {
  return (
    <button
      type="button" aria-pressed={on} onClick={onToggle} aria-label={fill(L[lang].star, { name })}
      className={`-ml-2 grid size-11 shrink-0 place-items-center rounded-md transition-colors hover:bg-bg-hover motion-reduce:transition-none ${on ? "text-gold" : "text-fg-subtle hover:text-fg"}`}
    >
      <Star aria-hidden className={`size-5 ${on ? "fill-current" : ""}`} />
    </button>
  );
}

/**
 * One pool row. Memoised: during bidding only the player on sale changes, so the
 * other few hundred rows skip re-rendering on every bid.
 */
const PoolRow = memo(function PoolRow({ lot, line, on, onToggle, stat, lang, failed = false }: {
  lot: LotRow; line: string | null; on: boolean; onToggle: (playerId: string) => void; stat: Stat | undefined; lang: Lang;
  /** This row's last ★ change did not save (a manager's account list). Shown here; the pool's status line announces it. */
  failed?: boolean;
}) {
  const t = L[lang];
  const n = (v: number) => digits(String(v), lang);
  const name = lot.player_name ?? "";
  return (
    <li className="flex min-w-0 items-center gap-2 border-b border-border/50 py-0.5">
      <StarButton name={name} on={on} onToggle={() => onToggle(lot.player_id)} lang={lang} />
      <span className="flex min-w-0 flex-1 flex-col">
        <span className="truncate text-fg">{name}</span>
        {/* Wraps rather than truncates: "Comes up in about 6 players" is the point of the row. */}
        {line ? <span className={`break-words ${lot.status === "live" ? "font-medium text-gold" : "text-fg-muted"}`}>{line}</span> : null}
        {failed ? <span aria-hidden className="break-words font-medium text-danger">{t.notSaved}</span> : null}
      </span>
      <span className={`flex min-w-0 flex-col items-end text-right text-fg-subtle ${line ? "max-w-[42%]" : "max-w-[50%]"}`}>
        <span className="max-w-full truncate">{lot.position} · {lot.prev_club_name ? `${t.was} ${lot.prev_club_name}` : t.didntPlay}</span>
        {/* Always two lines, so rows keep their height when last season's stats arrive. */}
        <span className="tabular-nums" aria-hidden={stat ? undefined : true}>{stat ? `G ${n(stat.goals)} · A ${n(stat.assists)}` : " "}</span>
      </span>
    </li>
  );
});

/**
 * What the shortlist adds up to: where its players went (the tally, with "to your club"
 * for a manager), the players still to buy by position, a goalkeeper hint, and after the
 * auction a recap. All from the snapshot; nothing here reads or writes.
 */
function ShortlistInsights({ snap, starred, lang }: { snap: Snapshot; starred: readonly string[]; lang: Lang }) {
  const t = L[lang];
  const n = (v: number) => digits(String(v), lang);
  const club = useMyClub();
  const mine = club ? snap.clubs.find((c) => c.team_id === club.id) : undefined;
  const as = snap.auction.status;
  const over = as === "finished" || as === "confirmed";
  const tally = shortlistTally(snap, starred, mine?.team_id);
  if (tally.total === 0) return null;
  const cover = positionCoverage(snap, starred);
  const gap = goalkeeperGap(snap, starred, mine ? mine.gk_needed : null);
  const parts = [
    !over && tally.toCome + tally.onSale > 0 ? fill(t.tallyToCome, { n: n(tally.toCome + tally.onSale) }) : null,
    tally.sold > 0 ? fill(t.tallySold, { n: n(tally.sold) }) + (mine && tally.toMe > 0 ? ` (${fill(t.tallyToMe, { n: n(tally.toMe) })})` : "") : null,
    tally.unsold > 0 ? fill(t.tallyUnsold, { n: n(tally.unsold) }) : null,
    tally.kept > 0 ? fill(t.tallyKept, { n: n(tally.kept) }) : null,
  ].filter(Boolean);
  return (
    <div className="flex flex-col gap-2">
      {over ? (
        <div className="flex items-start gap-3 rounded-xl border border-gold/40 bg-bg-elev p-4 shadow-e1">
          <Trophy aria-hidden className="mt-0.5 size-5 shrink-0 text-gold" />
          <div className="flex min-w-0 flex-col gap-1">
            <p className="text-body font-medium text-fg">{t.recapTitle}</p>
            <p className="text-body text-fg-muted">
              {mine ? fill(t.recapMine, { n: n(tally.toMe), m: n(tally.total) }) : fill(t.recapAll, { m: n(tally.total) })}
            </p>
            {parts.length > 0 ? <p className="text-small text-fg-subtle">{parts.join(" · ")}</p> : null}
          </div>
        </div>
      ) : (
        <>
          {/* In setup every starred player is still to come, so the tally waits for Start. */}
          {as !== "setup" && parts.length > 0 ? <p className="text-small text-fg-muted">{parts.join(" · ")}</p> : null}
          <p className="flex flex-wrap items-center gap-x-3 gap-y-1 text-small text-fg-muted">
            <span className="text-fg-subtle">{t.stillToBuy}:</span>
            {POSITIONS.map((p) => (
              <span key={p} className={`tabular-nums ${cover[p] === 0 ? "text-fg-subtle" : "text-fg"}`}>{p} {n(cover[p])}</span>
            ))}
          </p>
          {gap > 0 ? (
            <p className="text-small text-warning">
              {mine ? fill(t.gkGapClub, { n: n(mine.gk_needed), m: n(cover.GK) }) : fill(t.gkGapAny, { m: n(cover.GK) })}
            </p>
          ) : null}
        </>
      )}
    </div>
  );
}

const LIST = "grid gap-x-6 rounded-xl bg-bg-elev px-4 py-2 text-small shadow-e1 sm:grid-cols-2 lg:grid-cols-3";

/**
 * The player pool: search, category and position chips, a ★ on every player and
 * "My shortlist" (a visitor's on this device; a signed-in manager's in their account). In setup the pool is the players still to be
 * sold, by name. Once the auction runs it is everyone, kept and withdrawn players
 * included and labelled, with All / Unsold / Sold chips and where each one ended up.
 *
 * `collapsePool` (the manager's live view while the auction runs) starts the long list folded
 * behind a "Show the pool (n)" toggle, so the player and the bid bar stay in reach; the
 * shortlist stays on show above it.
 */
export function PoolBrowser({ snap, lang, collapsePool = false }: { snap: Snapshot; lang: Lang; collapsePool?: boolean }) {
  const t = L[lang];
  const fmt = (v: number) => digits(String(v), lang);
  const setup = snap.auction.status === "setup";
  const [view, setView] = useState<View>("pool");
  // The chips are remembered on this device (never the search): null = all; OTHER = players with no category.
  const catIds = useMemo(() => [...snap.categories.map((c) => c.id), OTHER], [snap.categories]);
  const [chips, setChips, resetChips] = usePoolFilters(snap.auction.id, { categories: catIds, statusAllowed: !setup });
  const { pos, cat, status } = chips;
  // "Filters restored" until the visitor touches a chip on this visit.
  const [touched, setTouched] = useState(false);
  const setPos = (v: Position | null) => { setTouched(true); setChips({ pos: v }); };
  const setCat = (v: string | null) => { setTouched(true); setChips({ cat: v }); };
  const setStatus = (v: StatusFilter | null) => { setTouched(true); setChips({ status: v }); };
  const restoredNote = !touched && anyPoolFilter(chips);
  const [q, setQ] = useState("");
  const [poolOpen, setPoolOpen] = useState(false);
  const [listFilter, setListFilter] = useState<ShortlistFilter | null>(null);
  // Typing stays instant; the list of a few hundred catches up a frame later on a slow phone.
  const query = useDeferredValue(q);
  const searchRef = useRef<HTMLInputElement>(null);
  const prevStats = usePrevSeasonStats(snap.auction.season_id);
  const [starred, toggle] = useShortlist(snap.auction.id, snap.auction.status);
  const saved = useShortlistStatus(snap.auction.id, snap.auction.status);
  const savedNote = saved.account ? t.shortlistAccount : t.shortlistDevice;
  const failedName = saved.failed ? snap.lots.find((l) => l.player_id === saved.failed)?.player_name ?? "" : "";
  const starSet = useMemo(() => new Set(starred), [starred]);

  const as = snap.auction.status;
  const running = as === "live" || as === "paused";
  // The forecast only while it can still come true: not in setup (unless chosen), not once finished.
  const revealOrder = running || (setup && REVEAL_ORDER_IN_SETUP);
  const ahead = useMemo(() => (revealOrder ? aheadOf(snap) : new Map<string, number>()), [revealOrder, snap]);
  const pool = useMemo(
    () => snap.lots
      .filter((l) => !setup || l.status === "queued")
      .sort((a, b) => (a.player_name ?? "").localeCompare(b.player_name ?? "")),
    [snap.lots, setup],
  );
  const mine = useMemo(() => {
    const list = shortlistLots(snap, starred).filter((l) => !setup || l.status === "queued" || l.status === "kept");
    return revealOrder ? list : [...list].sort((a, b) => (a.player_name ?? "").localeCompare(b.player_name ?? ""));
  }, [snap, starred, setup, revealOrder]);

  const counts = Object.fromEntries(POSITIONS.map((p) => [p, pool.filter((l) => l.position === p).length])) as Record<Position, number>;
  const inCat = (id: string | null) => (l: LotRow) => (id === OTHER ? !l.category_id : l.category_id === id);
  const shown = pool.filter((l) =>
    inStatus(l, setup ? null : status) && (!cat || inCat(cat)(l)) && (!pos || l.position === pos) && matchesPlayer(l.player_name, query));
  const others = pool.filter(inCat(OTHER)).length;
  // Headings only when there are categories to group by.
  const groups = snap.categories.length === 0
    ? [{ id: OTHER, name: "", lots: shown }]
    : [...snap.categories.map((c) => ({ id: c.id, name: c.name, lots: shown.filter(inCat(c.id)) })),
       { id: OTHER, name: t.otherCat, lots: shown.filter(inCat(OTHER)) }].filter((g) => g.lots.length > 0);

  // "Comes up in about N" only where it is wanted: starred players, and every row of the shortlist.
  const row = (l: LotRow, inShortlist = false) => (
    <PoolRow key={l.id} lot={l}
      line={lotLine(snap, l, inShortlist || starSet.has(l.player_id) ? ahead.get(l.id) : undefined, lang)} on={starSet.has(l.player_id)}
      onToggle={toggle} stat={l.player_id ? prevStats?.get(l.player_id) : undefined} lang={lang} failed={saved.failed === l.player_id} />
  );

  const collapsed = collapsePool && !poolOpen;
  // Outcome chips on the shortlist, once there are outcomes to tell apart.
  const listChips = !setup && mine.length > 0;
  const over = as === "finished" || as === "confirmed";
  // "To come" goes away once the auction is over; a chip left on it falls back to All.
  const listFilterNow = over && listFilter === "toCome" ? null : listFilter;
  const mineShown = listChips ? mine.filter((l) => inShortlistFilter(snap, l, listFilterNow)) : mine;
  const shortlistBlock = (
    <div className="flex flex-col gap-2">
      {collapsed ? <p className="flex items-center gap-1 text-body font-medium text-fg"><Star aria-hidden className="size-4 text-gold" />{t.shortlist} <span className="text-small text-fg-subtle">· {fmt(mine.length)}</span></p> : null}
      <ShortlistInsights snap={snap} starred={starred} lang={lang} />
      {listChips ? (
        <ChipGroup<ShortlistFilter>
          scroll label={t.outcome} value={listFilterNow} onChange={setListFilter} allLabel={t.all} allCount={mine.length} formatCount={fmt}
          options={[
            ...(over ? [] : [{ value: "toCome" as const, label: t.toCome, count: mine.filter((l) => inShortlistFilter(snap, l, "toCome")).length }]),
            { value: "sold", label: t.sold, count: mine.filter((l) => inShortlistFilter(snap, l, "sold")).length },
            { value: "unsold", label: t.notSold, count: mine.filter((l) => inShortlistFilter(snap, l, "unsold")).length },
          ]}
        />
      ) : null}
      {mine.length === 0 ? (
        <p className="rounded-xl bg-bg-elev p-4 text-body text-fg-muted shadow-e1">{t.shortlistEmpty}</p>
      ) : mineShown.length === 0 ? (
        <p className="text-small text-fg-muted">{t.noMatch}</p>
      ) : (
        <ol className={LIST}>{mineShown.map((l) => row(l, true))}</ol>
      )}
      {/* "The order shows once it starts" only before Start; after the auction there is no order to wait for. */}
      <p className="text-small text-fg-subtle">{setup && !revealOrder ? `${t.orderLater} ${savedNote}` : savedNote}</p>
    </div>
  );
  const toggleButton = collapsePool ? (
    <button type="button" aria-expanded={poolOpen} onClick={() => setPoolOpen((o) => !o)}
      className="flex min-h-11 w-full items-center justify-center gap-1.5 rounded-md border border-border px-4 text-body text-fg sm:w-fit">
      {poolOpen ? t.hidePool : fill(t.showPool, { n: fmt(pool.length) })}
      <ChevronDown aria-hidden className={`size-4 shrink-0 text-fg-subtle transition-transform motion-reduce:transition-none ${poolOpen ? "rotate-180" : ""}`} />
    </button>
  ) : null;

  return (
    <section className="flex flex-col gap-3">
      <h3 className="text-subtitle font-display text-fg">{t.pool}</h3>
      {/* Always here (empty), so a failed ★ save is announced politely; the row shows it on screen. */}
      <p role="status" className="sr-only">{saved.failed ? fill(t.notSavedFor, { name: failedName }) : ""}</p>
      {collapsePool && poolOpen ? toggleButton : null}
      {collapsed ? null : <ChipGroup<View>
        label={t.view} value={view} onChange={(v) => setView(v ?? "pool")} formatCount={fmt}
        options={[
          { value: "pool", label: t.allPlayers, count: pool.length },
          { value: "shortlist", label: <><Star aria-hidden className="mr-1 inline size-4 align-[-3px] text-gold" />{t.shortlist}</>, count: mine.length },
        ]}
      />}
      {collapsed ? (
        <>
          {shortlistBlock}
          {toggleButton}
        </>
      ) : view === "shortlist" ? shortlistBlock : (
        <>
          <PoolSearch value={q} onChange={setQ} shown={shown.length} total={pool.length} lang={lang} inputRef={searchRef} />
          {restoredNote ? (
            <p role="status" className="flex flex-wrap items-center gap-x-2 text-small text-fg-muted">
              {t.filtersRestored}
              <span aria-hidden>·</span>
              <button type="button" onClick={() => { setTouched(true); resetChips(); }}
                className="inline-flex min-h-8 items-center gap-1 rounded-md font-medium text-accent-blue hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring pointer-coarse:min-h-11">
                <RotateCcw aria-hidden className="size-3.5" />{t.resetFilters}
              </button>
            </p>
          ) : null}
          {setup ? null : (
            <ChipGroup<StatusFilter>
              scroll label={t.outcome} value={status} onChange={setStatus} allLabel={t.all} allCount={pool.length} formatCount={fmt}
              options={[
                { value: "unsold", label: t.unsold, count: pool.filter((l) => l.status === "unsold").length },
                { value: "sold", label: t.sold, count: pool.filter((l) => l.status === "sold").length },
              ]}
            />
          )}
          {snap.categories.length > 0 ? (
            <ChipGroup
              scroll label={t.category} value={cat} onChange={setCat} allLabel={t.all} formatCount={fmt}
              options={[
                ...snap.categories.map((c) => ({ value: c.id, label: c.name, count: pool.filter(inCat(c.id)).length })),
                ...(others > 0 ? [{ value: OTHER, label: t.otherCat, count: others }] : []),
              ]}
            />
          ) : null}
          <ChipGroup
            scroll label="GK DF MF FW" value={pos} onChange={setPos} allLabel={t.all} allCount={pool.length} formatCount={fmt}
            options={POSITIONS.map((p) => ({ value: p, label: p, count: counts[p] }))}
          />
          {shown.length === 0 ? (
            query.trim()
              ? <NoPoolMatch query={query} lang={lang} onClear={() => { setQ(""); searchRef.current?.focus(); }} />
              : <p className="text-small text-fg-muted">{t.noMatch}</p>
          ) : groups.map((g, gi) => {
            const list = <ul className={LIST}>{g.lots.map((l) => row(l))}</ul>;
            if (!g.name) return <div key={g.id}>{list}</div>;
            return (
              <details key={g.id} open={cat !== null || gi === 0} className="group flex flex-col gap-2">
                {/* flex drops the native disclosure marker, so the chevron stands in for it. */}
                <summary className="flex min-h-11 cursor-pointer list-none items-center gap-1 text-body font-medium text-gold [&::-webkit-details-marker]:hidden">
                  {g.name} <span className="text-small text-fg-subtle">· {fmt(g.lots.length)}</span>
                  <ChevronDown aria-hidden className="ml-1 size-4 shrink-0 text-fg-subtle transition-transform group-open:rotate-180 motion-reduce:transition-none" />
                </summary>
                {list}
              </details>
            );
          })}
        </>
      )}
    </section>
  );
}

"use client";
import { memo, useDeferredValue, useMemo, useRef, useState } from "react";
import { ChevronDown, Star } from "lucide-react";
import { formatCR, type Position } from "../lib/engine";
import type { LotRow, Snapshot } from "../lib/snapshot";
import { digits, fill, L, soldLine, type Lang } from "../lib/i18n";
import { aheadOf, inStatus, matchesPlayer, shortlistLots, type StatusFilter } from "../lib/pool";
import { usePrevSeasonStats } from "../client/prev-stats";
import { useShortlist } from "../client/use-shortlist";
import { ChipGroup } from "@/components/ui/toggle-chip";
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

/** One line on where a player stands, or null for a player simply waiting in the pool. */
export function lotLine(snap: Snapshot, lot: LotRow, ahead: number | undefined, lang: Lang): string | null {
  const t = L[lang];
  const club = (id: string | null) => snap.clubs.find((c) => c.team_id === id)?.name ?? "";
  switch (lot.status) {
    case "live": return t.onSale;
    case "sold":
      return lot.sold_price_tenths !== null
        ? soldLine(lang, club(lot.sold_team_id), digits(formatCR(lot.sold_price_tenths), lang)) : t.sold;
    case "unsold": return t.unsold;
    case "kept": return fill(t.keptBy, { club: club(lot.kept_team_id) });
    case "withdrawn": return t.withdrawn;
    case "queued":
      if (ahead === undefined) return null;
      if (ahead === 0) return t.upNext;
      return ahead === 1 ? t.comesUpIn1 : fill(t.comesUpIn, { n: digits(String(ahead), lang) });
  }
}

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
const PoolRow = memo(function PoolRow({ lot, line, on, onToggle, stat, lang }: {
  lot: LotRow; line: string | null; on: boolean; onToggle: (playerId: string) => void; stat: Stat | undefined; lang: Lang;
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
      </span>
      <span className={`flex min-w-0 flex-col items-end text-right text-fg-subtle ${line ? "max-w-[42%]" : "max-w-[50%]"}`}>
        <span className="max-w-full truncate">{lot.position} · {lot.prev_club_name ? `${t.was} ${lot.prev_club_name}` : t.didntPlay}</span>
        {/* Always two lines, so rows keep their height when last season's stats arrive. */}
        <span className="tabular-nums" aria-hidden={stat ? undefined : true}>{stat ? `G ${n(stat.goals)} · A ${n(stat.assists)}` : " "}</span>
      </span>
    </li>
  );
});

const LIST = "grid gap-x-6 rounded-xl bg-bg-elev px-4 py-2 text-small shadow-e1 sm:grid-cols-2 lg:grid-cols-3";

/**
 * The player pool: search, category and position chips, a ★ on every player and
 * "My shortlist" (this device only). In setup the pool is the players still to be
 * sold, by name. Once the auction runs it is everyone, kept and withdrawn players
 * included and labelled, with All / Unsold / Sold chips and where each one ended up.
 */
export function PoolBrowser({ snap, lang }: { snap: Snapshot; lang: Lang }) {
  const t = L[lang];
  const fmt = (v: number) => digits(String(v), lang);
  const setup = snap.auction.status === "setup";
  const [view, setView] = useState<View>("pool");
  const [pos, setPos] = useState<Position | null>(null);
  // null = every category; OTHER = players with no category.
  const [cat, setCat] = useState<string | null>(null);
  const [status, setStatus] = useState<StatusFilter | null>(null);
  const [q, setQ] = useState("");
  // Typing stays instant; the list of a few hundred catches up a frame later on a slow phone.
  const query = useDeferredValue(q);
  const searchRef = useRef<HTMLInputElement>(null);
  const prevStats = usePrevSeasonStats(snap.auction.season_id);
  const [starred, toggle] = useShortlist(snap.auction.id);
  const starSet = useMemo(() => new Set(starred), [starred]);

  const revealOrder = !setup || REVEAL_ORDER_IN_SETUP;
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

  const row = (l: LotRow) => (
    <PoolRow key={l.id} lot={l} line={lotLine(snap, l, ahead.get(l.id), lang)} on={starSet.has(l.player_id)}
      onToggle={toggle} stat={l.player_id ? prevStats?.get(l.player_id) : undefined} lang={lang} />
  );

  return (
    <section className="flex flex-col gap-3">
      <h3 className="text-subtitle font-display text-fg">{t.pool}</h3>
      <ChipGroup<View>
        label={t.view} value={view} onChange={(v) => setView(v ?? "pool")} formatCount={fmt}
        options={[
          { value: "pool", label: t.allPlayers, count: pool.length },
          { value: "shortlist", label: <><Star aria-hidden className="mr-1 inline size-4 align-[-3px] text-gold" />{t.shortlist}</>, count: mine.length },
        ]}
      />
      {view === "shortlist" ? (
        <div className="flex flex-col gap-2">
          {mine.length === 0 ? (
            <p className="rounded-xl bg-bg-elev p-4 text-body text-fg-muted shadow-e1">{t.shortlistEmpty}</p>
          ) : (
            <ol className={LIST}>{mine.map(row)}</ol>
          )}
          <p className="text-small text-fg-subtle">{revealOrder ? t.shortlistDevice : `${t.orderLater} ${t.shortlistDevice}`}</p>
        </div>
      ) : (
        <>
          <PoolSearch value={q} onChange={setQ} shown={shown.length} total={pool.length} lang={lang} inputRef={searchRef} />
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
            const list = <ul className={LIST}>{g.lots.map(row)}</ul>;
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

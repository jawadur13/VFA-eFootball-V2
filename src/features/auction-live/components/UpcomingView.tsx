"use client";
import { useMemo, useState } from "react";
import { formatCR, type Position } from "../lib/engine";
import type { Snapshot } from "../lib/snapshot";
import { digits, L, type Lang } from "../lib/i18n";
import { ClubTable } from "./ClubTable";
import { usePrevSeasonStats } from "../client/prev-stats";

const POSITIONS: Position[] = ["GK", "DF", "MF", "FW"];
const OTHER = "__other__";

/**
 * The loading state for the auction page, at the height of what replaces it (the intro card,
 * then the clubs table area), so nothing below it jumps when the auction arrives. At least a screen
 * tall, so the footer never starts on screen and then moves away.
 */
export function UpcomingSkeleton({ lang }: { lang: Lang }) {
  return (
    <div className="flex min-h-svh flex-col gap-6">
      <p role="status" className="sr-only">{L[lang].loading}</p>
      <div aria-hidden className="h-[160px] animate-pulse rounded-2xl bg-bg-elev motion-reduce:animate-none" />
      <div aria-hidden className="h-[640px] animate-pulse rounded-xl bg-bg-elev motion-reduce:animate-none" />
    </div>
  );
}

/**
 * Before the admin presses Start: the settings, every club's starting money,
 * who is kept, and the pool. The pool is listed by name, never in selling
 * order — the order is the admin's to reveal one player at a time.
 */
export function UpcomingView({ snap, lang, highlight }: { snap: Snapshot; lang: Lang; highlight?: string }) {
  const t = L[lang];
  const n = (v: string) => digits(v, lang);
  const [pos, setPos] = useState<Position | null>(null);
  // null = every category; OTHER = players with no category.
  const [cat, setCat] = useState<string | null>(null);
  const [q, setQ] = useState("");
  const prevStats = usePrevSeasonStats(snap.auction.season_id);

  const club = (id: string | null) => snap.clubs.find((c) => c.team_id === id)?.name ?? "";
  const kept = snap.lots
    .filter((l) => l.status === "kept")
    .sort((a, b) => club(a.kept_team_id).localeCompare(club(b.kept_team_id)) || (a.keep_rank ?? 0) - (b.keep_rank ?? 0));
  const pool = useMemo(
    () => snap.lots.filter((l) => l.status === "queued").sort((a, b) => (a.player_name ?? "").localeCompare(b.player_name ?? "")),
    [snap.lots],
  );
  const counts = Object.fromEntries(POSITIONS.map((p) => [p, pool.filter((l) => l.position === p).length])) as Record<Position, number>;
  const needle = q.trim().toLowerCase();
  const inCat = (id: string | null) => (l: (typeof pool)[number]) => (id === OTHER ? !l.category_id : l.category_id === id);
  const shown = pool.filter((l) =>
    (!cat || inCat(cat)(l)) && (!pos || l.position === pos) && (!needle || (l.player_name ?? "").toLowerCase().includes(needle)));
  const others = pool.filter(inCat(OTHER)).length;
  // Headings only when there are categories to group by.
  const groups = snap.categories.length === 0
    ? [{ id: OTHER, name: "", lots: shown }]
    : [...snap.categories.map((c) => ({ id: c.id, name: c.name, lots: shown.filter(inCat(c.id)) })),
       { id: OTHER, name: t.otherCat, lots: shown.filter(inCat(OTHER)) }].filter((g) => g.lots.length > 0);

  const row = "flex flex-nowrap gap-2 overflow-x-auto no-scrollbar [mask-image:linear-gradient(to_right,black_85%,transparent)]";
  const chip = (active: boolean) =>
    `min-h-11 shrink-0 whitespace-nowrap rounded-md border px-3 text-small ${active ? "border-gold bg-bg-hover text-fg" : "border-border text-fg-muted"}`;

  return (
    <div className="flex flex-col gap-6">
      <section className="flex min-h-[160px] flex-col gap-2 rounded-2xl bg-bg-elev p-5 shadow-e1">
        <h2 className="text-title font-display text-gold">{t.soon}</h2>
        <p className="text-body text-fg-muted">{t.soonLead}</p>
        <p className="text-small text-fg-subtle tabular-nums">
          {n(String(snap.auction.timer_seconds))} {t.perPlayer} · {t.stepLabel} +{n(formatCR(snap.auction.step_tenths))} CR
          · {n(String(pool.length))} {t.players}
        </p>
      </section>

      <div className="grid gap-4 lg:grid-cols-[2fr_1fr]">
        <ClubTable clubs={snap.clubs} highlight={highlight} lang={lang} />
        <section className="flex flex-col gap-2 rounded-xl bg-bg-elev p-4 shadow-e1">
          <h3 className="text-subtitle font-display text-fg">{t.kept}</h3>
          {kept.length === 0 ? <p className="text-small text-fg-muted">{t.noKept}</p> : (
            <ul className="flex flex-col gap-1.5 text-small">
              {kept.map((l) => (
                <li key={l.id} className={`flex justify-between gap-3 ${l.kept_team_id === highlight ? "text-gold" : "text-fg"}`}>
                  <span className="min-w-0 truncate">{l.player_name} <span className="text-fg-subtle">· {l.position}</span></span>
                  <span className="shrink-0 text-fg-muted">{club(l.kept_team_id)}</span>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      <section className="flex flex-col gap-3">
        <h3 className="text-subtitle font-display text-fg">{t.pool}</h3>
        {snap.categories.length > 0 ? (
          <div className={row} role="group" aria-label={t.category}>
            <button type="button" aria-pressed={cat === null} onClick={() => setCat(null)} className={chip(cat === null)}>
              {t.all}
            </button>
            {snap.categories.map((c) => (
              <button key={c.id} type="button" aria-pressed={cat === c.id} onClick={() => setCat(c.id)} className={chip(cat === c.id)}>
                {c.name} {n(String(pool.filter(inCat(c.id)).length))}
              </button>
            ))}
            {others > 0 ? (
              <button type="button" aria-pressed={cat === OTHER} onClick={() => setCat(OTHER)} className={chip(cat === OTHER)}>
                {t.otherCat} {n(String(others))}
              </button>
            ) : null}
          </div>
        ) : null}
        <div className={row} role="group" aria-label="GK DF MF FW">
          <button type="button" aria-pressed={pos === null} onClick={() => setPos(null)} className={chip(pos === null)}>
            {t.all} {n(String(pool.length))}
          </button>
          {POSITIONS.map((p) => (
            <button key={p} type="button" aria-pressed={pos === p} onClick={() => setPos(p)} className={chip(pos === p)}>
              {p} {n(String(counts[p]))}
            </button>
          ))}
        </div>
        <input
          type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder={t.search} aria-label={t.search}
          className="min-h-11 w-full rounded-md border border-border bg-bg-elev px-3 text-body text-fg sm:max-w-sm"
        />
        {shown.length === 0 ? <p className="text-small text-fg-muted">{t.noMatch}</p> : groups.map((g, gi) => {
          const list = (
            <ul className="grid gap-x-6 gap-y-1 rounded-xl bg-bg-elev p-4 text-small shadow-e1 sm:grid-cols-2 lg:grid-cols-3">
              {g.lots.map((l) => {
                const st = l.player_id ? prevStats?.get(l.player_id) : undefined;
                return (
                  <li key={l.id} className="flex min-w-0 items-baseline justify-between gap-3 border-b border-border/50 py-1.5">
                    <span className="min-w-0 truncate text-fg">{l.player_name}</span>
                    <span className="flex shrink-0 flex-col items-end text-fg-subtle">
                      <span>{l.position} · {l.prev_club_name ? `${t.was} ${l.prev_club_name}` : t.didntPlay}</span>
                      {/* Always two lines, so rows keep their height when last season's stats arrive. */}
                      <span className="tabular-nums" aria-hidden={st ? undefined : true}>{st ? `G ${n(String(st.goals))} · A ${n(String(st.assists))}` : "\u00a0"}</span>
                    </span>
                  </li>
                );
              })}
            </ul>
          );
          if (!g.name) return <div key={g.id}>{list}</div>;
          return (
            <details key={g.id} open={cat !== null || gi === 0} className="flex flex-col gap-2">
              <summary className="flex min-h-11 cursor-pointer items-center gap-1 text-body font-medium text-gold">
                {g.name} <span className="text-small text-fg-subtle">· {n(String(g.lots.length))}</span>
              </summary>
              {list}
            </details>
          );
        })}
      </section>
    </div>
  );
}

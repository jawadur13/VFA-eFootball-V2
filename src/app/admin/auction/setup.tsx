"use client";

import { useState, useTransition } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { toast } from "sonner";
import { ArrowDown, ArrowUp, Check, Circle, Play, Star } from "lucide-react";
import { previewSquadList, type ImportRow } from "../teams/[id]/squad/import-actions";
import { auctionAction } from "./actions";
import { applyPool, type PoolDecision } from "./pool-actions";
import { CategoriesTab } from "./categories";
import { demandByCategory } from "./shortlist-demand";
import { PoolNoMatches, PoolSearchBox, type PoolQuery } from "./pool-search-box";
import { searchPool } from "./pool-search";
import type { ActionResult } from "@/server/admin/shared";
import type { Position } from "@/lib/squad-list";
import { Button } from "@/components/ui/button";
import { ConfirmAction } from "@/components/ui/confirm-action";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { ChipGroup } from "@/components/ui/toggle-chip";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

export type SetupLot = {
  id: string;
  name: string;
  position: Position;
  status: "queued" | "live" | "sold" | "unsold" | "kept" | "withdrawn";
  keptTeamId: string | null;
  keepRank: number | null;
  categoryId: string | null;
  /**
   * How many clubs have this player on their shortlist (the admin summary,
   * migration 0054): a count only, never which clubs. 0 when none, or when the
   * summary could not be read.
   */
  shortlisted: number;
};

export type SetupCategory = { id: string; name: string };

type SetupTeam = { id: string; name: string; hasManager: boolean };

type SetupAuction = {
  id: string;
  seasonName: string;
  timerSeconds: number;
  stepTenths: number;
  gapSeconds: number;
};

const TAB_IDS = ["clubs", "pool", "categories", "order", "kept", "settings"];
const POSITIONS: Position[] = ["GK", "DF", "MF", "FW"];
/** A club's start budget by how many players it keeps. */
const START_BUDGET = [100, 94, 82];

/**
 * "★ N": how many clubs shortlisted a player. Nothing at 0. The star and the
 * number are for the eye; a screen reader hears "Shortlisted by N clubs".
 */
function ShortlistBadge({ clubs }: { clubs: number }) {
  if (clubs <= 0) return null;
  const label = `Shortlisted by ${clubs} ${clubs === 1 ? "club" : "clubs"}`;
  return (
    <span title={label} className="tnum inline-flex shrink-0 items-center gap-0.5 text-small font-medium text-gold">
      <Star className="size-3.5 fill-current" aria-hidden="true" />
      <span aria-hidden="true">{clubs}</span>
      <span className="sr-only">{label}</span>
    </span>
  );
}

type PoolSort = "order" | "shortlisted";

/**
 * Demand by category: how many players in each group some club has starred, and
 * the stars across it, as a bar against the busiest group. Counts only, from the
 * summary; shown only when some club has shortlisted someone.
 */
function ShortlistDemand({ lots, categories }: { lots: SetupLot[]; categories: SetupCategory[] }) {
  const rows = demandByCategory(lots, categories);
  const top = Math.max(1, ...rows.map((r) => r.stars));
  if (!rows.some((r) => r.stars > 0)) return null;
  return (
    <section aria-labelledby="shortlist-demand-heading" className="flex flex-col gap-2 rounded-xl bg-bg-raised p-4">
      <h3 id="shortlist-demand-heading" className="flex items-center gap-1.5 font-medium text-fg">
        <Star className="size-4 fill-current text-gold" aria-hidden="true" />
        Shortlist demand by category
      </h3>
      <p className="text-small text-fg-muted">
        From the clubs&apos; shortlists, as counts only. Use it when you set the categories and the selling order.
      </p>
      <ul className="flex flex-col gap-2">
        {rows.map((r) => (
          <li key={r.id ?? "none"} className="grid grid-cols-[minmax(0,7rem)_1fr] items-center gap-x-3 gap-y-0.5 text-small sm:grid-cols-[minmax(0,9rem)_1fr_auto]">
            <span className="truncate text-fg">{r.name}</span>
            <span aria-hidden="true" className="h-2 overflow-hidden rounded-full bg-bg-hover">
              <span className="block h-full rounded-full bg-gold" style={{ width: `${(r.stars / top) * 100}%` }} />
            </span>
            <span className="tnum col-span-2 text-fg-muted sm:col-span-1 sm:text-right">
              {r.starredPlayers} of {r.players} {r.players === 1 ? "player" : "players"} starred · {r.stars} {r.stars === 1 ? "star" : "stars"}
            </span>
          </li>
        ))}
      </ul>
    </section>
  );
}

/** Runs an action, shows its error inline, refreshes the page on success. */
function useRunner() {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  function run(task: () => Promise<ActionResult>, success?: string, after?: () => void) {
    startTransition(async () => {
      const result = await task();
      if (result.error) {
        setError(result.error);
        return;
      }
      setError(null);
      if (success) toast.success(success);
      after?.();
      router.refresh();
    });
  }
  /** For ConfirmAction: the dialog shows the error; success refreshes the page. */
  async function call(task: () => Promise<ActionResult>): Promise<ActionResult> {
    const result = await task();
    if (!result.error) {
      setError(null);
      router.refresh();
    }
    return result;
  }
  return { run, call, pending, error, setError };
}

function ErrorLine({ error }: { error: string | null }) {
  return error ? (
    <p className="text-body text-danger" role="alert">
      {error}
    </p>
  ) : null;
}

export function CreateAuction({ seasonId, seasonName }: { seasonId: string; seasonName: string }) {
  const { run, pending, error } = useRunner();
  return (
    <div className="flex flex-col items-start gap-3 rounded-xl bg-bg-elev p-4 shadow-e1">
      <p className="text-body text-fg-muted">
        No auction exists yet. Creating one starts in setup; nothing is visible to managers until you
        start it.
      </p>
      <Button
        disabled={pending}
        onClick={() =>
          run(() => auctionAction("auction_create", { p_season: seasonId }), "Auction created.")
        }
      >
        Create auction for {seasonName}
      </Button>
      <ErrorLine error={error} />
    </div>
  );
}

export function AuctionSetup({
  auction,
  teams,
  clubIds,
  lots,
  categories,
}: {
  auction: SetupAuction;
  teams: SetupTeam[];
  clubIds: string[];
  lots: SetupLot[];
  categories: SetupCategory[];
}) {
  const params = useSearchParams();
  const [query, setQuery] = useState("");
  const pool: PoolQuery = { query, setQuery };
  const requested = params.get("tab") ?? "";
  const tab = TAB_IDS.includes(requested) ? requested : "clubs";
  /*
    Shallow: the tab is in the URL (shareable, survives a refresh) but switching
    must not refetch the server page. Next integrates the native
    `history.replaceState` with its router, so `useSearchParams` above updates
    and `value={tab}` follows at once (guides/single-page-applications.md,
    "Shallow routing"). `router.replace` would round-trip to the server first.
  */
  return (
    <Tabs value={tab} onValueChange={(v) => {
        const next = new URLSearchParams(params.toString());
        next.set("tab", v);
        window.history.replaceState(null, "", `?${next.toString()}`);
      }}>
      <TabsList>
        <TabsTrigger value="clubs">Clubs</TabsTrigger>
        <TabsTrigger value="pool">Pool</TabsTrigger>
        <TabsTrigger value="categories">Categories</TabsTrigger>
        <TabsTrigger value="order">Order</TabsTrigger>
        <TabsTrigger value="kept">Kept</TabsTrigger>
        <TabsTrigger value="settings">Settings</TabsTrigger>
      </TabsList>
      <TabsContent value="clubs">
        <ClubsTab auctionId={auction.id} teams={teams} clubIds={clubIds} />
      </TabsContent>
      <TabsContent value="pool">
        <PoolTab auctionId={auction.id} lots={lots} categories={categories} pool={pool} />
      </TabsContent>
      <TabsContent value="categories">
        <CategoriesTab auctionId={auction.id} lots={lots} categories={categories} pool={pool} />
      </TabsContent>
      <TabsContent value="order">
        <OrderTab lots={lots} auctionId={auction.id} categories={categories} pool={pool} />
      </TabsContent>
      <TabsContent value="kept">
        <KeptTab teams={teams} clubIds={clubIds} lots={lots} pool={pool} />
      </TabsContent>
      <TabsContent value="settings">
        <SettingsTab auction={auction} teams={teams} clubIds={clubIds} lots={lots} />
      </TabsContent>
    </Tabs>
  );
}

/* ---- 1 · Clubs ------------------------------------------------------------ */

function ClubsTab({
  auctionId,
  teams,
  clubIds,
}: {
  auctionId: string;
  teams: SetupTeam[];
  clubIds: string[];
}) {
  const { run, pending, error } = useRunner();
  const [picked, setPicked] = useState<Set<string>>(new Set(clubIds));

  function toggle(id: string) {
    setPicked((current) => {
      const next = new Set(current);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  return (
    <div className="flex flex-col gap-4">
      <ul className="grid grid-cols-1 gap-2 sm:grid-cols-2">
        {teams.map((team) => (
          <li key={team.id}>
            <label className="flex items-center gap-3 rounded-lg bg-bg-raised px-3 py-2">
              <input
                type="checkbox"
                checked={picked.has(team.id)}
                onChange={() => toggle(team.id)}
                className="size-4"
              />
              <span className="flex-1 text-body text-fg">{team.name}</span>
              {team.hasManager ? null : <Badge variant="outline">no manager login</Badge>}
            </label>
          </li>
        ))}
      </ul>
      <div className="flex items-center gap-3">
        <Button
          disabled={pending}
          onClick={() =>
            run(
              () => auctionAction("auction_set_clubs", { p_auction: auctionId, p_teams: [...picked] }),
              "Clubs saved.",
            )
          }
        >
          Save clubs ({picked.size})
        </Button>
      </div>
      <ErrorLine error={error} />
    </div>
  );
}

/* ---- 2 · Pool ------------------------------------------------------------- */

type Choice =
  | { action: "assign"; playerId: string }
  | { action: "create" }
  | { action: "skip" };

function PoolTab({
  auctionId,
  lots,
  categories,
  pool,
}: {
  auctionId: string;
  lots: SetupLot[];
  categories: SetupCategory[];
  pool: PoolQuery;
}) {
  const count = lots.filter((l) => l.status !== "withdrawn").length;
  const { run, pending, error, setError } = useRunner();
  const [text, setText] = useState("");
  const [rows, setRows] = useState<ImportRow[] | null>(null);
  const [choices, setChoices] = useState<Record<number, Choice>>({});
  const [positions, setPositions] = useState<Record<number, Position | null>>({});
  const [reading, startReading] = useTransition();

  function preview() {
    if (!text.trim()) return;
    startReading(async () => {
      try {
        const found = await previewSquadList(text);
        setRows(found);
        setError(null);
        setChoices(
          Object.fromEntries(
            found.map((row, index) => [
              index,
              row.verdict === "matched" && row.candidates[0]
                ? ({ action: "assign", playerId: row.candidates[0].id } as Choice)
                : row.verdict === "new"
                  ? ({ action: "create" } as Choice)
                  : ({ action: "skip" } as Choice),
            ]),
          ),
        );
        setPositions(Object.fromEntries(found.map((row, index) => [index, row.position])));
      } catch (e) {
        const m = e instanceof Error ? e.message : "";
        setError(
          /permission|players.manage|not authorized/i.test(m)
            ? "Importing players needs the Manage players capability."
            : "Could not read the list.",
        );
      }
    });
  }

  const active = rows
    ? rows.map((_, i) => i).filter((i) => (choices[i]?.action ?? "skip") !== "skip")
    : [];
  const missing = active.filter((i) => !positions[i]);

  function apply() {
    if (!rows) return;
    const decisions: PoolDecision[] = rows.map((row, index) => {
      const choice = choices[index] ?? { action: "skip" };
      const position = positions[index];
      if (choice.action === "skip" || !position) return { action: "skip" };
      if (choice.action === "assign")
        return { action: "assign", playerId: choice.playerId, position };
      return { action: "create", name: row.name, position };
    });
    run(
      () => applyPool(auctionId, decisions),
      "Players added to the pool.",
      () => {
        setRows(null);
        setText("");
      },
    );
  }

  return (
    <div className="flex flex-col gap-8">
      <div className="flex flex-col gap-4">
        <p className="text-body text-fg-muted">
          {count} {count === 1 ? "player" : "players"} in the pool. Paste more, one per line, with a
          position (GK, DF, MF or FW) on each.
        </p>

        {!rows ? (
          <>
            <textarea
              value={text}
              onChange={(event) => setText(event.target.value)}
              rows={10}
              placeholder="Paste here…"
              aria-label="The pool list"
              className="w-full rounded-lg border border-input bg-transparent p-3 font-mono text-small text-fg placeholder:text-fg-subtle focus-visible:border-ring focus-visible:outline-none"
            />
            <div className="flex items-center gap-3">
              <Button onClick={preview} disabled={reading || !text.trim()}>
                Read the list
              </Button>
              <span className="text-small text-fg-subtle">
                Nothing is saved until you have seen what it found.
              </span>
            </div>
          </>
        ) : (
          <>
            <div className="flex flex-wrap gap-2">
              <Badge>{rows.filter((r) => r.verdict === "matched").length} matched</Badge>
              <Badge variant="secondary">
                {rows.filter((r) => r.verdict === "ambiguous").length} to check
              </Badge>
              <Badge variant="outline">{rows.filter((r) => r.verdict === "new").length} new</Badge>
            </div>

            <ul className="flex flex-col gap-1">
              {rows.map((row, index) => {
                const choice = choices[index] ?? { action: "skip" };
                const position = positions[index] ?? null;
                const needsPosition = choice.action !== "skip" && !position;
                return (
                  <li
                    key={`${row.source}-${index}`}
                    className="flex flex-wrap items-center gap-3 rounded-lg bg-bg-raised px-3 py-2"
                  >
                    <span className="min-w-0 flex-1">
                      <span className="text-body text-fg">{row.name}</span>
                      {row.warning ? (
                        <span className="block text-small text-warning">{row.warning}</span>
                      ) : null}
                    </span>

                    <Select
                      value={
                        choice.action === "assign"
                          ? choice.playerId
                          : choice.action === "create"
                            ? "__create__"
                            : "__skip__"
                      }
                      onValueChange={(value) =>
                        setChoices((current) => ({
                          ...current,
                          [index]:
                            value === "__create__"
                              ? { action: "create" }
                              : value === "__skip__"
                                ? { action: "skip" }
                                : { action: "assign", playerId: value },
                        }))
                      }
                    >
                      <SelectTrigger className="w-full sm:w-72" aria-label={`What to do with ${row.name}`}>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {row.candidates.map((candidate) => (
                          <SelectItem key={candidate.id} value={candidate.id}>
                            {candidate.name} — {candidate.description}
                          </SelectItem>
                        ))}
                        <SelectItem value="__create__">Create a new player: {row.name}</SelectItem>
                        <SelectItem value="__skip__">Skip this line</SelectItem>
                      </SelectContent>
                    </Select>

                    <Select
                      value={position ?? "__none__"}
                      onValueChange={(value) =>
                        setPositions((current) => ({
                          ...current,
                          [index]: value === "__none__" ? null : (value as Position),
                        }))
                      }
                    >
                      <SelectTrigger
                        className={`w-24 ${needsPosition ? "border-danger" : ""}`}
                        aria-label={`Position for ${row.name}`}
                      >
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="__none__">Position</SelectItem>
                        {POSITIONS.map((p) => (
                          <SelectItem key={p} value={p}>
                            {p}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </li>
                );
              })}
            </ul>

            {missing.length > 0 ? (
              <p className="text-small text-warning">
                {missing.length} {missing.length === 1 ? "player needs" : "players need"} a position
                before this can be applied.
              </p>
            ) : null}

            <div className="flex flex-wrap items-center gap-3">
              <Button onClick={apply} disabled={pending || active.length === 0 || missing.length > 0}>
                Add {active.length} to the pool
              </Button>
              <Button variant="ghost" onClick={() => setRows(null)}>
                Back to the list
              </Button>
            </div>
          </>
        )}
        <ErrorLine error={error} />
      </div>
      {/* The same set as the count above: withdrawn players are not in the pool. */}
      {count > 0 ? (
        <PoolList
          lots={lots.filter((l) => l.status !== "withdrawn")}
          categories={categories}
          pool={pool}
        />
      ) : null}
    </div>
  );
}

/**
 * Who is in the pool, searchable: the place to check a name before pasting
 * it again, and to find a player before removing, keeping or grouping them
 * on the other tabs (the search carries over).
 */
function PoolList({
  lots,
  categories,
  pool,
}: {
  lots: SetupLot[];
  categories: SetupCategory[];
  pool: PoolQuery;
}) {
  const categoryName = new Map(categories.map((c) => [c.id, c.name]));
  const [sort, setSort] = useState<PoolSort>("order");
  // The sort is offered only when some club has shortlisted someone.
  const anyShortlisted = lots.some((l) => l.shortlisted > 0);
  const byShortlist = anyShortlisted && sort === "shortlisted";
  const found = searchPool(lots, pool.query);
  // Stable: players starred by as many clubs keep their selling order.
  const shown = byShortlist ? [...found].sort((a, b) => b.shortlisted - a.shortlisted) : found;
  return (
    <section aria-labelledby="pool-list-heading" className="flex flex-col gap-3">
      <h2 id="pool-list-heading" className="font-medium text-fg">
        In the pool
      </h2>
      <p className="text-small text-fg-muted">
        Remove players on the Order tab, keep them on the Kept tab and group them on the
        Categories tab. Your search stays as you switch tabs.
      </p>
      {anyShortlisted ? <ShortlistDemand lots={lots} categories={categories} /> : null}
      <PoolSearchBox query={pool.query} onQuery={pool.setQuery} shown={shown.length} total={lots.length} />
      {anyShortlisted ? (
        <ChipGroup<PoolSort>
          label="Sort the pool"
          value={sort}
          onChange={(v) => setSort(v ?? "order")}
          options={[
            { value: "order", label: "Selling order" },
            { value: "shortlisted", label: <><Star className="mr-1 inline size-4 align-[-3px] text-gold" aria-hidden="true" />Most shortlisted</> },
          ]}
        />
      ) : null}
      {shown.length === 0 ? (
        <PoolNoMatches pool={pool} />
      ) : (
        <ul className="flex max-h-[32rem] flex-col gap-1 overflow-y-auto overscroll-y-contain">
          {shown.map((lot) => (
            <li key={lot.id} className="flex items-center gap-3 rounded-lg bg-bg-raised px-3 py-2">
              <span className="min-w-0 flex-1 truncate text-body text-fg">{lot.name}</span>
              <ShortlistBadge clubs={lot.shortlisted} />
              {lot.categoryId ? (
                <span className="hidden max-w-32 truncate text-small text-fg-muted sm:block">
                  {categoryName.get(lot.categoryId)}
                </span>
              ) : null}
              {lot.status === "kept" ? <Badge variant="secondary">kept</Badge> : null}
              <Badge variant="outline">{lot.position}</Badge>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

/* ---- 3 · Order ------------------------------------------------------------ */

function OrderTab({
  lots,
  auctionId,
  categories,
  pool,
}: {
  lots: SetupLot[];
  auctionId: string;
  categories: SetupCategory[];
  pool: PoolQuery;
}) {
  const { run, call, pending, error } = useRunner();
  const categoryName = new Map(categories.map((c) => [c.id, c.name]));

  function move(index: number, by: -1 | 1) {
    const ids = lots.map((l) => l.id);
    const target = index + by;
    if (target < 0 || target >= ids.length) return;
    [ids[index], ids[target]] = [ids[target], ids[index]];
    run(() => auctionAction("auction_set_order", { p_auction: auctionId, p_lots: ids }));
  }

  if (lots.length === 0)
    return <p className="text-body text-fg-muted">The pool is empty. Add players on the Pool tab.</p>;

  // The search hides rows; the number stays the full order's. Moving is off
  // while searching: "up one" would swap with a neighbour you cannot see.
  const place = new Map(lots.map((lot, index) => [lot.id, index]));
  const shown = searchPool(lots, pool.query);
  const searching = pool.query.trim() !== "";

  return (
    <div className="flex flex-col gap-3">
      <PoolSearchBox query={pool.query} onQuery={pool.setQuery} shown={shown.length} total={lots.length} />
      {shown.length === 0 ? (
        <PoolNoMatches pool={pool} />
      ) : searching ? (
        <p className="text-small text-fg-muted">Clear the search to reorder. Remove still works.</p>
      ) : null}
      <ol className="flex flex-col gap-1">
        {shown.map((lot) => {
          const index = place.get(lot.id) ?? 0;
          const withdrawn = lot.status === "withdrawn";
          return (
            <li
              key={lot.id}
              // Wraps instead of clipping: the player and their badges on one line, and the
              // controls beside them while they fit, else on their own line, aligned right.
              className={`flex flex-wrap items-center gap-x-3 gap-y-1 rounded-lg bg-bg-raised px-3 py-2 ${
                withdrawn ? "opacity-50" : ""
              }`}
            >
              {/* The badges sit beside the name while there is room, else wrap under it; the name never shrinks below 8rem. */}
              <div className="flex min-w-0 flex-[1_1_14rem] flex-wrap items-center gap-x-2 gap-y-1">
                <span className="flex min-w-0 flex-[1_1_8rem] items-baseline gap-2">
                  <span className="tnum w-8 shrink-0 text-small text-fg-subtle">{index + 1}</span>
                  <span className={`min-w-0 flex-1 break-words text-body text-fg ${withdrawn ? "line-through" : ""}`}>
                    {lot.name}
                  </span>
                </span>
                <span className="ml-auto flex min-w-0 max-w-full flex-wrap items-center justify-end gap-1.5">
                  <ShortlistBadge clubs={lot.shortlisted} />
                  {lot.categoryId ? (
                    <Badge variant="secondary" className="max-w-36 justify-start" title={categoryName.get(lot.categoryId)}>
                      <span className="min-w-0 truncate">{categoryName.get(lot.categoryId)}</span>
                    </Badge>
                  ) : null}
                  <Badge variant="outline">{lot.position}</Badge>
                  {lot.status === "kept" ? <Badge variant="secondary">kept</Badge> : null}
                  {withdrawn ? <Badge variant="outline">withdrawn</Badge> : null}
                </span>
              </div>
              <div className="ml-auto flex shrink-0 items-center gap-1">
                <Button
                  size="sm"
                  variant="ghost"
                  disabled={pending || searching || index === 0}
                  onClick={() => move(index, -1)}
                  aria-label={`Move ${lot.name} up`}
                >
                  <ArrowUp className="size-4" />
                </Button>
                <Button
                  size="sm"
                  variant="ghost"
                  disabled={pending || searching || index === lots.length - 1}
                  onClick={() => move(index, 1)}
                  aria-label={`Move ${lot.name} down`}
                >
                  <ArrowDown className="size-4" />
                </Button>
                <ConfirmAction
                  trigger={
                    <Button
                      size="sm"
                      variant="ghost"
                      disabled={pending || lot.status !== "queued"}
                      aria-label={`Remove ${lot.name} from the pool`}
                    >
                      Remove
                    </Button>
                  }
                  title={`Remove ${lot.name} from the pool?`}
                  body="They are withdrawn from this auction and will not come up for sale. This cannot be undone from setup."
                  confirmLabel="Remove"
                  pendingLabel="Removing…"
                  onConfirm={() => call(() => auctionAction("auction_withdraw", { p_lot: lot.id }))}
                  successMessage={`${lot.name} removed.`}
                />
              </div>
            </li>
          );
        })}
      </ol>
      <ErrorLine error={error} />
    </div>
  );
}

/* ---- 4 · Kept ------------------------------------------------------------- */

function KeptTab({
  teams,
  clubIds,
  lots,
  pool,
}: {
  teams: SetupTeam[];
  clubIds: string[];
  lots: SetupLot[];
  pool: PoolQuery;
}) {
  const { run, call, pending, error } = useRunner();
  const clubs = teams.filter((t) => clubIds.includes(t.id));
  const allQueued = lots.filter((l) => l.status === "queued");
  // The search narrows every "Keep a player…" list, so one of 489 is findable.
  const queued = searchPool(allQueued, pool.query);

  if (clubs.length === 0)
    return <p className="text-body text-fg-muted">Choose the clubs first, on the Clubs tab.</p>;

  return (
    <div className="flex flex-col gap-4">
      <p className="text-body text-fg-muted">
        Each club may keep up to two players. Start budget: 100 with none kept, 94 with one, 82 with
        two.
      </p>
      <PoolSearchBox
        query={pool.query}
        onQuery={pool.setQuery}
        shown={queued.length}
        total={allQueued.length}
      />
      {queued.length === 0 && pool.query.trim() && allQueued.length > 0 ? (
        <PoolNoMatches pool={pool} compact />
      ) : null}
      <div className="grid grid-cols-1 gap-3 lg:grid-cols-2">
        {clubs.map((club) => {
          const kept = lots
            .filter((l) => l.status === "kept" && l.keptTeamId === club.id)
            .sort((a, b) => (a.keepRank ?? 0) - (b.keepRank ?? 0));
          return (
            <div key={club.id} className="flex flex-col gap-2 rounded-lg bg-bg-raised p-3">
              <div className="flex items-center justify-between gap-2">
                <span className="font-medium text-fg">{club.name}</span>
                <Badge variant="secondary">Start budget {START_BUDGET[kept.length] ?? 82}</Badge>
              </div>
              {kept.map((lot) => (
                <div key={lot.id} className="flex items-center gap-2">
                  <span className="min-w-0 flex-1 break-words text-body text-fg-body">
                    {lot.name} <span className="text-small text-fg-subtle">{lot.position}</span>
                  </span>
                  <ConfirmAction
                    trigger={
                      <Button
                        size="sm"
                        variant="ghost"
                        disabled={pending}
                        aria-label={`Remove ${lot.name} from ${club.name}'s kept players`}
                      >
                        Remove
                      </Button>
                    }
                    title={`Stop ${club.name} keeping ${lot.name}?`}
                    body={`${lot.name} goes back into the pool for sale, and ${club.name}'s start budget becomes ${START_BUDGET[kept.length - 1] ?? 100}.`}
                    confirmLabel="Remove"
                    pendingLabel="Removing…"
                    onConfirm={() => call(() => auctionAction("auction_unkeep", { p_lot: lot.id }))}
                    successMessage={`${lot.name} is back in the pool.`}
                  />
                </div>
              ))}
              {kept.length < 2 ? (
                <Select
                  value=""
                  onValueChange={(value) =>
                    run(() => auctionAction("auction_keep", { p_lot: value, p_team: club.id }))
                  }
                  disabled={pending || queued.length === 0}
                >
                  <SelectTrigger className="w-full" aria-label={`Keep a player for ${club.name}`}>
                    <SelectValue placeholder="Keep a player…" />
                  </SelectTrigger>
                  <SelectContent>
                    {queued.map((lot) => (
                      <SelectItem key={lot.id} value={lot.id}>
                        {lot.name} ({lot.position})
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              ) : null}
            </div>
          );
        })}
      </div>
      <ErrorLine error={error} />
    </div>
  );
}

/* ---- 5 · Settings + pre-flight + Start ------------------------------------ */

function SettingsTab({
  auction,
  teams,
  clubIds,
  lots,
}: {
  auction: SetupAuction;
  teams: SetupTeam[];
  clubIds: string[];
  lots: SetupLot[];
}) {
  const { run, call, pending, error } = useRunner();
  const [timer, setTimer] = useState(String(auction.timerSeconds));
  const [step, setStep] = useState((auction.stepTenths / 10).toFixed(1));
  const [gap, setGap] = useState(String(auction.gapSeconds));

  const clubs = teams.filter((t) => clubIds.includes(t.id));
  const noManager = clubs.filter((t) => !t.hasManager).map((t) => t.name);
  const live = lots.filter((l) => l.status === "queued" || l.status === "kept");
  const checks = [
    { ok: clubs.length >= 2, label: "At least two clubs chosen" },
    {
      ok: clubs.length > 0 && noManager.length === 0,
      label:
        noManager.length > 0
          ? `Every club has a manager login (missing: ${noManager.join(", ")})`
          : "Every club has a manager login",
    },
    { ok: lots.some((l) => l.status === "queued"), label: "The pool has players to sell" },
    { ok: live.every((l) => !!l.position), label: "Every player in the pool has a position" },
  ];
  const ready = checks.every((c) => c.ok);
  const dirty =
    !Number.isFinite(Number(timer)) || !Number.isFinite(Number(step)) || !Number.isFinite(Number(gap)) ||
    timer.trim() === "" || step.trim() === "" || gap.trim() === "" ||
    Number(timer) !== auction.timerSeconds ||
    Math.round(Number(step) * 10) !== auction.stepTenths ||
    Number(gap) !== auction.gapSeconds;

  const stepCr = Number(step);
  const stepTenths = Math.round(stepCr * 10);
  const nums = [Number(timer), stepTenths, Number(gap)];
  const valid =
    Number.isInteger(nums[0]) && nums[0] >= 6 && nums[0] <= 300 &&
    step.trim() !== "" && Math.abs(stepCr * 10 - stepTenths) < 1e-6 && stepTenths >= 1 && stepTenths <= 100 &&
    gap.trim() !== "" && Number.isInteger(nums[2]) && nums[2] >= 0 && nums[2] <= 30;

  return (
    <div className="flex flex-col gap-6">
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="timer">Timer (6–300 seconds)</Label>
          <Input id="timer" inputMode="numeric" value={timer} onChange={(e) => setTimer(e.target.value)} />
        </div>
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="step">Bid step (0.1–10.0 CR)</Label>
          <Input id="step" inputMode="decimal" value={step} onChange={(e) => setStep(e.target.value)} />
        </div>
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="gap">Gap between players (0–30 seconds)</Label>
          <Input id="gap" inputMode="numeric" value={gap} onChange={(e) => setGap(e.target.value)} />
        </div>
      </div>
      <div>
        <Button
          variant="secondary"
          disabled={pending || !valid}
          onClick={() =>
            run(
              () =>
                auctionAction("auction_settings", {
                  p_auction: auction.id,
                  p_timer: nums[0],
                  p_step: nums[1],
                  p_gap: nums[2],
                }),
              "Settings saved.",
            )
          }
        >
          Save settings
        </Button>
      </div>

      <div className="flex flex-col gap-2 rounded-xl bg-bg-elev p-4 shadow-e1">
        <p className="font-medium text-fg">Before you start</p>
        <ul className="flex flex-col gap-1">
          {checks.map((c) => (
            <li key={c.label} className="flex items-center gap-2 text-body text-fg-body">
              {c.ok ? (
                <Check className="size-4 text-success" aria-hidden />
              ) : (
                <Circle className="size-4 text-danger" aria-hidden />
              )}
              {c.label}
            </li>
          ))}
        </ul>
        <div className="pt-2">
          <ConfirmAction
            trigger={
              <Button disabled={pending || !ready}>
                <Play className="size-4" aria-hidden="true" />
                Start the auction
              </Button>
            }
            title="Start the auction?"
            body={
              dirty
                ? "Your timer, step and gap changes are not saved. The auction starts with the saved settings, and bidding opens for every club."
                : `Bidding opens for all ${clubs.length} clubs as soon as it starts.`
            }
            confirmLabel={dirty ? "Start with saved settings" : "Start the auction"}
            pendingLabel="Starting…"
            destructive={false}
            onConfirm={() => call(() => auctionAction("auction_start", { p_auction: auction.id }))}
            successMessage="The auction has started."
          />
        </div>
      </div>
      <ErrorLine error={error} />
    </div>
  );
}

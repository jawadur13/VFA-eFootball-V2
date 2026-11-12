"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { ArrowDown, ArrowUp, ListOrdered, Trash2 } from "lucide-react";
import { auctionAction } from "./actions";
import type { SetupCategory, SetupLot } from "./setup";
import { PoolNoMatches, PoolSearchBox, type PoolQuery } from "./pool-search-box";
import { hiddenPicked, hiddenPickedNote, searchPool, visiblePicked } from "./pool-search";
import type { ActionResult } from "@/server/admin/shared";
import type { Position } from "@/lib/squad-list";
import { Button } from "@/components/ui/button";
import { ConfirmAction } from "@/components/ui/confirm-action";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

const POSITIONS: Position[] = ["GK", "DF", "MF", "FW"];
const NONE = "__none__";
const ALL = "__all__";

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
  return { run, call, pending, error };
}

/**
 * Pool categories: a label for each player — same 1 CR opening bid, no limit
 * per club. Name, order, add and remove them; move players with the
 * checkboxes; optionally re-sort the selling order by category.
 */
export function CategoriesTab({
  auctionId,
  lots,
  categories,
  pool,
}: {
  auctionId: string;
  lots: SetupLot[];
  categories: SetupCategory[];
  /** The setup's shared pool search. */
  pool: PoolQuery;
}) {
  const { run, call, pending, error } = useRunner();
  const [newName, setNewName] = useState("");
  const [names, setNames] = useState<Record<string, string>>({});
  const [filterCat, setFilterCat] = useState<string>(ALL);
  const [filterPos, setFilterPos] = useState<Position | null>(null);
  const [picked, setPicked] = useState<Set<string>>(new Set());
  const [target, setTarget] = useState<string>("");

  const inPool = lots.filter((l) => l.status !== "withdrawn");
  const countIn = (id: string | null) => inPool.filter((l) => l.categoryId === id).length;
  const nameOf = new Map(categories.map((c) => [c.id, c.name]));

  const filtered = inPool
    .filter((l) => filterCat === ALL || (filterCat === NONE ? l.categoryId === null : l.categoryId === filterCat))
    .filter((l) => !filterPos || l.position === filterPos)
    .sort((a, b) => a.name.localeCompare(b.name));
  const shown = searchPool(filtered, pool.query);
  const allShownPicked = shown.length > 0 && shown.every((l) => picked.has(l.id));
  // Move acts on what is ticked *and* on screen; ticks the search hides wait.
  const toMove = visiblePicked(picked, shown);
  const waiting = hiddenPickedNote(hiddenPicked(picked, inPool, filtered, shown));

  function togglePick(id: string) {
    setPicked((cur) => {
      const next = new Set(cur);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }
  function toggleAllShown() {
    setPicked((cur) => {
      const next = new Set(cur);
      for (const l of shown) {
        if (allShownPicked) next.delete(l.id);
        else next.add(l.id);
      }
      return next;
    });
  }
  function reorder(index: number, by: -1 | 1) {
    const ids = categories.map((c) => c.id);
    const to = index + by;
    if (to < 0 || to >= ids.length) return;
    [ids[index], ids[to]] = [ids[to], ids[index]];
    run(() => auctionAction("auction_category_reorder", { p_auction: auctionId, p_ids: ids }));
  }
  function move() {
    if (!target || toMove.length === 0) return;
    const category = target === NONE ? null : target;
    const label = category ? nameOf.get(category) : "no category";
    const ids = toMove;
    const n = ids.length;
    run(
      () => auctionAction("auction_set_category", { p_auction: auctionId, p_lots: ids, p_category: category }),
      `${n} ${n === 1 ? "player" : "players"} moved to ${label}.`,
      () =>
        setPicked((cur) => {
          const next = new Set(cur);
          for (const id of ids) next.delete(id);
          return next;
        }),
    );
  }

  return (
    <div className="flex flex-col gap-6">
      <p className="text-body text-fg-muted">
        Categories only group the pool: every player still opens at 1 CR, and a club can buy any number
        from any category.
      </p>

      <section className="flex flex-col gap-2">
        <ul className="flex flex-col gap-1">
          {categories.map((c, index) => {
            const draft = names[c.id] ?? c.name;
            const changed = draft.trim() !== c.name && draft.trim() !== "";
            return (
              <li key={c.id} className="flex flex-wrap items-center gap-2 rounded-lg bg-bg-raised px-3 py-2">
                <Input
                  value={draft}
                  onChange={(e) => setNames((cur) => ({ ...cur, [c.id]: e.target.value }))}
                  maxLength={40}
                  aria-label={`Name of ${c.name}`}
                  className="w-48"
                />
                {changed ? (
                  <Button
                    size="sm"
                    disabled={pending}
                    onClick={() =>
                      run(
                        () => auctionAction("auction_category_rename", { p_category: c.id, p_name: draft.trim() }),
                        "Renamed.",
                        () => setNames((cur) => { const next = { ...cur }; delete next[c.id]; return next; }),
                      )
                    }
                  >
                    Save
                  </Button>
                ) : null}
                <Badge variant="outline" className="tnum">{countIn(c.id)} players</Badge>
                <span className="flex-1" />
                <Button size="sm" variant="ghost" disabled={pending || index === 0} onClick={() => reorder(index, -1)} aria-label={`Move ${c.name} up`}>
                  <ArrowUp className="size-4" />
                </Button>
                <Button size="sm" variant="ghost" disabled={pending || index === categories.length - 1} onClick={() => reorder(index, 1)} aria-label={`Move ${c.name} down`}>
                  <ArrowDown className="size-4" />
                </Button>
                <ConfirmAction
                  trigger={
                    <Button size="sm" variant="ghost" disabled={pending} aria-label={`Delete ${c.name}`}>
                      <Trash2 className="size-4" aria-hidden="true" />
                      <span className="sr-only sm:not-sr-only">Delete</span>
                    </Button>
                  }
                  title={`Delete the category ${c.name}?`}
                  body={`Its ${countIn(c.id)} players stay in the pool with no category.`}
                  confirmLabel="Delete"
                  pendingLabel="Deleting…"
                  onConfirm={() => call(() => auctionAction("auction_category_delete", { p_category: c.id }))}
                  successMessage={`${c.name} deleted.`}
                />
              </li>
            );
          })}
          {countIn(null) > 0 ? (
            <li className="px-3 py-1 text-small text-fg-muted">{countIn(null)} players have no category.</li>
          ) : null}
        </ul>

        <div className="flex flex-wrap items-center gap-2">
          <Input
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
            placeholder="New category name"
            maxLength={40}
            aria-label="New category name"
            className="w-56"
          />
          <Button
            variant="secondary"
            disabled={pending || !newName.trim()}
            onClick={() =>
              run(
                () => auctionAction("auction_category_add", { p_auction: auctionId, p_name: newName.trim() }),
                "Category added.",
                () => setNewName(""),
              )
            }
          >
            Add category
          </Button>
          <span className="flex-1" />
          <ConfirmAction
            trigger={
              <Button variant="outline" disabled={pending || categories.length === 0}>
                <ListOrdered className="size-4" aria-hidden="true" />
                Sort selling order by category
              </Button>
            }
            title="Re-sort the selling order by category?"
            body="Players keep their order inside each category; players with no category go last. Any order you set by hand on the Order tab is replaced."
            confirmLabel="Sort by category"
            pendingLabel="Sorting…"
            destructive={false}
            onConfirm={() => call(() => auctionAction("auction_order_by_category", { p_auction: auctionId }))}
            successMessage="Selling order sorted by category."
          />
        </div>
      </section>

      <section className="flex flex-col gap-3">
        <p className="font-medium text-fg">Move players</p>
        <div className="flex flex-wrap items-center gap-2">
          <Select value={filterCat} onValueChange={setFilterCat}>
            <SelectTrigger className="w-48" aria-label="Show category">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={ALL}>All categories</SelectItem>
              {categories.map((c) => (
                <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>
              ))}
              <SelectItem value={NONE}>No category</SelectItem>
            </SelectContent>
          </Select>
          <Select value={filterPos ?? ALL} onValueChange={(v) => setFilterPos(v === ALL ? null : (v as Position))}>
            <SelectTrigger className="w-32" aria-label="Show position">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={ALL}>All positions</SelectItem>
              {POSITIONS.map((p) => (
                <SelectItem key={p} value={p}>{p}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <PoolSearchBox query={pool.query} onQuery={pool.setQuery} shown={shown.length} total={filtered.length} />

        <div className="flex flex-wrap items-center gap-2 rounded-lg bg-bg-elev p-3">
          <span className="text-body text-fg">{toMove.length} selected</span>
          <Select value={target} onValueChange={setTarget}>
            <SelectTrigger className="w-48" aria-label="Move selected to">
              <SelectValue placeholder="Move to…" />
            </SelectTrigger>
            <SelectContent>
              {categories.map((c) => (
                <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>
              ))}
              <SelectItem value={NONE}>No category</SelectItem>
            </SelectContent>
          </Select>
          <Button disabled={pending || toMove.length === 0 || !target} onClick={move}>
            Move
          </Button>
          {picked.size > 0 ? (
            <Button variant="ghost" disabled={pending} onClick={() => setPicked(new Set())}>
              Clear
            </Button>
          ) : null}
          {waiting ? <span className="basis-full text-small text-fg-muted">{waiting}</span> : null}
        </div>

        {shown.length === 0 && pool.query.trim() && filtered.length > 0 ? (
          <PoolNoMatches pool={pool} filtered={filterCat !== ALL || filterPos !== null} />
        ) : shown.length === 0 ? (
          <p className="rounded-lg bg-bg-raised px-3 py-2 text-body text-fg-muted">
            No player in the pool matches those filters.
          </p>
        ) : (
          <>
          <label className="flex items-center gap-2 px-3 text-small text-fg-muted pointer-coarse:min-h-11">
            <input type="checkbox" checked={allShownPicked} onChange={toggleAllShown} className="size-4" />
            Select all {shown.length} shown
          </label>
          <ul className="flex max-h-[32rem] flex-col gap-1 overflow-y-auto">
            {shown.map((l) => (
              <li key={l.id}>
                <label className="flex items-center gap-3 rounded-lg bg-bg-raised px-3 py-2 pointer-coarse:min-h-11">
                  <input type="checkbox" checked={picked.has(l.id)} onChange={() => togglePick(l.id)} className="size-4" />
                  <span className="min-w-0 flex-1 truncate text-body text-fg">{l.name}</span>
                  {l.status === "kept" ? <Badge variant="secondary">kept</Badge> : null}
                  <Badge variant="outline">{l.position}</Badge>
                  <span className="w-28 shrink-0 truncate text-right text-small text-fg-muted">
                    {l.categoryId ? nameOf.get(l.categoryId) : "—"}
                  </span>
                </label>
              </li>
            ))}
          </ul>
          </>
        )}
      </section>

      {error ? (
        <p className="text-body text-danger" role="alert">{error}</p>
      ) : null}
    </div>
  );
}

"use client";
import { formatCR } from "../lib/engine";
import { MAX_UNDO } from "../lib/undo";
import type { LotRow } from "../lib/snapshot";

/**
 * Inside the admin's undo dialog: how many of the latest sales to undo (1 to
 * MAX_UNDO, only as many as can still be undone), and which players that is.
 * `undoable` is newest first (undoableSales); the first `count` are undone.
 */
export function UndoSalesChoice({ undoable, count, onCount, clubName }: {
  undoable: Pick<LotRow, "id" | "player_name" | "position" | "sold_team_id" | "sold_price_tenths">[];
  count: number;
  onCount: (n: number) => void;
  clubName: (teamId: string | null) => string;
}) {
  return (
    <div className="flex flex-col gap-2 text-body text-fg-body">
      <div role="group" aria-labelledby="undo-count-label" className="flex flex-wrap items-center gap-2">
        <span id="undo-count-label">How many?</span>
        {Array.from({ length: MAX_UNDO }, (_, i) => i + 1).map((n) => (
          <button key={n} type="button" aria-pressed={count === n} disabled={n > undoable.length}
            onClick={() => onCount(n)}
            className={`min-h-11 min-w-11 rounded-lg px-3 tabular-nums disabled:opacity-40 ${count === n ? "bg-accent-blue text-bg" : "bg-bg-hover"}`}>
            {n}
          </button>
        ))}
      </div>
      <ol className="flex flex-col gap-1 text-small">
        {undoable.slice(0, count).map((l) => (
          <li key={l.id} className="flex justify-between gap-2 border-t border-border pt-1">
            <span>{l.player_name ?? "Player"} <span className="text-fg-subtle">{l.position}</span></span>
            <span className="text-right text-fg-muted tabular-nums">{clubName(l.sold_team_id)} · {formatCR(l.sold_price_tenths ?? 0)} CR</span>
          </li>
        ))}
      </ol>
      <p className="text-small text-fg-muted">
        {undoable.length < MAX_UNDO ? `${undoable.length} ${undoable.length === 1 ? "sale" : "sales"} can be undone now. ` : ""}
        Earlier sales stay final after this.
      </p>
    </div>
  );
}

"use client";

import { usePathname, useRouter } from "next/navigation";
import { Diamond, Star } from "lucide-react";
import { updateOwnSquadPlayer } from "./actions";
import type { ActionResult } from "@/server/admin/shared";
import { CAPTAIN_RANKS, captainBadge, captainTitle } from "@/lib/squad-warnings";
import {
  NO_ARMBAND,
  cleanJersey,
  hiddenRowsMessage,
  rowFrom,
  type SquadRowValue,
} from "@/lib/squad-batch";
import { useSquadBatch } from "@/lib/use-squad-batch";
import { cn } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { SaveBar } from "@/components/ui/save-bar";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

const initial: ActionResult = { error: null };

export type EditablePlayer = {
  id: string;
  name: string;
  position: string;
  jerseyNo: number | null;
  captainRank: number | null;
  goals: number;
  assists: number;
  motm: number;
  awards: number;
};

type SaveRow = (formData: FormData) => Promise<ActionResult>;

const saveOwn: SaveRow = (formData) => updateOwnSquadPlayer(initial, formData);

/**
 * A manager's own squad, editable in place.
 *
 * Every shirt number and armband is edited straight on the list and saved
 * together from the bar at the bottom — one Save for the whole team sheet,
 * not one per row. The rest of a player is somebody else's to change, so it
 * is text here rather than a field that looks editable and is not.
 *
 * `players` is the whole squad, so edits survive a search; `visibleIds`
 * narrows what is shown. `saveRow` exists for the visual harness.
 */
export function SquadEditor({
  players,
  shared,
  visibleIds,
  saveRow = saveOwn,
}: {
  players: EditablePlayer[];
  shared: number[];
  visibleIds?: string[];
  saveRow?: SaveRow;
}) {
  const batch = useSquadBatch({
    rows: players.map((player) => ({
      id: player.id,
      value: rowFrom(player.jerseyNo, player.captainRank),
    })),
    save: (id: string, value: SquadRowValue) => {
      const formData = new FormData();
      formData.set("player_id", id);
      formData.set("jersey_no", value.jersey.trim());
      formData.set("captain_rank", value.captain);
      return saveRow(formData);
    },
  });

  const visible = visibleIds ? new Set(visibleIds) : null;
  const shown = visible ? players.filter((player) => visible.has(player.id)) : players;

  // Unsaved (and failed) rows that the search has taken out of sight.
  const hidden = visible ? batch.changed.filter((id) => !visible.has(id)) : [];
  const hiddenFailed = hidden.filter((id) => batch.errorOf(id)).length;
  const hiddenNote = hiddenRowsMessage(hidden.length, hiddenFailed);

  const router = useRouter();
  const pathname = usePathname();
  function clearSearch() {
    /*
      Through the search box's own clear button when it is there, so the box
      empties along with the URL; otherwise the box would keep its text.
    */
    const clear = document.querySelector<HTMLButtonElement>(
      'button[aria-label="Clear search"]',
    );
    if (clear) clear.click();
    else router.replace(pathname, { scroll: false });
  }

  return (
    <div className="flex flex-col">
      {hiddenNote ? (
        <div
          role="status"
          className={cn(
            "mb-3 flex flex-wrap items-center justify-between gap-x-3 gap-y-2 rounded-lg border px-4 py-2 text-body text-fg",
            hiddenFailed > 0 ? "border-danger/40 bg-danger/10" : "border-warning/40 bg-warning/10",
          )}
        >
          <span className="min-w-0">{hiddenNote}</span>
          <Button type="button" variant="outline" size="sm" onClick={clearSearch}>
            Clear search
          </Button>
        </div>
      ) : null}
      <ul className="flex flex-col gap-1">
        {shown.map((player) => {
          const value = batch.valueOf(player.id);
          const clashing =
            !batch.isChanged(player.id) &&
            player.jerseyNo !== null &&
            shared.includes(player.jerseyNo);
          const badge = captainBadge(value.captain === NO_ARMBAND ? null : Number(value.captain));
          const changed = batch.isChanged(player.id);
          const error = batch.errorOf(player.id);
          const errorId = `squad-error-${player.id}`;

          return (
            <li
              key={player.id}
              data-changed={changed || undefined}
              className={cn(
                "flex flex-wrap items-center gap-x-3 gap-y-2 rounded-lg bg-bg-elev px-3 py-2 shadow-e1",
                changed && "ring-1 ring-warning/50",
                error && "ring-1 ring-danger/60",
              )}
            >
              <Input
                value={value.jersey}
                onChange={(event) =>
                  batch.edit(player.id, { jersey: cleanJersey(event.target.value) })
                }
                inputMode="numeric"
                pattern="[0-9]*"
                maxLength={2}
                autoComplete="off"
                enterKeyHint="next"
                placeholder="—"
                disabled={batch.pending}
                aria-label={`Shirt number for ${player.name}`}
                aria-invalid={error ? true : undefined}
                aria-describedby={error ? errorId : undefined}
                className={`tnum w-16 text-center ${clashing ? "border-warning" : ""}`}
              />

              <span className="min-w-0 flex-1 text-body text-fg">
                {player.name}
                {badge ? (
                  <Badge variant="outline" className="ml-2">
                    {badge}
                  </Badge>
                ) : null}
                {changed ? (
                  <Badge variant="warning" className="ml-2">
                    Unsaved
                  </Badge>
                ) : null}
                {clashing ? (
                  <span className="ml-2 text-small text-warning">shirt shared</span>
                ) : null}
              </span>

              {/*
                What they have actually done this season. Silent for a player
                who has done none of it, so the row stays a name rather than a
                line of zeroes.
              */}
              <SeasonMarks player={player} />

              <Badge variant="outline">{player.position}</Badge>

              <Select
                value={value.captain}
                onValueChange={(captain) => batch.edit(player.id, { captain })}
                disabled={batch.pending}
              >
                <SelectTrigger className="w-full sm:w-40" aria-label={`Armband for ${player.name}`}>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value={NO_ARMBAND}>No armband</SelectItem>
                  {CAPTAIN_RANKS.map((rank) => (
                    <SelectItem key={rank} value={String(rank)}>
                      {captainTitle(rank)}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>

              {error ? (
                <p id={errorId} role="alert" className="basis-full text-small text-danger">
                  {error}
                </p>
              ) : null}
            </li>
          );
        })}
      </ul>

      <SaveBar
        count={batch.changed.length}
        onSave={batch.saveAll}
        onDiscard={batch.discard}
        pending={batch.pending}
      />
    </div>
  );
}

/** Goals, assists, man of the match and awards — the same marks as the legend. */
export function SeasonMarks({
  player,
}: {
  player: Pick<EditablePlayer, "goals" | "assists" | "motm" | "awards">;
}) {
  return (
    <span className="flex shrink-0 items-center gap-3 text-small text-fg-muted tabular-nums">
      {player.goals > 0 ? (
        <span title="Goals">
          {player.goals} <span aria-hidden>G</span>
          <span className="sr-only">{player.goals === 1 ? "goal" : "goals"}</span>
        </span>
      ) : null}
      {player.assists > 0 ? (
        <span title="Assists">
          {player.assists} <span aria-hidden>A</span>
          <span className="sr-only">{player.assists === 1 ? "assist" : "assists"}</span>
        </span>
      ) : null}
      {player.motm > 0 ? (
        <span title="Man of the match" className="inline-flex items-center gap-1 text-warning">
          {player.motm}
          <Star className="size-3.5 fill-current" aria-hidden />
          <span className="sr-only">
            man of the match {player.motm === 1 ? "award" : "awards"}
          </span>
        </span>
      ) : null}
      {player.awards > 0 ? (
        <span
          title="Player of the week or tournament"
          className="inline-flex items-center gap-1 text-warning"
        >
          {player.awards}
          <Diamond className="size-3.5 fill-current" aria-hidden />
          <span className="sr-only">
            player of the week or tournament {player.awards === 1 ? "award" : "awards"}
          </span>
        </span>
      ) : null}
    </span>
  );
}

/** The key to the marks above, shown once above the list rather than in a sentence. */
export function SquadLegend() {
  return (
    <ul
      aria-label="Key"
      className="flex flex-wrap items-center gap-x-4 gap-y-1 text-small text-fg-muted"
    >
      <li>
        <span className="font-medium text-fg">G</span> goals
      </li>
      <li>
        <span className="font-medium text-fg">A</span> assists
      </li>
      <li className="inline-flex items-center gap-1">
        <Star className="size-3.5 fill-current text-warning" aria-hidden /> man of the match
      </li>
      <li className="inline-flex items-center gap-1">
        <Diamond className="size-3.5 fill-current text-warning" aria-hidden /> player of the
        week or tournament
      </li>
      <li className="text-fg-subtle">This season.</li>
    </ul>
  );
}

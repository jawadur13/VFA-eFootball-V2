"use client";

import { useTransition } from "react";
import { toast } from "sonner";
import { updateOwnSquadPlayer } from "./actions";
import type { ActionResult } from "@/server/admin/shared";
import { CAPTAIN_RANKS, captainBadge, captainTitle } from "@/lib/squad-warnings";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

const initial: ActionResult = { error: null };
const NONE = "none";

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

/**
 * A manager's own squad, editable in place.
 *
 * One row, one form, one Save — no dialog between a shirt number and the
 * number you meant. The rest of a player is somebody else's to change, so it
 * is text here rather than a field that looks editable and is not.
 */
export function SquadEditor({
  players,
  shared,
}: {
  players: EditablePlayer[];
  shared: number[];
}) {
  const [pending, startTransition] = useTransition();

  function save(formData: FormData, name: string) {
    startTransition(async () => {
      const result = await updateOwnSquadPlayer(initial, formData);
      if (result.error) toast.error(result.error);
      else toast.success(`${name} saved.`);
    });
  }

  return (
    <ul className="flex flex-col gap-1">
      {players.map((player) => {
        const clashing = player.jerseyNo !== null && shared.includes(player.jerseyNo);
        const badge = captainBadge(player.captainRank);

        return (
          <li key={player.id}>
            <form
              action={(formData) => {
                formData.set("player_id", player.id);
                save(formData, player.name);
              }}
              className="flex flex-wrap items-center gap-3 rounded-lg bg-bg-elev px-3 py-2 shadow-e1"
            >
              <Input
                name="jersey_no"
                defaultValue={player.jerseyNo ?? ""}
                placeholder="—"
                aria-label={`Shirt number for ${player.name}`}
                className={`tnum w-16 text-center ${clashing ? "border-warning" : ""}`}
              />

              <span className="min-w-0 flex-1 text-body text-fg">
                {player.name}
                {badge ? (
                  <Badge variant="outline" className="ml-2">
                    {badge}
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
              <span className="flex shrink-0 items-center gap-3 text-small text-fg-muted tabular-nums">
                {player.goals > 0 ? <span title="Goals">{player.goals} G</span> : null}
                {player.assists > 0 ? (
                  <span title="Assists">{player.assists} A</span>
                ) : null}
                {player.motm > 0 ? (
                  <span
                    role="img"
                    aria-label={`${player.motm} man of the match ${player.motm === 1 ? "award" : "awards"}`}
                    title="Man of the match"
                    className="text-warning"
                  >
                    <span aria-hidden>{player.motm} ★</span>
                  </span>
                ) : null}
                {player.awards > 0 ? (
                  <span
                    role="img"
                    aria-label={`${player.awards} player of the week or tournament ${player.awards === 1 ? "award" : "awards"}`}
                    title="Player of the week or tournament"
                    className="text-warning"
                  >
                    <span aria-hidden>{player.awards} ◆</span>
                  </span>
                ) : null}
              </span>

              <Badge variant="outline">{player.position}</Badge>

              <Select
                name="captain_rank"
                defaultValue={player.captainRank ? String(player.captainRank) : NONE}
              >
                <SelectTrigger className="w-full sm:w-40" aria-label={`Armband for ${player.name}`}>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value={NONE}>No armband</SelectItem>
                  {CAPTAIN_RANKS.map((rank) => (
                    <SelectItem key={rank} value={String(rank)}>
                      {captainTitle(rank)}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>

              <Button type="submit" size="sm" variant="outline" disabled={pending}>
                Save
              </Button>
            </form>
          </li>
        );
      })}
    </ul>
  );
}

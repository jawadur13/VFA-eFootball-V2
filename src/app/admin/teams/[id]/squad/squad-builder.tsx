"use client";

import { useId, useState, useTransition } from "react";
import { toast } from "sonner";
import { X } from "lucide-react";
import {
  addToSquad,
  createIntoSquad,
  removeFromSquad,
  updateSquadPlayer,
} from "./actions";
import type { ActionResult } from "@/server/admin/shared";
import { PlayerPicker } from "@/components/admin/player-picker";
import {
  CAPTAIN_RANKS,
  captainBadge,
  captainTitle,
  jerseyWarning,
  sharedNumbers,
} from "@/lib/squad-warnings";
import type { SearchResult } from "@/app/admin/players/search-actions";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

const POSITIONS = ["GK", "DF", "MF", "FW"] as const;
const initial: ActionResult = { error: null };
const NONE = "none";

export type SquadPlayer = {
  id: string;
  name: string;
  disambiguator: string | null;
  position: string;
  jersey_no: number | null;
  captain_rank: number | null;
};

/**
 * A squad, built by searching rather than by typing.
 *
 * The picker is the only way in, so a player who already exists cannot be
 * created a second time by accident — and the squad below it is the whole
 * club, editable in place, with no dialog between a shirt number and the
 * number you meant.
 */
export function SquadBuilder({
  teamId,
  players,
}: {
  teamId: string;
  players: SquadPlayer[];
}) {
  const [pending, startTransition] = useTransition();
  const uid = useId();
  const [creating, setCreating] = useState<string | null>(null);
  const inSquad = new Set(players.map((player) => player.id));

  const numbered = players.map((player) => ({ jerseyNo: player.jersey_no }));
  const warning = jerseyWarning(numbered);
  const shared = sharedNumbers(numbered);

  function run(action: typeof addToSquad, formData: FormData, success: string) {
    startTransition(async () => {
      const result = await action(initial, formData);
      if (result.error) toast.error(result.error);
      else toast.success(success);
    });
  }

  function pick(player: SearchResult) {
    const form = new FormData();
    form.set("team_id", teamId);
    form.set("player_id", player.id);
    run(addToSquad, form, `${player.name} added.`);
  }

  return (
    <div className="flex flex-col gap-6">
      <section className="flex flex-col gap-3 rounded-xl bg-bg-elev p-4 shadow-e1">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="text-subtitle font-display text-fg">Add a player</h2>
          <span className="text-small text-fg-subtle">
            Search the whole pool — free agents and players at other clubs
          </span>
        </div>

        <PlayerPicker
          onPick={pick}
          onCreate={(name) => setCreating(name)}
          disabledIds={inSquad}
          placeholder="Type a name…"
        />

        {creating ? (
          <form
            action={(formData) => {
              formData.set("team_id", teamId);
              run(createIntoSquad, formData, `${creating} created.`);
              setCreating(null);
            }}
            className="flex flex-wrap items-end gap-3 rounded-lg bg-bg-raised p-3"
          >
            <div className="flex flex-col gap-1">
              <Label htmlFor={`${uid}-name`} className="text-small">Name</Label>
              <Input id={`${uid}-name`} name="name" defaultValue={creating} className="w-full sm:w-56" required />
            </div>
            <div className="flex flex-col gap-1">
              <Label htmlFor={`${uid}-position`} className="text-small">Position</Label>
              <Select name="position" defaultValue="MF">
                <SelectTrigger id={`${uid}-position`} className="w-32">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {POSITIONS.map((position) => (
                    <SelectItem key={position} value={position}>
                      {position}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="flex flex-col gap-1">
              <Label htmlFor={`${uid}-note`} className="text-small">
                Note{" "}
                <span className="text-fg-subtle">(only to tell namesakes apart)</span>
              </Label>
              <Input
                id={`${uid}-note`}
                name="disambiguator"
                placeholder="Juventus"
                className="w-full sm:w-40"
                maxLength={40}
              />
            </div>
            <Button type="submit" disabled={pending}>
              Create and sign
            </Button>
            <Button type="button" variant="ghost" onClick={() => setCreating(null)}>
              Cancel
            </Button>
          </form>
        ) : null}
      </section>

      <section className="flex flex-col gap-3">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="text-subtitle font-display text-fg">Squad</h2>
          <span className="text-small text-fg-subtle">
            {players.length} player{players.length === 1 ? "" : "s"}
            {/* A count, never a limit — a draft passes through every number. */}
            {players.length > 0 && players.length < 24
              ? " · squads are usually 24 or more"
              : ""}
          </span>
        </div>

        {warning ? (
          <p
            role="status"
            className="rounded-lg border border-warning/40 bg-warning/10 px-4 py-3 text-body text-fg"
          >
            {warning} Allowed, and saved — but worth a look before matchday.
          </p>
        ) : null}

        {players.length === 0 ? (
          <p className="rounded-xl bg-bg-elev p-6 text-center text-body text-fg-muted shadow-e1">
            Nobody yet. Search above, or paste a whole squad from the club page.
          </p>
        ) : (
          <ul className="flex flex-col gap-1">
            {players.map((player) => (
              <li
                key={player.id}
                className="flex flex-wrap items-center gap-3 rounded-lg bg-bg-elev px-3 py-2 shadow-e1"
              >
                <span className="min-w-0 flex-1 text-body text-fg">
                  {player.name}
                  {player.disambiguator ? (
                    <span className="ml-2 text-small text-fg-subtle">
                      {player.disambiguator}
                    </span>
                  ) : null}
                  {captainBadge(player.captain_rank) ? (
                    <Badge variant="outline" className="ml-2">
                      {captainBadge(player.captain_rank)}
                    </Badge>
                  ) : null}
                  {player.jersey_no !== null && shared.includes(player.jersey_no) ? (
                    <span className="ml-2 text-small text-warning">shirt shared</span>
                  ) : null}
                </span>

                <form
                  action={(formData) => {
                    formData.set("team_id", teamId);
                    formData.set("player_id", player.id);
                    run(updateSquadPlayer, formData, "Saved.");
                  }}
                  className="flex items-center gap-2"
                >
                  <Select name="position" defaultValue={player.position}>
                    <SelectTrigger className="w-20" aria-label={`Position for ${player.name}`}>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {POSITIONS.map((position) => (
                        <SelectItem key={position} value={position}>
                          {position}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <Input
                    name="jersey_no"
                    defaultValue={player.jersey_no ?? ""}
                    placeholder="—"
                    aria-label={`Shirt number for ${player.name}`}
                    className={`w-16 text-center ${
                      player.jersey_no !== null && shared.includes(player.jersey_no)
                        ? "border-warning"
                        : ""
                    }`}
                  />
                  <Select
                    name="captain_rank"
                    defaultValue={
                      player.captain_rank ? String(player.captain_rank) : NONE
                    }
                  >
                    <SelectTrigger className="w-36" aria-label={`Armband for ${player.name}`}>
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

                <form
                  action={(formData) => {
                    formData.set("team_id", teamId);
                    formData.set("player_id", player.id);
                    run(removeFromSquad, formData, `${player.name} released.`);
                  }}
                >
                  <Button
                    type="submit"
                    size="sm"
                    variant="ghost"
                    disabled={pending}
                    aria-label={`Release ${player.name}`}
                  >
                    <X className="size-4" aria-hidden />
                  </Button>
                </form>
              </li>
            ))}
          </ul>
        )}

        <p className="text-small text-fg-subtle">
          Releasing keeps the player and everything they have ever done — they become a
          free agent, ready for the next draft.
        </p>
      </section>
    </div>
  );
}

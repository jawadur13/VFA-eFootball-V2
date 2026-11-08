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
import { NO_ARMBAND, cleanJersey, rowFrom, type SquadRowValue } from "@/lib/squad-batch";
import { useSquadBatch } from "@/lib/use-squad-batch";
import type { SearchResult } from "@/app/admin/players/search-actions";
import { cn } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { ConfirmAction } from "@/components/ui/confirm-action";
import { SaveBar } from "@/components/ui/save-bar";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

const POSITIONS = ["GK", "DF", "MF", "FW"] as const;
const initial: ActionResult = { error: null };

export type SquadPlayer = {
  id: string;
  name: string;
  disambiguator: string | null;
  position: string;
  jersey_no: number | null;
  captain_rank: number | null;
};

type Action = (prev: ActionResult, formData: FormData) => Promise<ActionResult>;

/** The four actions, swappable so the visual harness can run without a database. */
export type SquadActions = {
  add: Action;
  create: Action;
  remove: Action;
  update: Action;
};

const serverActions: SquadActions = {
  add: addToSquad,
  create: createIntoSquad,
  remove: removeFromSquad,
  update: updateSquadPlayer,
};

/**
 * A squad, built by searching rather than by typing.
 *
 * The picker is the only way in, so a player who already exists cannot be
 * created a second time by accident — and the squad below it is the whole
 * club, editable in place. Shirt numbers, positions and armbands are edited
 * on the list and saved together from the bar at the bottom.
 */
export function SquadBuilder({
  teamId,
  players,
  actions = serverActions,
}: {
  teamId: string;
  players: SquadPlayer[];
  actions?: SquadActions;
}) {
  const [pending, startTransition] = useTransition();
  const uid = useId();
  const [creating, setCreating] = useState<string | null>(null);
  const [createError, setCreateError] = useState<string | null>(null);
  const inSquad = new Set(players.map((player) => player.id));

  const numbered = players.map((player) => ({ jerseyNo: player.jersey_no }));
  const warning = jerseyWarning(numbered);
  const shared = sharedNumbers(numbered);

  const batch = useSquadBatch({
    rows: players.map((player) => ({
      id: player.id,
      value: rowFrom(player.jersey_no, player.captain_rank, player.position),
    })),
    save: (id: string, value: SquadRowValue) => {
      const formData = new FormData();
      formData.set("team_id", teamId);
      formData.set("player_id", id);
      formData.set("position", value.position ?? "");
      formData.set("jersey_no", value.jersey.trim());
      formData.set("captain_rank", value.captain);
      return actions.update(initial, formData);
    },
  });

  function pick(player: SearchResult) {
    const form = new FormData();
    form.set("team_id", teamId);
    form.set("player_id", player.id);
    startTransition(async () => {
      const result = await actions.add(initial, form);
      if (result.error) toast.error(result.error);
      else toast.success(`${player.name} added.`);
    });
  }

  function startCreating(name: string) {
    setCreateError(null);
    setCreating(name);
  }

  /*
    Submitted by hand rather than through `action=`, which resets the form
    when it finishes — on an error the admin's typing has to still be there.
    The form only closes once the player exists.
  */
  function create(form: HTMLFormElement) {
    const formData = new FormData(form);
    formData.set("team_id", teamId);
    const name = String(formData.get("name") ?? "").trim();
    setCreateError(null);
    startTransition(async () => {
      let result: ActionResult;
      try {
        result = await actions.create(initial, formData);
      } catch {
        result = { error: "Something went wrong. Nobody was created." };
      }
      if (result.error) {
        setCreateError(result.error);
        return;
      }
      setCreating(null);
      toast.success(`${name} created and signed.`);
    });
  }

  function release(player: SquadPlayer) {
    const formData = new FormData();
    formData.set("team_id", teamId);
    formData.set("player_id", player.id);
    return actions.remove(initial, formData);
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
          onCreate={startCreating}
          disabledIds={inSquad}
          placeholder="Type a name…"
        />

        {creating !== null ? (
          <form
            key={creating}
            onSubmit={(event) => {
              event.preventDefault();
              create(event.currentTarget);
            }}
            aria-describedby={createError ? `${uid}-create-error` : undefined}
            className="flex flex-wrap items-end gap-3 rounded-lg bg-bg-raised p-3"
          >
            <div className="flex w-full flex-col gap-1 sm:w-56">
              <Label htmlFor={`${uid}-name`} className="text-small">Name</Label>
              <Input id={`${uid}-name`} name="name" defaultValue={creating} required />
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
            <div className="flex min-w-0 flex-1 flex-col gap-1 sm:max-w-56">
              <Label htmlFor={`${uid}-note`} className="text-small">
                Note{" "}
                <span className="text-fg-subtle">(only to tell namesakes apart)</span>
              </Label>
              <Input
                id={`${uid}-note`}
                name="disambiguator"
                placeholder="Juventus"
                maxLength={40}
              />
            </div>
            <div className="flex flex-wrap gap-2">
              <Button type="submit" disabled={pending} aria-busy={pending || undefined}>
                {pending ? "Creating…" : "Create and sign"}
              </Button>
              <Button
                type="button"
                variant="ghost"
                disabled={pending}
                onClick={() => {
                  setCreating(null);
                  setCreateError(null);
                }}
              >
                Cancel
              </Button>
            </div>
            {createError ? (
              <p
                id={`${uid}-create-error`}
                role="alert"
                className="basis-full text-small text-danger"
              >
                {createError}
              </p>
            ) : null}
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
            {players.map((player) => {
              const value = batch.valueOf(player.id);
              const changed = batch.isChanged(player.id);
              const error = batch.errorOf(player.id);
              const errorId = `${uid}-error-${player.id}`;
              const badge = captainBadge(
                value.captain === NO_ARMBAND ? null : Number(value.captain),
              );
              const clashing =
                !changed && player.jersey_no !== null && shared.includes(player.jersey_no);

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
                  <span className="min-w-0 flex-1 basis-40 text-body text-fg">
                    {player.name}
                    {player.disambiguator ? (
                      <span className="ml-2 text-small text-fg-subtle">
                        {player.disambiguator}
                      </span>
                    ) : null}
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
                    On a phone the controls drop under the name and the release
                    button stays beside it, instead of the row running off the
                    screen.
                  */}
                  <div className="flex flex-wrap items-center gap-2 max-sm:order-last max-sm:basis-full">
                    <Select
                      value={value.position}
                      onValueChange={(position) => batch.edit(player.id, { position })}
                      disabled={batch.pending}
                    >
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
                      className={cn("tnum w-16 text-center", clashing && "border-warning")}
                    />
                    <Select
                      value={value.captain}
                      onValueChange={(captain) => batch.edit(player.id, { captain })}
                      disabled={batch.pending}
                    >
                      <SelectTrigger className="w-36" aria-label={`Armband for ${player.name}`}>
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
                  </div>

                  <ConfirmAction
                      trigger={
                        <Button
                          type="button"
                          size="sm"
                          variant="ghost"
                          disabled={pending || batch.pending}
                          aria-label={`Release ${player.name}`}
                          className="text-fg-muted hover:text-danger"
                        >
                          <X className="size-4" aria-hidden />
                        </Button>
                      }
                      title={`Release ${player.name}?`}
                      body={
                        <>
                          {player.name} leaves this squad and becomes a free agent. Their
                          record stays.
                          {player.captain_rank
                            ? ` They lose the ${captainTitle(player.captain_rank)?.toLowerCase()}'s armband.`
                            : ""}
                          {changed ? " Their unsaved edits here are dropped." : ""}
                        </>
                      }
                      confirmLabel="Release"
                      pendingLabel="Releasing…"
                      onConfirm={() => release(player)}
                      successMessage={`${player.name} released.`}
                    />

                  {error ? (
                    <p id={errorId} role="alert" className="order-last basis-full text-small text-danger">
                      {error}
                    </p>
                  ) : null}
                </li>
              );
            })}
          </ul>
        )}

        <p className="text-small text-fg-subtle">
          Releasing keeps the player and everything they have ever done — they become a
          free agent, ready for the next draft.
        </p>

        <SaveBar
          count={batch.changed.length}
          onSave={batch.saveAll}
          onDiscard={batch.discard}
          pending={batch.pending}
        />
      </section>
    </div>
  );
}

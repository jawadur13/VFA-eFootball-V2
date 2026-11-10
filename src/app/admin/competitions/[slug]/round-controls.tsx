"use client";

import { useId, useState } from "react";
import { Plus } from "lucide-react";
import { createRound, updateRound, deleteRound, assignRoundToGameweek } from "./fixtures-actions";
import { DeleteButton } from "@/components/delete-button";
import { ConfirmAction } from "@/components/ui/confirm-action";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useToastAction } from "@/components/admin/use-toast-action";
import { weekSetMessage } from "@/lib/fixture-feedback";
import { type RoundOption, type GameweekOption } from "./fixtures-shared";

const roundName = (round: RoundOption) => round.label ?? `Round ${round.number}`;

// Add a new round to a stage.
export function CreateRound({ slug, stageId }: { slug: string; stageId: string }) {
  const uid = useId();
  const [action, pending, error] = useToastAction(
    createRound,
    (f) => `${String(f.get("label") ?? "").trim() || `Round ${f.get("number")}`} added.`,
    { errorToast: false },
  );
  return (
    <form action={action} className="flex flex-wrap items-end gap-2">
      <input type="hidden" name="stage_id" value={stageId} />
      <input type="hidden" name="slug" value={slug} />
      <div className="flex flex-col gap-1">
        <Label htmlFor={`${uid}-number`} className="text-small">No.</Label>
        <Input
          id={`${uid}-number`}
          name="number"
          type="number"
          min={1}
          placeholder="1"
          className="w-16"
          required
        />
      </div>
      <div className="flex flex-col gap-1">
        <Label htmlFor={`${uid}-label`} className="text-small">Label (optional)</Label>
        <Input id={`${uid}-label`} name="label" placeholder="Round 1" className="w-36" />
      </div>
      <Button type="submit" variant="secondary" size="sm" disabled={pending}>
        <Plus className="size-4" />
        Round
      </Button>
      {error ? (
        <p role="alert" className="w-full text-small text-danger">
          {error}
        </p>
      ) : null}
    </form>
  );
}

// Rename / renumber an existing round.
export function EditRound({ slug, round }: { slug: string; round: RoundOption }) {
  const uid = useId();
  const [action, pending, error] = useToastAction(updateRound, "Round renamed.", {
    errorToast: false,
  });
  const [open, setOpen] = useState(false);
  if (!open) {
    return (
      <Button
        type="button"
        variant="ghost"
        size="sm"
        onClick={() => setOpen(true)}
        aria-label={`Rename ${roundName(round)}`}
      >
        Rename
      </Button>
    );
  }
  return (
    <form action={action} className="flex flex-wrap items-end gap-2">
      <input type="hidden" name="id" value={round.id} />
      <input type="hidden" name="slug" value={slug} />
      <Label htmlFor={`${uid}-number`} className="sr-only">
        Round number
      </Label>
      <Input
        id={`${uid}-number`}
        name="number"
        type="number"
        min={1}
        defaultValue={round.number}
        className="w-16"
        required
      />
      <Label htmlFor={`${uid}-label`} className="sr-only">
        Round label
      </Label>
      <Input
        id={`${uid}-label`}
        name="label"
        defaultValue={round.label ?? ""}
        placeholder={`Round ${round.number}`}
        className="w-36"
      />
      <Button type="submit" variant="secondary" size="sm" disabled={pending}>
        Save
      </Button>
      {error ? (
        <p role="alert" className="w-full text-small text-danger">
          {error}
        </p>
      ) : null}
    </form>
  );
}

// Delete a round (matches fall back to Unassigned via ON DELETE SET NULL).
export function DeleteRound({ slug, round }: { slug: string; round: RoundOption }) {
  return (
    <DeleteButton
      action={deleteRound}
      id={round.id}
      fields={{ slug }}
      label={`round ${roundName(round)}`}
      description="Its matches stay, and move to Unassigned."
      successMessage="Round deleted."
    />
  );
}

const NONE = "__none__";

/**
 * Bulk-assign every match in a round to a competition week.
 *
 * The parent keys this on the round's current week, so a save that changes it
 * remounts the picker on the new value instead of leaving it on the old one.
 * A mixed round (matches in different weeks) starts on no choice at all, so
 * "Unassigned" is a real change there: it clears every week at once.
 */
export function AssignRoundToGameweek({
  slug,
  round,
  gameweeks,
  currentWeekId,
  mixed = false,
  settable,
}: {
  slug: string;
  round: RoundOption;
  gameweeks: GameweekOption[];
  currentWeekId: string | null;
  /** The round's matches are in more than one week. */
  mixed?: boolean;
  /** How many matches "Set week" writes — for the success message. */
  settable: number;
}) {
  const initialWeek = mixed ? "" : (currentWeekId ?? NONE);
  const [weekId, setWeekId] = useState(initialWeek);
  const [action, pending, error] = useToastAction(
    assignRoundToGameweek,
    weekSetMessage(settable, false),
    { errorToast: false },
  );
  const changed = weekId !== "" && weekId !== initialWeek;
  const name = roundName(round);

  function clearWeeks() {
    const formData = new FormData();
    formData.set("round_id", round.id);
    formData.set("slug", slug);
    formData.set("gameweek_id", NONE);
    return assignRoundToGameweek({ error: null }, formData);
  }

  return (
    <form action={action} className="flex flex-wrap items-center gap-2">
      <input type="hidden" name="round_id" value={round.id} />
      <input type="hidden" name="slug" value={slug} />
      <input type="hidden" name="gameweek_id" value={weekId} />
      <Select value={weekId} onValueChange={(v) => setWeekId(v)} disabled={pending}>
        <SelectTrigger className="w-full sm:w-48" aria-label={`Gameweek for ${name}`}>
          <SelectValue placeholder={mixed ? "Mixed weeks" : "Assign to Gameweek"} />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value={NONE}>Unassigned</SelectItem>
          {gameweeks.map((w) => (
            <SelectItem key={w.id} value={w.id}>
              {w.label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
      {weekId === NONE && changed ? (
        <ConfirmAction
          trigger={
            <Button type="button" variant="secondary" size="sm" disabled={pending}>
              Set week
            </Button>
          }
          title={`Clear the Gameweek from ${name}?`}
          body="Every match in this round goes back to no Gameweek. Legs keep their own."
          confirmLabel="Clear weeks"
          pendingLabel="Clearing…"
          onConfirm={clearWeeks}
          successMessage={weekSetMessage(settable, true)}
        />
      ) : (
        <Button type="submit" variant="secondary" size="sm" disabled={pending || !changed}>
          Set week
        </Button>
      )}
      {error ? (
        <p role="alert" className="w-full text-small text-danger">
          {error}
        </p>
      ) : null}
    </form>
  );
}

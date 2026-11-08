"use client";

import { useId, useState } from "react";
import { Plus } from "lucide-react";
import { createRound, updateRound, deleteRound, assignRoundToGameweek } from "./fixtures-actions";
import { DeleteButton } from "@/components/delete-button";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useToastAction, type RoundOption, type GameweekOption } from "./fixtures-shared";

// Add a new round to a stage.
export function CreateRound({ slug, stageId }: { slug: string; stageId: string }) {
  const uid = useId();
  const [action, pending] = useToastAction(createRound);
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
    </form>
  );
}

// Rename / renumber an existing round.
export function EditRound({ slug, round }: { slug: string; round: RoundOption }) {
  const [action, pending] = useToastAction(updateRound);
  const [open, setOpen] = useState(false);
  if (!open) {
    return (
      <Button
        type="button"
        variant="ghost"
        size="sm"
        onClick={() => setOpen(true)}
      >
        Rename
      </Button>
    );
  }
  return (
    <form action={action} className="flex flex-wrap items-end gap-2">
      <input type="hidden" name="id" value={round.id} />
      <input type="hidden" name="slug" value={slug} />
      <Input
        name="number"
        type="number"
        min={1}
        defaultValue={round.number}
        className="w-16"
        required
      />
      <Input name="label" defaultValue={round.label ?? ""} className="w-36" />
      <Button type="submit" variant="secondary" size="sm" disabled={pending}>
        Save
      </Button>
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
      label={`round ${round.label ?? `Round ${round.number}`}`}
      description="Its matches stay, and move to Unassigned."
      successMessage="Round deleted."
    />
  );
}

// Bulk-assign every match in a round to a competition week.
export function AssignRoundToGameweek({
  slug,
  round,
  gameweeks,
  currentWeekId,
}: {
  slug: string;
  round: RoundOption;
  gameweeks: GameweekOption[];
  currentWeekId: string | null;
}) {
  const initialWeek = currentWeekId ?? "__none__";
  const [weekId, setWeekId] = useState(initialWeek);
  const [action, pending] = useToastAction(assignRoundToGameweek);
  const changed = weekId !== initialWeek;
  return (
    <form
      action={action}
      onSubmit={(e) => {
        if (
          weekId === "__none__" &&
          !window.confirm("Remove the Gameweek from every match in this round?")
        )
          e.preventDefault();
      }}
      className="flex flex-wrap items-center gap-2"
    >
      <input type="hidden" name="round_id" value={round.id} />
      <input type="hidden" name="slug" value={slug} />
      <input type="hidden" name="gameweek_id" value={weekId} />
      <Select
        value={weekId}
        onValueChange={(v) => setWeekId(v)}
        disabled={pending}
      >
        <SelectTrigger className="w-full sm:w-48">
          <SelectValue placeholder="Assign to Gameweek" />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="__none__">Unassigned</SelectItem>
          {gameweeks.map((w) => (
            <SelectItem key={w.id} value={w.id}>
              {w.label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
      <Button type="submit" variant="secondary" size="sm" disabled={pending || !changed}>
        Set week
      </Button>
    </form>
  );
}

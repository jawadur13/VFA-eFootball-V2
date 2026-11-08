"use client";

import { useState, useTransition } from "react";
import { MinusCircle, PlusCircle, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { addAdjustment, removeAdjustment } from "./adjustment-actions";
import type { ActionResult } from "@/server/admin/shared";
import type { AdjustableTable, ExistingAdjustment } from "@/server/admin/adjustments";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { ConfirmAction } from "@/components/ui/confirm-action";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { formatLeague } from "@/lib/league-time";

const initial: ActionResult = { error: null };

/**
 * Docking points, and lifting a ruling (rulebook §15.2).
 *
 * The form takes a positive number and a direction rather than a signed value,
 * so nobody has to decide whether a three-point deduction is typed as 3 or -3.
 */
export function AdjustmentsPanel({
  tables,
  adjustments,
}: {
  tables: AdjustableTable[];
  adjustments: ExistingAdjustment[];
}) {
  const [tableKey, setTableKey] = useState(tables[0]?.key ?? "");
  const [teamId, setTeamId] = useState("");
  const [direction, setDirection] = useState<"deduct" | "award">("deduct");
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  const table = tables.find((candidate) => candidate.key === tableKey);
  const labelFor = (key: string) => {
    const found = tables.find((candidate) => candidate.key === key);
    return found ? `${found.competitionName} — ${found.label}` : "a table that no longer exists";
  };

  function submit(formData: FormData) {
    if (!table) return;
    formData.set("stage_id", table.stageId);
    formData.set("group_id", table.groupId ?? "");
    startTransition(async () => {
      const result = await addAdjustment(initial, formData);
      if (result.error) {
        setError(result.error);
      } else {
        setError(null);
        setTeamId("");
        toast.success("Points adjusted — the table has re-ranked.");
      }
    });
  }

  function lift(id: string) {
    const formData = new FormData();
    formData.set("id", id);
    return removeAdjustment(initial, formData);
  }

  if (tables.length === 0) {
    return (
      <p className="rounded-xl bg-bg-elev shadow-e1 p-6 text-body text-fg-muted">
        No table to adjust yet. Points can only be docked where standings exist —
        a league, group or Swiss stage with results in it.
      </p>
    );
  }

  return (
    <div className="flex flex-col gap-4">
      <form action={submit} className="flex flex-col gap-4 rounded-xl bg-bg-elev shadow-e1 p-4">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div className="flex flex-col gap-2">
            <Label htmlFor="adjust-table">Table</Label>
            <Select
              value={tableKey}
              onValueChange={(next) => {
                setTableKey(next);
                setTeamId("");
              }}
            >
              <SelectTrigger id="adjust-table" className="w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {tables.map((candidate) => (
                  <SelectItem key={candidate.key} value={candidate.key}>
                    {candidate.competitionName} — {candidate.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="flex flex-col gap-2">
            <Label htmlFor="adjust-team">Club</Label>
            <Select name="team_id" value={teamId} onValueChange={setTeamId}>
              <SelectTrigger id="adjust-team" className="w-full">
                <SelectValue placeholder="Choose a club" />
              </SelectTrigger>
              <SelectContent>
                {(table?.teams ?? []).map((team) => (
                  <SelectItem key={team.id} value={team.id}>
                    {team.name} — {team.totalPoints} pts
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-[auto_auto_1fr]">
          <div className="flex flex-col gap-2">
            <Label htmlFor="adjust-direction">Action</Label>
            <Select
              name="direction"
              value={direction}
              onValueChange={(next) => setDirection(next === "award" ? "award" : "deduct")}
            >
              <SelectTrigger id="adjust-direction" className="w-full sm:w-36">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="deduct">Deduct</SelectItem>
                <SelectItem value="award">Award</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <div className="flex flex-col gap-2">
            <Label htmlFor="adjust-points">Points</Label>
            <Input
              id="adjust-points"
              name="points"
              type="number"
              min={1}
              max={100}
              defaultValue={3}
              required
              className="w-full sm:w-24"
            />
          </div>

          <div className="flex flex-col gap-2">
            <Label htmlFor="adjust-reason">Reason</Label>
            <Input
              id="adjust-reason"
              name="reason"
              placeholder="Fielding an ineligible player"
              required
            />
          </div>
        </div>

        <p className="text-small text-fg-subtle">
          The reason appears under the public table. Write it for a reader, not
          for the record.
        </p>

        {error ? (
          <p className="text-body text-danger" role="alert">
            {error}
          </p>
        ) : null}

        <div>
          <Button type="submit" disabled={pending || !teamId}>
            {direction === "award" ? (
              <PlusCircle className="size-4" aria-hidden="true" />
            ) : (
              <MinusCircle className="size-4" aria-hidden="true" />
            )}
            {pending ? "Applying…" : "Apply"}
          </Button>
        </div>
      </form>

      {adjustments.length === 0 ? (
        <p className="text-body text-fg-subtle">No points have been adjusted this season.</p>
      ) : (
        <ul className="flex flex-col gap-2">
          {adjustments.map((adjustment) => (
            <li
              key={adjustment.id}
              className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-bg-elev shadow-e1 px-4 py-3"
            >
              <div className="flex flex-col gap-1">
                <span className="flex flex-wrap items-center gap-2">
                  <span className="font-medium text-fg">{adjustment.teamName}</span>
                  <Badge variant={adjustment.points < 0 ? "destructive" : "secondary"}>
                    {adjustment.points > 0 ? "+" : ""}
                    {adjustment.points}
                  </Badge>
                  <span className="text-small text-fg-subtle">
                    {labelFor(adjustment.key)}
                  </span>
                </span>
                <span className="text-body text-fg-muted">{adjustment.reason}</span>
                <span className="text-small text-fg-subtle">
                  {formatLeague(adjustment.createdAt, "date")}
                  {adjustment.by ? ` · ${adjustment.by}` : ""}
                </span>
              </div>
              <ConfirmAction
                trigger={
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    disabled={pending}
                    aria-label={`Lift the ruling on ${adjustment.teamName}`}
                  >
                    <Trash2 className="size-4" aria-hidden="true" />
                    Lift
                  </Button>
                }
                title={`Lift the ${Math.abs(adjustment.points)}-point ${adjustment.points < 0 ? "deduction from" : "award to"} ${adjustment.teamName}?`}
                body={`${labelFor(adjustment.key)}: “${adjustment.reason}”. The table re-ranks without it, and the note under the public table goes.`}
                confirmLabel="Lift ruling"
                pendingLabel="Lifting…"
                onConfirm={() => lift(adjustment.id)}
                successMessage="Ruling lifted."
              />
            </li>
          ))}
        </ul>
      )}

      <p className="flex items-start gap-2 text-small text-fg-subtle">
        <PlusCircle className="mt-0.5 size-3.5 shrink-0" />
        Adjustments survive every later result: the table is rebuilt from the
        matches each time a score is entered, and these are folded back in.
      </p>
    </div>
  );
}

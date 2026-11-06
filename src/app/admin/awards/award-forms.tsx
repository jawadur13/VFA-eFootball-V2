"use client";

import { useActionState, useId, useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { savePlayerAward } from "./actions";
import type { ActionResult } from "@/server/admin/shared";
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

const initial: ActionResult = { error: null };

function useToastAction(action: typeof savePlayerAward, success: string) {
  const [state, formAction, pending] = useActionState(action, initial);
  const seen = useRef(state);
  useEffect(() => {
    if (state === seen.current) return;
    seen.current = state;
    if (state.error) toast.error(state.error);
    else toast.success(success);
  }, [state, success]);
  return [formAction, pending] as const;
}

/**
 * One award, with the round's or the tournament's evidence beside it.
 *
 * The candidates are buttons rather than a pre-filled answer: pressing one
 * fills the picker, which still holds every player. That difference is the
 * whole design — the screen offers, the admin decides.
 */
export function AwardForm({
  kind,
  parentId,
  players,
  candidates,
  current,
  currentName,
  note,
}: {
  kind: "player_of_the_week" | "player_of_the_tournament";
  parentId: string;
  players: { id: string; name: string; team: string }[];
  candidates: { id: string; name: string; team: string; why: string }[];
  current: string | null;
  currentName: string | null;
  note: string | null;
}) {
  const uid = useId();
  const NONE = "__none__";
  const [playerId, setPlayerId] = useState(current ?? NONE);
  const [action, pending] = useToastAction(savePlayerAward, "Award saved.");

  return (
    <form action={action} className="flex flex-col gap-3">
      <input type="hidden" name="kind" value={kind} />
      <input type="hidden" name="parent_id" value={parentId} />
      <input type="hidden" name="player_id" value={playerId === NONE ? "" : playerId} />

      {candidates.length > 0 ? (
        <div className="flex flex-col gap-1.5">
          <span className="text-small text-fg-subtle">Who did most</span>
          <div className="flex flex-wrap gap-1.5">
            {candidates.map((candidate) => (
              <button
                key={candidate.id}
                type="button"
                onClick={() => setPlayerId(candidate.id)}
                className={`rounded-full px-3 py-1 text-small transition-colors ${
                  playerId === candidate.id
                    ? "bg-primary text-primary-foreground"
                    : "bg-bg-raised text-fg-body hover:bg-bg-hover"
                }`}
              >
                {candidate.name}
                {candidate.why ? (
                  <span className="ml-1.5 text-fg-subtle">{candidate.why}</span>
                ) : null}
              </button>
            ))}
          </div>
        </div>
      ) : (
        <span className="text-small text-fg-subtle">
          No goals or assists recorded here yet — pick anyone.
        </span>
      )}

      <div className="flex flex-wrap items-end gap-3">
        <div className="flex flex-col gap-1">
          <Label htmlFor={`${uid}-winner`} className="text-small">Winner</Label>
          <Select value={playerId} onValueChange={setPlayerId}>
            <SelectTrigger id={`${uid}-winner`} className="w-full sm:w-64">
              <SelectValue placeholder="Select player…" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={NONE}>Nobody</SelectItem>
              {players.map((player) => (
                <SelectItem key={player.id} value={player.id}>
                  {player.name} · {player.team}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <div className="flex min-w-0 flex-1 flex-col gap-1">
          <Label htmlFor={`${uid}-note`} className="text-small">Note (optional)</Label>
          <Input
            id={`${uid}-note`}
            name="note"
            defaultValue={note ?? ""}
            placeholder="Three goals and an assist"
            maxLength={140}
          />
        </div>

        <Button type="submit" disabled={pending}>
          Save
        </Button>
      </div>

      {currentName ? (
        <span className="text-small text-fg-subtle">Currently {currentName}.</span>
      ) : null}
    </form>
  );
}

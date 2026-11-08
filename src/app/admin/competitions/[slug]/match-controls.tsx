"use client";

import { useId, useState } from "react";
import { Plus } from "lucide-react";
import { createMatch, deleteMatch, assignRound } from "./fixtures-actions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { DeleteButton } from "@/components/delete-button";
import { useToastAction } from "@/components/admin/use-toast-action";
import { TBD, type Team, type RoundOption, type StageOption, type MatchRow } from "./fixtures-shared";

export function CreateMatch({
  competitionId,
  slug,
  stages,
  participants,
}: {
  competitionId: string;
  slug: string;
  stages: StageOption[];
  participants: Team[];
}) {
  const uid = useId();
  const [stageId, setStageId] = useState(stages[0]?.id ?? "");
  const [home, setHome] = useState("");
  const [away, setAway] = useState("");
  const [action, pending, error] = useToastAction(createMatch, "Match added.", { errorToast: false });

  const selectedStage = stages.find((s) => s.id === stageId);
  const isSwiss = selectedStage?.type === "swiss";

  return (
    <form
      action={action}
      className="flex flex-wrap items-end gap-2 rounded-md bg-bg-raised p-3"
    >
      <input type="hidden" name="competition_id" value={competitionId} />
      <input type="hidden" name="slug" value={slug} />
      <input type="hidden" name="stage_id" value={stageId} />
      <input type="hidden" name="home_team_id" value={home} />
      <input type="hidden" name="away_team_id" value={away} />

      <div className="flex w-full flex-col gap-1 sm:w-auto">
        <Label htmlFor={`${uid}-stage`} className="text-small">Stage</Label>
        <Select value={stageId} onValueChange={setStageId}>
          <SelectTrigger id={`${uid}-stage`} className="w-full sm:w-40">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {stages.map((s) => (
              <SelectItem key={s.id} value={s.id}>
                {s.name} ({s.type})
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      <div className="flex w-full flex-col gap-1 sm:w-auto">
        <Label htmlFor={`${uid}-home`} className="text-small">
          {isSwiss ? "Home (required)" : `Home (optional / ${TBD})`}
        </Label>
        <Select value={home} onValueChange={setHome}>
          <SelectTrigger id={`${uid}-home`} className="w-full sm:w-40">
            <SelectValue placeholder={isSwiss ? "Select home team" : TBD} />
          </SelectTrigger>
          <SelectContent>
            {participants.map((t) => (
              <SelectItem key={t.id} value={t.id}>
                {t.name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      <div className="flex w-full flex-col gap-1 sm:w-auto">
        <Label htmlFor={`${uid}-away`} className="text-small">
          {isSwiss ? "Away (required)" : `Away (optional / ${TBD})`}
        </Label>
        <Select value={away} onValueChange={setAway}>
          <SelectTrigger id={`${uid}-away`} className="w-full sm:w-40">
            <SelectValue placeholder={isSwiss ? "Select away team" : TBD} />
          </SelectTrigger>
          <SelectContent>
            {participants.map((t) => (
              <SelectItem key={t.id} value={t.id}>
                {t.name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      <div className="flex flex-col gap-1">
        <Label htmlFor="bracket_slot" className="text-small">
          Bracket label
        </Label>
        <Input
          id="bracket_slot"
          name="bracket_slot"
          placeholder="SF1"
          className="w-24"
        />
      </div>

      <label className="flex items-center gap-2 pb-2 text-body text-fg-muted">
        <input
          type="checkbox"
          name="is_two_legged"
          className="size-4 accent-[var(--accent-blue)]"
        />
        Two-legged
      </label>

      <Button
        type="submit"
        disabled={pending || !stageId || (isSwiss && (!home || !away))}
      >
        <Plus className="size-4" />
        Add match
      </Button>
      {error ? (
        <p role="alert" className="w-full text-body text-danger">
          {error}
        </p>
      ) : null}
    </form>
  );
}

export function DeleteMatch({ match, slug }: { match: MatchRow; slug: string }) {
  const name = `${match.home_name ?? TBD} vs ${match.away_name ?? TBD}`;
  const played = match.status === "played";
  const score =
    match.home_score !== null && match.away_score !== null
      ? ` (${match.home_score}–${match.away_score})`
      : "";
  return (
    <DeleteButton
      action={deleteMatch}
      id={match.id}
      fields={{ slug }}
      label={`match ${name}`}
      description={
        played
          ? `This match has a result${score}. Deleting it removes the result, its goals and assists, and changes the standings.`
          : "The fixture is removed from its round and Gameweek."
      }
      confirmPhrase={played ? "DELETE" : undefined}
      successMessage="Match deleted."
    />
  );
}

// Move a single match into another round (or clear it → Unassigned).
export function AssignMatchRound({
  slug,
  match,
  roundOptions,
}: {
  slug: string;
  match: MatchRow;
  roundOptions: RoundOption[];
}) {
  const [roundId, setRoundId] = useState(match.round_id ?? "__none__");
  const [action, pending, error] = useToastAction(
    assignRound,
    (f) => {
      const target = roundOptions.find((r) => r.id === f.get("round_id"));
      return target ? `Match moved to ${target.label ?? `Round ${target.number}`}.` : "Match moved to Unassigned.";
    },
    { errorToast: false },
  );
  return (
    <form action={action} className="flex flex-wrap items-center gap-2">
      <input type="hidden" name="id" value={match.id} />
      <input type="hidden" name="slug" value={slug} />
      <input type="hidden" name="round_id" value={roundId} />
      <Select
        value={roundId}
        onValueChange={(v) => setRoundId(v)}
        disabled={pending}
      >
        <SelectTrigger className="w-36" aria-label={`Round for ${match.home_name ?? TBD} vs ${match.away_name ?? TBD}`}>
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="__none__">Unassigned</SelectItem>
          {roundOptions.map((r) => (
            <SelectItem key={r.id} value={r.id}>
              {r.label ?? `Round ${r.number}`}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
      <Button type="submit" variant="secondary" size="sm" disabled={pending}>
        Move
      </Button>
      {error ? (
        <p role="alert" className="w-full text-small text-danger">
          {error}
        </p>
      ) : null}
    </form>
  );
}

"use client";

import Link from "next/link";
import { useActionState, useEffect, useId, useRef, useState } from "react";
import { toast } from "sonner";
import { Trash2, Plus } from "lucide-react";
import {
  createMatch,
  wireBracket,
  deleteMatch,
  createRound,
  updateRound,
  deleteRound,
  assignRound,
  assignRoundToGameweek,
} from "./fixtures-actions";
import type { ActionResult } from "@/server/admin/shared";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

type Team = { id: string; name: string };
type RoundOption = { id: string; number: number; label: string | null };
type StageOption = {
  id: string;
  name: string;
  type: string;
  rounds: RoundOption[];
};
type GameweekOption = { id: string; label: string };
type MatchRow = {
  id: string;
  stage_id: string;
  stage_name: string;
  round_id: string | null;
  round_label: string | null;
  gameweek_id: string | null;
  home_name: string | null;
  away_name: string | null;
  home_score: number | null;
  away_score: number | null;
  status: string;
  bracket_slot: string | null;
  /** True on a tie — the pairing, whose score is the aggregate of its legs. */
  is_two_legged: boolean;
  /** 1 or 2 when this row is a leg of one (0025). */
  leg: number | null;
  /** A level tie that a supermatch decided. */
  decided_by_supermatch: boolean;
  /** This row is that supermatch — otherwise nothing here would say so. */
  is_supermatch: boolean;
};

const initial: ActionResult = { error: null };
const TBD = "Nihil"; // placeholder shown for undecided knockout slots

function useToastAction(
  fn: (p: ActionResult, f: FormData) => Promise<ActionResult>,
) {
  const [state, action, pending] = useActionState(fn, initial);
  const wasPending = useRef(false);
  useEffect(() => {
    if (wasPending.current && !pending && state.error) toast.error(state.error);
    wasPending.current = pending;
  }, [pending, state]);
  return [action, pending] as const;
}

export function FixturesManager({
  competitionId,
  slug,
  stages,
  participants,
  matches,
  gameweeks,
}: {
  competitionId: string;
  slug: string;
  stages: StageOption[];
  participants: Team[];
  matches: MatchRow[];
  gameweeks: GameweekOption[];
}) {
  const manualStages = stages.filter(
    (s) => s.type !== "league" && s.type !== "group",
  );

  return (
    <div className="flex flex-col gap-5">
      {manualStages.length > 0 ? (
        <CreateMatch
          competitionId={competitionId}
          slug={slug}
          stages={manualStages}
          participants={participants}
        />
      ) : (
        <p className="text-body text-fg-muted">
          Add a group or knockout stage to create matches manually. League
          fixtures are auto-generated from the Stages tab.
        </p>
      )}

      {matches.length > 0 || stages.some((s) => s.rounds.length > 0) ? (
        <div className="flex flex-col gap-6">
          {stages.map((stage) => (
            <StageFixtures
              key={stage.id}
              slug={slug}
              stage={stage}
              gameweeks={gameweeks}
              matches={matches.filter((m) => m.stage_id === stage.id)}
            />
          ))}
        </div>
      ) : (
        <p className="text-body text-fg-muted">No matches yet.</p>
      )}

      {matches.length > 1 ? (
        <BracketWiring slug={slug} matches={matches} />
      ) : null}
    </div>
  );
}

// A single stage: create-round form + its rounds (each grouped) + unassigned.
function StageFixtures({
  slug,
  stage,
  gameweeks,
  matches,
}: {
  slug: string;
  stage: StageOption;
  gameweeks: GameweekOption[];
  matches: MatchRow[];
}) {
  const roundOptions = stage.rounds;
  const unassigned = matches.filter((m) => m.round_id === null);

  return (
    <div className="flex flex-col gap-3 rounded-lg bg-bg-raised p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="font-medium text-fg">
          {stage.name}{" "}
          <span className="text-small font-normal text-fg-subtle">
            ({stage.type})
          </span>
        </h3>
        <CreateRound slug={slug} stageId={stage.id} />
      </div>

      {stage.rounds.map((round) => (
        <RoundGroup
          key={round.id}
          slug={slug}
          round={round}
          gameweeks={gameweeks}
          roundOptions={roundOptions}
          matches={matches.filter((m) => m.round_id === round.id)}
        />
      ))}

      {unassigned.length > 0 ? (
        <div className="flex flex-col gap-2 rounded-md border border-dashed border-border p-3">
          <p className="text-body font-medium text-fg-muted">Unassigned</p>
          <MatchTable
            slug={slug}
            matches={unassigned}
            roundOptions={roundOptions}
          />
        </div>
      ) : null}

      {stage.rounds.length === 0 && unassigned.length === 0 ? (
        <p className="text-body text-fg-subtle">No matches in this stage.</p>
      ) : null}
    </div>
  );
}

// One round: header (rename/delete + assign-to-week) and its matches.
function RoundGroup({
  slug,
  round,
  gameweeks,
  roundOptions,
  matches,
}: {
  slug: string;
  round: RoundOption;
  gameweeks: GameweekOption[];
  roundOptions: RoundOption[];
  matches: MatchRow[];
}) {
  return (
    <div className="flex flex-col gap-2 rounded-md bg-bg-raised p-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-body font-medium text-fg">
          {round.label ?? `Round ${round.number}`}
        </span>
        <div className="flex flex-wrap items-center gap-2">
          {/*
            Set week covers the round except its legs and ties: the two legs of
            a tie are played a week apart, so each carries its own, and the tie
            follows its second leg (0028). Said here because the button would
            otherwise look like it had failed on half the round.
          */}
          {matches.some((m) => m.leg !== null) ? (
            <span className="text-small text-fg-subtle">
              legs keep their own week
            </span>
          ) : null}
          <AssignRoundToGameweek
            slug={slug}
            round={round}
            gameweeks={gameweeks}
          />
          <EditRound slug={slug} round={round} />
          <DeleteRound slug={slug} round={round} />
        </div>
      </div>
      {matches.length > 0 ? (
        <MatchTable slug={slug} matches={matches} roundOptions={roundOptions} />
      ) : (
        <p className="text-small text-fg-subtle">No matches in this round.</p>
      )}
    </div>
  );
}

// Table of matches with a per-match round Select to move it to another round.
function MatchTable({
  slug,
  matches,
  roundOptions,
}: {
  slug: string;
  matches: MatchRow[];
  roundOptions: RoundOption[];
}) {
  return (
    <div className="overflow-x-auto rounded-xl bg-bg-elev shadow-e1">
      <table className="w-full min-w-[36rem] text-body">
        <thead className="bg-bg-elev text-left text-fg-muted">
          <tr>
            <th className="px-3 py-2 font-medium">Match</th>
            <th className="px-3 py-2 font-medium">Score</th>
            <th className="px-3 py-2 font-medium">Status</th>
            <th className="px-3 py-2 font-medium">Round</th>
            <th className="sticky right-0 bg-bg-elev px-3 py-2 text-right font-medium shadow-[-8px_0_8px_-8px_rgba(0,0,0,.4)]">Actions</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-border">
          {matches.map((m) => (
            <tr key={m.id}>
              <td className="px-3 py-2 text-fg">
                {m.home_name ?? TBD} <span className="text-fg-subtle">vs</span>{" "}
                {m.away_name ?? TBD}
                {m.is_two_legged ? (
                  <Badge variant="outline" className="ml-2">
                    tie
                  </Badge>
                ) : null}
                {m.leg !== null ? (
                  <Badge variant="outline" className="ml-2">
                    leg {m.leg}
                  </Badge>
                ) : null}
                {m.is_supermatch ? (
                  <Badge variant="outline" className="ml-2">
                    supermatch
                  </Badge>
                ) : null}
                {m.bracket_slot ? (
                  <span className="ml-2 text-small text-fg-subtle">
                    [{m.bracket_slot}]
                  </span>
                ) : null}
              </td>
              <td className="tnum px-3 py-2 text-fg">
                {m.home_score !== null && m.away_score !== null
                  ? `${m.home_score}–${m.away_score}`
                  : "—"}
                {m.is_two_legged ? (
                  <span className="block text-small text-fg-subtle">
                    agg{m.decided_by_supermatch ? ", supermatch" : ""}
                  </span>
                ) : null}
              </td>
              <td className="px-3 py-2">
                <Badge
                  variant={m.status === "played" ? "default" : "secondary"}
                >
                  {m.status}
                </Badge>
              </td>
              <td className="px-3 py-2">
                <AssignMatchRound
                  slug={slug}
                  match={m}
                  roundOptions={roundOptions}
                />
              </td>
              <td className="sticky right-0 bg-bg-elev px-3 py-2 shadow-[-8px_0_8px_-8px_rgba(0,0,0,.4)]">
                <div className="flex items-center justify-end gap-1">
                  <Button asChild variant="ghost" size="sm">
                    <Link href={`/admin/matches/${m.id}`}>Result</Link>
                  </Button>
                  <DeleteMatch id={m.id} slug={slug} />
                </div>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function CreateMatch({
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
  const [action, pending] = useToastAction(createMatch);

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
          {isSwiss ? "Home (required)" : "Home (optional / TBD)"}
        </Label>
        <Select value={home} onValueChange={setHome}>
          <SelectTrigger id={`${uid}-home`} className="w-full sm:w-40">
            <SelectValue placeholder={isSwiss ? "Select home team" : "TBD"} />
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
          {isSwiss ? "Away (required)" : "Away (optional / TBD)"}
        </Label>
        <Select value={away} onValueChange={setAway}>
          <SelectTrigger id={`${uid}-away`} className="w-full sm:w-40">
            <SelectValue placeholder={isSwiss ? "Select away team" : "TBD"} />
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
    </form>
  );
}

function DeleteMatch({ id, slug }: { id: string; slug: string }) {
  const [action, pending] = useToastAction(deleteMatch);
  return (
    <form action={action}>
      <input type="hidden" name="id" value={id} />
      <input type="hidden" name="slug" value={slug} />
      <Button
        type="submit"
        variant="ghost"
        size="icon"
        disabled={pending}
        aria-label="Delete match"
        className="text-fg-muted hover:text-danger"
      >
        <Trash2 className="size-4" />
      </Button>
    </form>
  );
}

// Move a single match into another round (or clear it → Unassigned).
function AssignMatchRound({
  slug,
  match,
  roundOptions,
}: {
  slug: string;
  match: MatchRow;
  roundOptions: RoundOption[];
}) {
  const [roundId, setRoundId] = useState(match.round_id ?? "__none__");
  const [action, pending] = useToastAction(assignRound);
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
        <SelectTrigger className="w-36">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="__none__">Unassigned</SelectItem>
          {roundOptions.map((r) => (
            <SelectItem key={r.id} value={r.id}>
              {r.label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
      <Button type="submit" variant="secondary" size="sm" disabled={pending}>
        Move
      </Button>
    </form>
  );
}

// Add a new round to a stage.
function CreateRound({ slug, stageId }: { slug: string; stageId: string }) {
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
function EditRound({ slug, round }: { slug: string; round: RoundOption }) {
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
function DeleteRound({ slug, round }: { slug: string; round: RoundOption }) {
  const [action, pending] = useToastAction(deleteRound);
  return (
    <form action={action}>
      <input type="hidden" name="id" value={round.id} />
      <input type="hidden" name="slug" value={slug} />
      <Button
        type="submit"
        variant="ghost"
        size="icon"
        disabled={pending}
        aria-label="Delete round"
        className="text-fg-muted hover:text-danger"
      >
        <Trash2 className="size-4" />
      </Button>
    </form>
  );
}

// Bulk-assign every match in a round to a competition week.
function AssignRoundToGameweek({
  slug,
  round,
  gameweeks,
}: {
  slug: string;
  round: RoundOption;
  gameweeks: GameweekOption[];
}) {
  const [weekId, setWeekId] = useState("__none__");
  const [action, pending] = useToastAction(assignRoundToGameweek);
  return (
    <form action={action} className="flex flex-wrap items-center gap-2">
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
      <Button type="submit" variant="secondary" size="sm" disabled={pending}>
        Set week
      </Button>
    </form>
  );
}

function BracketWiring({
  slug,
  matches,
}: {
  slug: string;
  matches: MatchRow[];
}) {
  const uid = useId();
  const [source, setSource] = useState("");
  const [target, setTarget] = useState("");
  const [slot, setSlot] = useState("home");
  const [action, pending] = useToastAction(wireBracket);

  const label = (m: MatchRow) =>
    `${m.bracket_slot ? `[${m.bracket_slot}] ` : ""}${m.home_name ?? "TBD"} vs ${m.away_name ?? "TBD"}`;

  return (
    <form
      action={action}
      className="flex flex-wrap items-end gap-2 rounded-md border border-dashed border-border p-3"
    >
      <input type="hidden" name="slug" value={slug} />
      <input type="hidden" name="id" value={source} />
      <input type="hidden" name="next_match_id" value={target} />
      <input type="hidden" name="next_slot" value={slot} />
      <p className="w-full text-small font-medium text-fg-muted">
        Bracket wiring — send a match&apos;s winner into another match&apos;s
        slot.
      </p>
      <div className="flex flex-col gap-1">
        <Label htmlFor={`${uid}-source`} className="text-small">Winner of</Label>
        <Select value={source} onValueChange={setSource}>
          <SelectTrigger id={`${uid}-source`} className="w-full sm:w-56">
            <SelectValue placeholder="Source match" />
          </SelectTrigger>
          <SelectContent>
            {matches.map((m) => (
              <SelectItem key={m.id} value={m.id}>
                {label(m)}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
      <div className="flex flex-col gap-1">
        <Label htmlFor={`${uid}-target`} className="text-small">Advances to</Label>
        <Select value={target} onValueChange={setTarget}>
          <SelectTrigger id={`${uid}-target`} className="w-full sm:w-56">
            <SelectValue placeholder="Target match" />
          </SelectTrigger>
          <SelectContent>
            {matches
              .filter((m) => m.id !== source)
              .map((m) => (
                <SelectItem key={m.id} value={m.id}>
                  {label(m)}
                </SelectItem>
              ))}
          </SelectContent>
        </Select>
      </div>
      <div className="flex flex-col gap-1">
        <Label htmlFor={`${uid}-slot`} className="text-small">Slot</Label>
        <Select value={slot} onValueChange={setSlot}>
          <SelectTrigger id={`${uid}-slot`} className="w-28">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="home">Home</SelectItem>
            <SelectItem value="away">Away</SelectItem>
          </SelectContent>
        </Select>
      </div>
      <Button type="submit" disabled={pending || !source || !target}>
        Wire
      </Button>
    </form>
  );
}

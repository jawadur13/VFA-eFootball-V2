"use client";

import Link from "next/link";
import { useId, useState } from "react";
import { wireBracket } from "./fixtures-actions";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

import { useToastAction } from "@/components/admin/use-toast-action";
import { roundWeek } from "@/lib/fixture-feedback";
import { statusLabel } from "@/lib/labels";
import { TBD, type Team, type RoundOption, type StageOption, type GameweekOption, type MatchRow } from "./fixtures-shared";
import { CreateMatch, DeleteMatch, AssignMatchRound } from "./match-controls";
import { CreateRound, EditRound, DeleteRound, AssignRoundToGameweek } from "./round-controls";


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
  const { currentWeekId, mixed, settable } = roundWeek(matches);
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
            key={mixed ? "mixed" : (currentWeekId ?? "none")}
            slug={slug}
            round={round}
            gameweeks={gameweeks}
            currentWeekId={currentWeekId}
            mixed={mixed}
            settable={settable}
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
                  {statusLabel(m.status)}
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
                  <DeleteMatch match={m} slug={slug} />
                </div>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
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
  const label = (m: MatchRow) =>
    `${m.bracket_slot ? `[${m.bracket_slot}] ` : ""}${m.home_name ?? TBD} vs ${m.away_name ?? TBD}`;

  const [action, pending, error] = useToastAction(
    wireBracket,
    (f) => {
      const from = matches.find((m) => m.id === f.get("id"));
      const to = matches.find((m) => m.id === f.get("next_match_id"));
      return from && to ? `Bracket wired: winner of ${label(from)} goes to ${label(to)}.` : "Bracket wired.";
    },
    { errorToast: false },
  );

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
      {error ? (
        <p role="alert" className="w-full text-body text-danger">
          {error}
        </p>
      ) : null}
    </form>
  );
}


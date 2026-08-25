"use client";

import { useActionState, useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import {
  saveResult,
  saveLeg,
  savePlayerStat,
  saveMotm,
  assignGameweek,
} from "./actions";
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

function useToastAction(
  fn: (p: ActionResult, f: FormData) => Promise<ActionResult>,
  successMsg: string,
) {
  const [state, action, pending] = useActionState(fn, initial);
  const wasPending = useRef(false);
  useEffect(() => {
    if (wasPending.current && !pending) {
      if (state.error) toast.error(state.error);
      else toast.success(successMsg);
    }
    wasPending.current = pending;
  }, [pending, state, successMsg]);
  return [action, pending] as const;
}

const STATUSES = [
  { value: "scheduled", label: "Scheduled" },
  { value: "live", label: "Live" },
  { value: "played", label: "Played" },
  { value: "postponed", label: "Postponed" },
  { value: "bye", label: "Bye" },
];

// ---------------------------------------------------------------------------
export function ResultForm({
  match,
}: {
  match: {
    id: string;
    status: string;
    home_score: number | null;
    away_score: number | null;
    extra_time: boolean;
    penalties: boolean;
    home_pens: number | null;
    away_pens: number | null;
    home_name: string;
    away_name: string;
    is_two_legged: boolean;
  };
}) {
  const [status, setStatus] = useState(match.status);
  const [penalties, setPenalties] = useState(match.penalties);
  const [action, pending] = useToastAction(saveResult, "Result saved.");

  return (
    <form action={action} className="flex flex-col gap-4">
      <input type="hidden" name="id" value={match.id} />
      <input type="hidden" name="status" value={status} />

      {match.is_two_legged ? (
        // The aggregate is derived from the legs, so it is shown, never typed.
        <div className="flex items-center justify-between rounded-lg bg-bg-raised px-3 py-2">
          <span className="text-body text-fg-muted">Aggregate</span>
          <span className="tnum text-subtitle font-display text-fg">
            {match.home_score ?? "–"} – {match.away_score ?? "–"}
          </span>
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-4">
          <div className="flex flex-col gap-2">
            <Label htmlFor="home_score" className="truncate">
              {match.home_name}
            </Label>
            <Input
              id="home_score"
              name="home_score"
              type="number"
              min={0}
              defaultValue={match.home_score ?? ""}
            />
          </div>
          <div className="flex flex-col gap-2">
            <Label htmlFor="away_score" className="truncate">
              {match.away_name}
            </Label>
            <Input
              id="away_score"
              name="away_score"
              type="number"
              min={0}
              defaultValue={match.away_score ?? ""}
            />
          </div>
        </div>
      )}

      <div className="flex flex-col gap-2">
        <Label>Status</Label>
        <Select value={status} onValueChange={setStatus}>
          <SelectTrigger>
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {STATUSES.map((s) => (
              <SelectItem key={s.value} value={s.value}>
                {s.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      <div className="flex flex-wrap gap-4">
        <label className="flex items-center gap-2 text-body text-fg-muted">
          <input
            type="checkbox"
            name="extra_time"
            defaultChecked={match.extra_time}
            className="size-4 accent-[var(--accent-blue)]"
          />
          Extra time
        </label>
        <label className="flex items-center gap-2 text-body text-fg-muted">
          <input
            type="checkbox"
            name="penalties"
            checked={penalties}
            onChange={(e) => setPenalties(e.target.checked)}
            className="size-4 accent-[var(--accent-blue)]"
          />
          Penalty shoot-out
        </label>
      </div>

      {penalties ? (
        <div className="grid grid-cols-2 gap-4">
          <div className="flex flex-col gap-2">
            <Label htmlFor="home_pens">Home penalties</Label>
            <Input
              id="home_pens"
              name="home_pens"
              type="number"
              min={0}
              defaultValue={match.home_pens ?? ""}
            />
          </div>
          <div className="flex flex-col gap-2">
            <Label htmlFor="away_pens">Away penalties</Label>
            <Input
              id="away_pens"
              name="away_pens"
              type="number"
              min={0}
              defaultValue={match.away_pens ?? ""}
            />
          </div>
        </div>
      ) : null}

      <div>
        <Button type="submit" disabled={pending}>
          {pending ? "Saving…" : "Save result"}
        </Button>
      </div>
    </form>
  );
}

// ---------------------------------------------------------------------------
export function LegForm({
  matchId,
  leg,
  homeTeamId,
  awayTeamId,
  homeName,
  awayName,
  homeScore,
  awayScore,
}: {
  matchId: string;
  leg: number;
  homeTeamId: string;
  awayTeamId: string;
  homeName: string;
  awayName: string;
  homeScore: number | null;
  awayScore: number | null;
}) {
  const [action, pending] = useToastAction(saveLeg, `Leg ${leg} saved.`);
  return (
    <form action={action} className="flex items-end gap-3">
      <input type="hidden" name="match_id" value={matchId} />
      <input type="hidden" name="leg" value={leg} />
      <input type="hidden" name="home_team_id" value={homeTeamId} />
      <input type="hidden" name="away_team_id" value={awayTeamId} />
      <span className="pb-2 text-body font-medium text-fg">Leg {leg}</span>
      <div className="flex flex-col gap-1">
        <Label className="text-small">{homeName} (H)</Label>
        <Input
          name="home_score"
          type="number"
          min={0}
          defaultValue={homeScore ?? ""}
          className="w-20"
        />
      </div>
      <div className="flex flex-col gap-1">
        <Label className="text-small">{awayName} (A)</Label>
        <Input
          name="away_score"
          type="number"
          min={0}
          defaultValue={awayScore ?? ""}
          className="w-20"
        />
      </div>
      <Button type="submit" variant="secondary" disabled={pending}>
        Save
      </Button>
    </form>
  );
}

// ---------------------------------------------------------------------------
export function PlayerStatForm({
  matchId,
  competitionId,
  players,
  existing,
}: {
  matchId: string;
  competitionId: string;
  players: { id: string; name: string; team_id: string; team_name: string }[];
  existing: Record<string, { goals: number; assists: number }>;
}) {
  const [action, pending] = useToastAction(savePlayerStat, "Stat saved.");
  const [playerId, setPlayerId] = useState("");
  const selected = players.find((p) => p.id === playerId);
  const current = existing[playerId] ?? { goals: 0, assists: 0 };

  return (
    <form action={action} className="flex flex-wrap items-end gap-3">
      <input type="hidden" name="match_id" value={matchId} />
      <input type="hidden" name="competition_id" value={competitionId} />
      <input type="hidden" name="player_id" value={playerId} />
      <input type="hidden" name="team_id" value={selected?.team_id ?? ""} />

      <div className="flex flex-col gap-1">
        <Label className="text-small">Player</Label>
        <Select value={playerId} onValueChange={setPlayerId}>
          <SelectTrigger className="w-full sm:w-56">
            <SelectValue placeholder="Select player…" />
          </SelectTrigger>
          <SelectContent>
            {players.map((p) => (
              <SelectItem key={p.id} value={p.id}>
                {p.name} · {p.team_name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
      <div className="flex flex-col gap-1">
        <Label className="text-small">Goals</Label>
        <Input
          name="goals"
          type="number"
          min={0}
          key={`g-${playerId}`}
          defaultValue={current.goals}
          className="w-20"
        />
      </div>
      <div className="flex flex-col gap-1">
        <Label className="text-small">Assists</Label>
        <Input
          name="assists"
          type="number"
          min={0}
          key={`a-${playerId}`}
          defaultValue={current.assists}
          className="w-20"
        />
      </div>
      <Button type="submit" disabled={pending || !playerId}>
        Save
      </Button>
    </form>
  );
}

// ---------------------------------------------------------------------------
/**
 * Man of the match.
 *
 * "Nobody" is a real choice and the only way to take an award back, so it is
 * an option in the list rather than a second button. Radix will not hold an
 * empty string as a value, hence the sentinel the form unwraps before posting.
 */
export function MotmForm({
  matchId,
  players,
  current,
  disabled,
}: {
  matchId: string;
  players: { id: string; name: string; team_id: string; team_name: string }[];
  current: string | null;
  /** A match that has not been played cannot have one. */
  disabled?: boolean;
}) {
  const NONE = "__none__";
  const [playerId, setPlayerId] = useState(current ?? NONE);
  const [action, pending] = useToastAction(saveMotm, "Man of the match saved.");

  return (
    <form action={action} className="flex flex-wrap items-end gap-3">
      <input type="hidden" name="match_id" value={matchId} />
      <input
        type="hidden"
        name="player_id"
        value={playerId === NONE ? "" : playerId}
      />

      <div className="flex flex-col gap-1">
        <Label className="text-small">Player</Label>
        <Select value={playerId} onValueChange={setPlayerId} disabled={disabled}>
          <SelectTrigger className="w-full sm:w-64">
            <SelectValue placeholder="Select player…" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value={NONE}>Nobody</SelectItem>
            {players.map((p) => (
              <SelectItem key={p.id} value={p.id}>
                {p.name} · {p.team_name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      <Button type="submit" disabled={pending || disabled}>
        Save
      </Button>
    </form>
  );
}

// ---------------------------------------------------------------------------
export function GameweekAssignForm({
  matchId,
  currentGameweekId,
  gameweeks,
}: {
  matchId: string;
  currentGameweekId: string | null;
  gameweeks: { id: string; label: string }[];
}) {
  const [weekId, setWeekId] = useState(currentGameweekId ?? "__none__");
  const [action, pending] = useToastAction(assignGameweek, "Gameweek updated.");
  return (
    <form action={action} className="flex items-end gap-3">
      <input type="hidden" name="id" value={matchId} />
      <input type="hidden" name="gameweek_id" value={weekId} />
      <div className="flex flex-col gap-1">
        <Label className="text-small">Gameweek</Label>
        <Select value={weekId} onValueChange={setWeekId}>
          <SelectTrigger className="w-full sm:w-56">
            <SelectValue />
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
      </div>
      <Button type="submit" variant="secondary" disabled={pending}>
        Save
      </Button>
    </form>
  );
}

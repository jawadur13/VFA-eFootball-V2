"use client";

import { useActionState, useEffect, useId, useRef, useState } from "react";
import { toast } from "sonner";
import {
  saveResult,
  saveMotm,
  assignGameweek,
  addSupermatch,
} from "./actions";
import type { ActionResult } from "@/server/admin/shared";
import { savedMessage, statusAfterScoreEdit } from "./result-status";
import { clubGroups } from "./scorers";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectLabel,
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
  const uid = useId();
  const [status, setStatus] = useState(match.status);
  const [penalties, setPenalties] = useState(match.penalties);
  const [home, setHome] = useState(match.home_score?.toString() ?? "");
  const [away, setAway] = useState(match.away_score?.toString() ?? "");
  // Once the admin picks a status, the scores stop moving it (A4).
  const [chosenByHand, setChosenByHand] = useState(false);
  const [autoPlayed, setAutoPlayed] = useState(false);
  // The toast names what was stored, not what was hoped for.
  const [action, pending] = useToastAction(saveResult, savedMessage(status));

  function editScore(side: "home" | "away", value: string) {
    const nextHome = side === "home" ? value : home;
    const nextAway = side === "away" ? value : away;
    if (side === "home") setHome(value);
    else setAway(value);
    const next = statusAfterScoreEdit({
      status,
      home: nextHome,
      away: nextAway,
      chosenByHand,
      autoPlayed,
    });
    setStatus(next.status);
    setAutoPlayed(next.autoPlayed);
  }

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
              inputMode="numeric"
              min={0}
              value={home}
              onChange={(e) => editScore("home", e.target.value)}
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
              inputMode="numeric"
              min={0}
              value={away}
              onChange={(e) => editScore("away", e.target.value)}
            />
          </div>
        </div>
      )}

      <div className="flex flex-col gap-2">
        <Label htmlFor={`${uid}-status`}>Status</Label>
        <Select
          value={status}
          onValueChange={(value) => {
            setStatus(value);
            setChosenByHand(true);
            setAutoPlayed(false);
          }}
        >
          <SelectTrigger
            id={`${uid}-status`}
            aria-describedby={autoPlayed ? `${uid}-status-note` : undefined}
          >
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
        {autoPlayed && status === "played" ? (
          <p
            id={`${uid}-status-note`}
            className="text-small text-success"
            aria-live="polite"
          >
            Marked as played — the result will count.
          </p>
        ) : null}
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
  clubOrder,
  current,
  disabled,
}: {
  matchId: string;
  players: { id: string; name: string; team_id: string; team_name: string }[];
  /** Club ids in the order their groups are listed: home, then away. */
  clubOrder: string[];
  current: string | null;
  /** A match that has not been played cannot have one. */
  disabled?: boolean;
}) {
  const uid = useId();
  const NONE = "__none__";
  const [playerId, setPlayerId] = useState(current ?? NONE);
  const [action, pending] = useToastAction(saveMotm, "Man of the match saved.");
  const selected = players.find((p) => p.id === playerId);

  return (
    <form action={action} className="flex flex-wrap items-end gap-3">
      <input type="hidden" name="match_id" value={matchId} />
      <input
        type="hidden"
        name="player_id"
        value={playerId === NONE ? "" : playerId}
      />

      <div className="flex flex-col gap-1">
        <Label htmlFor={`${uid}-player`} className="text-small">Player</Label>
        <Select value={playerId} onValueChange={setPlayerId} disabled={disabled}>
          <SelectTrigger id={`${uid}-player`} className="w-full sm:w-64">
            {/* The pick, with its club, since the list itself is grouped. */}
            <SelectValue placeholder="Select player…">
              {selected
                ? `${selected.name} · ${selected.team_name}`
                : playerId === NONE
                  ? "Nobody"
                  : "Current pick (not in squads)"}
            </SelectValue>
          </SelectTrigger>
          <SelectContent>
            <SelectItem value={NONE}>Nobody</SelectItem>
            {clubGroups(players, clubOrder).map((group) => (
              <SelectGroup key={group.teamId}>
                <SelectLabel>{group.teamName}</SelectLabel>
                {group.players.map((p) => (
                  <SelectItem key={p.id} value={p.id}>
                    {p.name}
                  </SelectItem>
                ))}
              </SelectGroup>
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
  const uid = useId();
  const [weekId, setWeekId] = useState(currentGameweekId ?? "__none__");
  const [action, pending] = useToastAction(assignGameweek, "Gameweek updated.");
  return (
    <form action={action} className="flex items-end gap-3">
      <input type="hidden" name="id" value={matchId} />
      <input type="hidden" name="gameweek_id" value={weekId} />
      <div className="flex flex-col gap-1">
        <Label htmlFor={`${uid}-week`} className="text-small">Gameweek</Label>
        <Select value={weekId} onValueChange={setWeekId}>
          <SelectTrigger id={`${uid}-week`} className="w-full sm:w-56">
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

// ---------------------------------------------------------------------------
/**
 * "Add the supermatch" — one button, on a tie that finished level.
 *
 * It creates the match *and* names it as the decider, because two steps is how
 * the second one gets forgotten: `decider_match_id` has existed since 0023 and
 * nothing but the Season 8 importer ever wrote it.
 */
export function AddSupermatchForm({ tieId }: { tieId: string }) {
  const [action, pending] = useToastAction(addSupermatch, "Supermatch added.");
  return (
    <form action={action}>
      <input type="hidden" name="tie_id" value={tieId} />
      <Button type="submit" disabled={pending}>
        {pending ? "Adding…" : "Add the supermatch"}
      </Button>
    </form>
  );
}

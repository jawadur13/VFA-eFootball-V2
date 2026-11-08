"use client";

import { useId, useMemo, useState } from "react";
import { Check, Dot, Minus, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";
import { savePlayerStat } from "./actions";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { SaveBar } from "@/components/ui/save-bar";
import { useChangedRows } from "@/lib/use-changed-rows";
import { cn } from "@/lib/utils";
import {
  filterSquad,
  resultChecklist,
  sameLine,
  saveOrder,
  saveSummary,
  splitSquads,
  startingLines,
  statFormFields,
  stepLine,
  tallyScorers,
  type SquadPlayer,
  type StatLine,
} from "./scorers";

const NO_OTHERS: SquadPlayer[] = [];

// ---------------------------------------------------------------------------
/**
 * Goals and assists for both squads at once (spec A5).
 *
 * Every player has a stepper for each; the edits are held here and saved
 * together, one `savePlayerStat` call per changed row, in sequence — falling
 * goal counts first, so moving a goal from one player to another never trips
 * the server's "more goals than the score" check halfway through.
 */
export function ScorersEditor({
  matchId,
  competitionId,
  players,
  others = NO_OTHERS,
  existing,
  home,
  away,
  addLocked,
}: {
  matchId: string;
  competitionId: string;
  players: SquadPlayer[];
  /** Saved rows for players in neither squad (archive matches): shown, removable. */
  others?: SquadPlayer[];
  existing: Record<string, StatLine>;
  home: { id: string | null; name: string; score: number | null };
  away: { id: string | null; name: string; score: number | null };
  /**
   * The match is not played: the server refuses new goals but still takes a
   * row away (0/0). So "+" is locked and "−" is not.
   */
  addLocked?: boolean;
}) {
  const everyone = useMemo(() => [...players, ...others], [players, others]);
  const { values, set, changedIds, reset, commit } = useChangedRows(
    startingLines(everyone, existing),
    sameLine,
  );
  const [pending, setPending] = useState(false);
  const changed = useMemo(() => new Set(changedIds), [changedIds]);
  const byId = useMemo(() => new Map(everyone.map((p) => [p.id, p])), [everyone]);
  const squads = splitSquads(players, home.id, away.id);
  const tally = tallyScorers({
    lines: values,
    players: everyone,
    homeTeamId: home.id,
    awayTeamId: away.id,
    homeName: home.name,
    awayName: away.name,
    homeScore: home.score,
    awayScore: away.score,
  });

  async function save() {
    setPending(true);
    const results: { name: string; error: string | null }[] = [];
    // `existing` is what the server has now: it is re-sent after each save.
    for (const id of saveOrder(changedIds, values, existing)) {
      const player = byId.get(id);
      if (!player) continue;
      const formData = new FormData();
      for (const [key, value] of Object.entries(
        statFormFields(matchId, competitionId, player, values[id]),
      )) {
        formData.set(key, value);
      }
      let error: string | null;
      try {
        ({ error } = await savePlayerStat({ error: null }, formData));
      } catch {
        error = "Could not reach the server.";
      }
      results.push({ name: player.name, error });
      // A failed row keeps its edit and stays marked as changed.
      if (!error) commit(id);
    }
    const summary = saveSummary(results);
    if (summary.ok) toast.success(summary.message);
    else toast.error(summary.message);
    setPending(false);
  }

  const lockAdd = Boolean(addLocked) || pending;

  return (
    <div className="flex flex-col gap-4">
      {addLocked ? (
        <p className="text-small text-fg-subtle">
          The match isn&apos;t played yet, so goals and assists can&apos;t be
          added. You can still take a player back to 0/0 to remove a row.
        </p>
      ) : null}
      <p
        className="text-small text-fg-muted"
        aria-live="polite"
        data-testid="scorer-tally"
      >
        {home.name} {tally.homeGoals}
        {home.score !== null ? `/${home.score}` : ""} · {away.name} {tally.awayGoals}
        {away.score !== null ? `/${away.score}` : ""} goals given · {tally.assists}{" "}
        {tally.assists === 1 ? "assist" : "assists"}
      </p>
      {tally.warnings.length > 0 ? (
        <ul
          role="status"
          className="flex flex-col gap-1 rounded-md border border-warning/40 bg-warning/10 px-3 py-2 text-small text-fg-body"
        >
          {tally.warnings.map((warning) => (
            <li key={warning}>{warning}</li>
          ))}
        </ul>
      ) : null}

      <div className="grid gap-6 lg:grid-cols-2">
        <SquadColumn
          club={home.name}
          players={squads.home}
          values={values}
          changed={changed}
          lockAdd={lockAdd}
          lockRemove={pending}
          onChange={set}
        />
        <SquadColumn
          club={away.name}
          players={squads.away}
          values={values}
          changed={changed}
          lockAdd={lockAdd}
          lockRemove={pending}
          onChange={set}
        />
      </div>

      {others.length > 0 ? (
        <section aria-labelledby="scorers-others" className="flex flex-col gap-2">
          <h3 id="scorers-others" className="text-body font-medium text-fg">
            Recorded for players not in either squad
          </h3>
          <p className="text-small text-fg-subtle">
            Saved before their club for this match was on record. They count in
            the totals above; remove a row if it is wrong.
          </p>
          <ul className="flex flex-col divide-y divide-border rounded-md bg-bg-raised">
            {others.map((player) => {
              const line = values[player.id] ?? { goals: 0, assists: 0 };
              const dirty = changed.has(player.id);
              const removed = line.goals === 0 && line.assists === 0;
              return (
                <li
                  key={player.id}
                  data-changed={dirty || undefined}
                  className={cn(
                    "flex flex-wrap items-center gap-x-3 gap-y-1 border-l-2 border-transparent px-3 py-1.5",
                    dirty && "border-l-[var(--accent-blue)] bg-bg-hover",
                  )}
                >
                  <span className="min-w-0 flex-1 basis-32 truncate text-body text-fg">
                    {player.name}
                    <span className="text-small text-fg-subtle"> · {player.team_name}</span>
                  </span>
                  <span className="tabular-nums text-body text-fg-muted">
                    {removed ? "to be removed" : `${line.goals} G · ${line.assists} A`}
                  </span>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    className="min-h-11"
                    disabled={pending}
                    aria-label={removed ? `Keep ${player.name}` : `Remove ${player.name}`}
                    onClick={() =>
                      set(
                        player.id,
                        removed
                          ? (existing[player.id] ?? { goals: 0, assists: 0 })
                          : { goals: 0, assists: 0 },
                      )
                    }
                  >
                    {removed ? "Keep" : "Remove"}
                  </Button>
                </li>
              );
            })}
          </ul>
        </section>
      ) : null}

      <SaveBar
        count={changedIds.length}
        onSave={save}
        onDiscard={reset}
        pending={pending}
      />
    </div>
  );
}

function SquadColumn({
  club,
  players,
  values,
  changed,
  lockAdd,
  lockRemove,
  onChange,
}: {
  club: string;
  players: SquadPlayer[];
  values: Record<string, StatLine>;
  changed: Set<string>;
  lockAdd: boolean;
  lockRemove: boolean;
  onChange: (id: string, line: StatLine) => void;
}) {
  const uid = useId();
  const [query, setQuery] = useState("");
  const shown = filterSquad(players, query);

  return (
    <section aria-labelledby={`${uid}-club`} className="flex min-w-0 flex-col gap-3">
      <h3 id={`${uid}-club`} className="truncate text-body font-medium text-fg">
        {club}
      </h3>
      <div className="flex flex-col gap-1">
        <Label htmlFor={`${uid}-search`} className="sr-only">
          Search {club}
        </Label>
        <Input
          id={`${uid}-search`}
          type="search"
          placeholder={`Search ${club}…`}
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          autoComplete="off"
        />
      </div>
      {players.length === 0 ? (
        <p className="text-small text-fg-subtle">No players in this squad.</p>
      ) : shown.length === 0 ? (
        <p className="text-small text-fg-subtle">Nobody called “{query.trim()}”.</p>
      ) : (
        <ul className="flex flex-col divide-y divide-border rounded-md bg-bg-raised">
          {shown.map((player) => {
            const line = values[player.id] ?? { goals: 0, assists: 0 };
            const dirty = changed.has(player.id);
            return (
              <li
                key={player.id}
                data-changed={dirty || undefined}
                className={cn(
                  "flex flex-wrap items-center gap-x-3 gap-y-1 border-l-2 border-transparent px-3 py-1.5",
                  dirty && "border-l-[var(--accent-blue)] bg-bg-hover",
                )}
              >
                <span
                  title={player.name}
                  className="min-w-0 flex-1 basis-32 truncate text-body text-fg"
                >
                  {player.name}
                  {dirty ? <span className="sr-only"> (unsaved)</span> : null}
                </span>
                <span className="flex items-center gap-3">
                  <Stepper
                    label="G"
                    value={line.goals}
                    addLabel={`Add a goal for ${player.name}`}
                    removeLabel={`Remove a goal for ${player.name}`}
                    groupLabel={`Goals for ${player.name}`}
                    addDisabled={lockAdd}
                    removeDisabled={lockRemove}
                    onStep={(delta) => onChange(player.id, stepLine(line, "goals", delta))}
                  />
                  <Stepper
                    label="A"
                    value={line.assists}
                    addLabel={`Add an assist for ${player.name}`}
                    removeLabel={`Remove an assist for ${player.name}`}
                    groupLabel={`Assists for ${player.name}`}
                    addDisabled={lockAdd}
                    removeDisabled={lockRemove}
                    onStep={(delta) => onChange(player.id, stepLine(line, "assists", delta))}
                  />
                </span>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}

const STEP_BUTTON =
  "inline-flex size-11 shrink-0 items-center justify-center rounded-md border border-border bg-bg-elev text-fg transition-colors hover:bg-bg-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-blue)] disabled:pointer-events-none disabled:opacity-40";

function Stepper({
  label,
  value,
  addLabel,
  removeLabel,
  groupLabel,
  addDisabled,
  removeDisabled,
  onStep,
}: {
  label: string;
  value: number;
  addLabel: string;
  removeLabel: string;
  groupLabel: string;
  addDisabled: boolean;
  removeDisabled: boolean;
  onStep: (delta: number) => void;
}) {
  return (
    <span role="group" aria-label={groupLabel} className="flex items-center gap-1">
      <span aria-hidden className="w-3 text-small text-fg-subtle">
        {label}
      </span>
      <button
        type="button"
        className={STEP_BUTTON}
        aria-label={removeLabel}
        disabled={removeDisabled || value === 0}
        onClick={() => onStep(-1)}
      >
        <Minus className="size-4" />
      </button>
      <output
        className={cn(
          "w-6 text-center font-display tabular-nums text-body",
          value > 0 ? "text-fg" : "text-fg-subtle",
        )}
      >
        {value}
      </output>
      <button
        type="button"
        className={STEP_BUTTON}
        aria-label={addLabel}
        disabled={addDisabled}
        onClick={() => onStep(1)}
      >
        <Plus className="size-4" />
      </button>
    </span>
  );
}

// ---------------------------------------------------------------------------
/** Score ✓ · MOTM ✓/— · Scorers g/total, from what is saved. */
export function ResultChecklist({
  status,
  homeScore,
  awayScore,
  motm,
  goalsRecorded,
}: {
  status: string;
  homeScore: number | null;
  awayScore: number | null;
  motm: boolean;
  goalsRecorded: number;
}) {
  const list = resultChecklist({ status, homeScore, awayScore, motm, goalsRecorded });
  const scorersWarn = list.total !== null && !list.scorersDone;
  return (
    <ul
      aria-label="Result checklist"
      className="flex flex-wrap items-center gap-x-4 gap-y-2 rounded-xl bg-bg-elev px-4 py-3 text-body shadow-e1"
    >
      <ChecklistItem done={list.score} label="Score" value={list.score ? "✓" : "—"} />
      <ChecklistItem done={list.motm} label="MOTM" value={list.motm ? "✓" : "—"} />
      <ChecklistItem
        done={list.scorersDone}
        warn={scorersWarn}
        label="Scorers"
        value={`${list.goals}/${list.total ?? "—"}`}
      />
    </ul>
  );
}

function ChecklistItem({
  done,
  warn,
  label,
  value,
}: {
  done: boolean;
  warn?: boolean;
  label: string;
  value: string;
}) {
  return (
    <li className="flex items-center gap-2">
      <span
        aria-hidden
        className={cn(
          "inline-flex size-5 items-center justify-center rounded-full",
          done
            ? "bg-success/20 text-success"
            : warn
              ? "bg-warning/20 text-badge-warning-fg"
              : "bg-bg-raised text-fg-subtle",
        )}
      >
        {done ? <Check className="size-3" /> : <Dot className="size-3" />}
      </span>
      <span className="text-fg-muted">{label}</span>
      <span className={cn("tabular-nums", done ? "text-fg" : warn ? "text-badge-warning-fg" : "text-fg-subtle")}>
        {value}
      </span>
      <span className="sr-only">{done ? "done" : warn ? "does not match the score" : "not yet"}</span>
    </li>
  );
}

"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";
import { saveFriendlyResult, type ResultInput } from "../actions";

export type SquadPlayer = { id: string; name: string; position: string };
export type Side = { teamId: string; name: string; players: SquadPlayer[] };
type Line = { goals: number; assists: number };

const INPUT =
  "min-h-11 rounded-md border border-input bg-bg px-3 text-body text-fg tabular-nums focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring";
const STATUSES: { value: ResultInput["status"]; label: string }[] = [
  { value: "scheduled", label: "Scheduled" },
  { value: "played", label: "Played" },
  { value: "postponed", label: "Postponed" },
];
const num = (v: string) => (v.trim() === "" ? null : Math.max(0, Math.min(99, Math.trunc(Number(v)) || 0)));

/**
 * The result in one form: status, score, player of the match, and the goals
 * and assists of each squad. Saved together (friendly_save_result), so it is
 * never half written.
 */
export function FriendlyResultForm({
  id, initial, home, away, lines: initialLines,
}: {
  id: string;
  initial: { status: ResultInput["status"]; homeScore: number | null; awayScore: number | null; motm: string | null };
  home: Side;
  away: Side;
  lines: Record<string, Line>;
}) {
  const router = useRouter();
  const [status, setStatus] = useState(initial.status);
  const [homeScore, setHomeScore] = useState(initial.homeScore === null ? "" : String(initial.homeScore));
  const [awayScore, setAwayScore] = useState(initial.awayScore === null ? "" : String(initial.awayScore));
  const [motm, setMotm] = useState(initial.motm ?? "");
  const [lines, setLines] = useState<Record<string, Line>>(initialLines);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const played = status === "played";

  const credited = useMemo(() => {
    const sum = (side: Side) => side.players.reduce((n, p) => n + (lines[p.id]?.goals ?? 0), 0);
    return { home: sum(home), away: sum(away) };
  }, [lines, home, away]);

  const setLine = (playerId: string, field: keyof Line, value: string) =>
    setLines((all) => ({ ...all, [playerId]: { ...(all[playerId] ?? { goals: 0, assists: 0 }), [field]: num(value) ?? 0 } }));

  async function save() {
    setBusy(true);
    setError(null);
    const payload: ResultInput = {
      id,
      status,
      homeScore: played ? num(homeScore) : null,
      awayScore: played ? num(awayScore) : null,
      motmPlayerId: played && motm ? motm : null,
      lines: [home, away].flatMap((side) =>
        side.players.map((p) => ({ playerId: p.id, teamId: side.teamId, goals: lines[p.id]?.goals ?? 0, assists: lines[p.id]?.assists ?? 0 })),
      ),
    };
    try {
      const r = await saveFriendlyResult(payload);
      if (r.error) setError(r.error);
      else {
        toast.success("Result saved");
        router.refresh();
      }
    } catch {
      setError("Could not reach the server. Nothing was changed.");
    } finally {
      setBusy(false);
    }
  }

  const squad = (side: Side, scored: number | null, creditedGoals: number) => (
    <div className="flex min-w-0 flex-col gap-2">
      <div className="flex items-baseline justify-between gap-2">
        <h3 className="font-medium text-fg">{side.name}</h3>
        <span className={cn("text-small tabular-nums", scored !== null && creditedGoals > scored ? "text-danger" : "text-fg-subtle")}>
          {creditedGoals} of {scored ?? "–"} goals credited
        </span>
      </div>
      {side.players.length === 0 ? (
        <p className="text-small text-fg-muted">No players in this squad.</p>
      ) : (
        <table className="w-full text-small">
          <thead className="text-fg-subtle">
            <tr>
              <th scope="col" className="py-1 text-left font-medium">Player</th>
              <th scope="col" className="w-20 py-1 text-right font-medium">Goals</th>
              <th scope="col" className="w-20 py-1 text-right font-medium">Assists</th>
            </tr>
          </thead>
          <tbody>
            {side.players.map((p) => (
              <tr key={p.id} className="border-t border-border">
                <th scope="row" className="py-1 pr-2 text-left font-normal text-fg">
                  {p.name} <span className="text-fg-subtle">{p.position}</span>
                </th>
                {(["goals", "assists"] as const).map((field) => (
                  <td key={field} className="py-1 text-right">
                    <input
                      aria-label={`${p.name} ${field}`}
                      inputMode="numeric"
                      value={lines[p.id]?.[field] ? String(lines[p.id][field]) : ""}
                      placeholder="0"
                      onChange={(e) => setLine(p.id, field, e.target.value)}
                      className={cn(INPUT, "w-16 text-right")}
                    />
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </div>
  );

  return (
    <div className="flex flex-col gap-5">
      <div role="radiogroup" aria-label="Status" className="inline-flex w-fit gap-1 rounded-lg bg-bg-raised p-1">
        {STATUSES.map((s) => (
          <button
            key={s.value}
            type="button"
            role="radio"
            aria-checked={status === s.value}
            onClick={() => setStatus(s.value)}
            className={cn(
              "min-h-11 rounded-md px-4 text-body font-medium focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring",
              status === s.value ? "bg-bg-elev text-fg shadow-e1" : "text-fg-muted hover:text-fg",
            )}
          >
            {s.label}
          </button>
        ))}
      </div>

      {played ? (
        <>
          <div className="flex flex-wrap items-end gap-4">
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="fr-home">{home.name}</Label>
              <input id="fr-home" inputMode="numeric" value={homeScore} onChange={(e) => setHomeScore(e.target.value.replace(/\D/g, ""))} className={cn(INPUT, "w-20 text-center text-title")} />
            </div>
            <span className="pb-3 text-fg-subtle">–</span>
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="fr-away">{away.name}</Label>
              <input id="fr-away" inputMode="numeric" value={awayScore} onChange={(e) => setAwayScore(e.target.value.replace(/\D/g, ""))} className={cn(INPUT, "w-20 text-center text-title")} />
            </div>
            <div className="flex min-w-56 flex-col gap-1.5">
              <Label htmlFor="fr-motm">Player of the match (optional)</Label>
              <select id="fr-motm" value={motm} onChange={(e) => setMotm(e.target.value)} className={INPUT}>
                <option value="">None</option>
                {[home, away].map((side) => (
                  <optgroup key={side.teamId} label={side.name}>
                    {side.players.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
                  </optgroup>
                ))}
              </select>
            </div>
          </div>
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            {squad(home, num(homeScore), credited.home)}
            {squad(away, num(awayScore), credited.away)}
          </div>
        </>
      ) : (
        <p className="text-body text-fg-muted">Choose Played to enter the score, the scorers and the player of the match.</p>
      )}

      <div className="flex flex-wrap items-center gap-3">
        <Button type="button" onClick={save} disabled={busy}>{busy ? "Saving…" : "Save result"}</Button>
        {error ? <p role="alert" className="text-small text-danger">{error}</p> : null}
      </div>
    </div>
  );
}

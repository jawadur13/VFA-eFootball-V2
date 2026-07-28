"use client";

import Link from "next/link";
import { useActionState, useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { Trash2, Plus } from "lucide-react";
import {
  createMatch,
  wireBracket,
  deleteMatch,
  type ActionResult,
} from "./fixtures-actions";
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
type StageOption = { id: string; name: string; type: string };
type MatchRow = {
  id: string;
  stage_name: string;
  home_name: string | null;
  away_name: string | null;
  home_score: number | null;
  away_score: number | null;
  status: string;
  bracket_slot: string | null;
  is_two_legged: boolean;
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
}: {
  competitionId: string;
  slug: string;
  stages: StageOption[];
  participants: Team[];
  matches: MatchRow[];
}) {
  const manualStages = stages.filter((s) => s.type !== "league");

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
        <p className="text-sm text-fg-muted">
          Add a group or knockout stage to create matches manually. League
          fixtures are auto-generated from the Stages tab.
        </p>
      )}

      {matches.length > 0 ? (
        <div className="overflow-x-auto rounded-lg border border-border">
          <table className="w-full min-w-[32rem] text-sm">
            <thead className="bg-bg-elev text-left text-fg-muted">
              <tr>
                <th className="px-3 py-2 font-medium">Stage</th>
                <th className="px-3 py-2 font-medium">Match</th>
                <th className="px-3 py-2 font-medium">Score</th>
                <th className="px-3 py-2 font-medium">Status</th>
                <th className="px-3 py-2 text-right font-medium">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {matches.map((m) => (
                <tr key={m.id}>
                  <td className="px-3 py-2 text-fg-muted">{m.stage_name}</td>
                  <td className="px-3 py-2 text-fg">
                    {m.home_name ?? TBD}{" "}
                    <span className="text-fg-subtle">vs</span>{" "}
                    {m.away_name ?? TBD}
                    {m.is_two_legged ? (
                      <Badge variant="outline" className="ml-2">
                        2-leg
                      </Badge>
                    ) : null}
                    {m.bracket_slot ? (
                      <span className="ml-2 text-xs text-fg-subtle">
                        [{m.bracket_slot}]
                      </span>
                    ) : null}
                  </td>
                  <td className="tnum px-3 py-2 text-fg">
                    {m.home_score !== null && m.away_score !== null
                      ? `${m.home_score}–${m.away_score}`
                      : "—"}
                  </td>
                  <td className="px-3 py-2">
                    <Badge
                      variant={m.status === "played" ? "default" : "secondary"}
                    >
                      {m.status}
                    </Badge>
                  </td>
                  <td className="px-3 py-2">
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
      ) : (
        <p className="text-sm text-fg-muted">No matches yet.</p>
      )}

      {matches.length > 1 ? (
        <BracketWiring slug={slug} matches={matches} />
      ) : null}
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
  const [stageId, setStageId] = useState(stages[0]?.id ?? "");
  const [home, setHome] = useState("");
  const [away, setAway] = useState("");
  const [action, pending] = useToastAction(createMatch);

  return (
    <form
      action={action}
      className="flex flex-wrap items-end gap-2 rounded-md border border-border p-3"
    >
      <input type="hidden" name="competition_id" value={competitionId} />
      <input type="hidden" name="slug" value={slug} />
      <input type="hidden" name="stage_id" value={stageId} />
      <input type="hidden" name="home_team_id" value={home} />
      <input type="hidden" name="away_team_id" value={away} />

      <div className="flex w-full flex-col gap-1 sm:w-auto">
        <Label className="text-xs">Stage</Label>
        <Select value={stageId} onValueChange={setStageId}>
          <SelectTrigger className="w-full sm:w-40">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {stages.map((s) => (
              <SelectItem key={s.id} value={s.id}>
                {s.name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      <div className="flex w-full flex-col gap-1 sm:w-auto">
        <Label className="text-xs">Home (optional / TBD)</Label>
        <Select value={home} onValueChange={setHome}>
          <SelectTrigger className="w-full sm:w-40">
            <SelectValue placeholder="TBD" />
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
        <Label className="text-xs">Away (optional / TBD)</Label>
        <Select value={away} onValueChange={setAway}>
          <SelectTrigger className="w-full sm:w-40">
            <SelectValue placeholder="TBD" />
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
        <Label htmlFor="bracket_slot" className="text-xs">
          Bracket label
        </Label>
        <Input
          id="bracket_slot"
          name="bracket_slot"
          placeholder="SF1"
          className="w-24"
        />
      </div>

      <label className="flex items-center gap-2 pb-2 text-sm text-fg-muted">
        <input
          type="checkbox"
          name="is_two_legged"
          className="size-4 accent-[var(--accent-blue)]"
        />
        Two-legged
      </label>

      <Button type="submit" disabled={pending || !stageId}>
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

function BracketWiring({
  slug,
  matches,
}: {
  slug: string;
  matches: MatchRow[];
}) {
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
      <p className="w-full text-xs font-medium text-fg-muted">
        Bracket wiring — send a match&apos;s winner into another match&apos;s slot.
      </p>
      <div className="flex flex-col gap-1">
        <Label className="text-xs">Winner of</Label>
        <Select value={source} onValueChange={setSource}>
          <SelectTrigger className="w-56">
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
        <Label className="text-xs">Advances to</Label>
        <Select value={target} onValueChange={setTarget}>
          <SelectTrigger className="w-56">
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
        <Label className="text-xs">Slot</Label>
        <Select value={slot} onValueChange={setSlot}>
          <SelectTrigger className="w-28">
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

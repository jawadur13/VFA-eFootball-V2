"use client";

import { useState, useTransition } from "react";
import { Lock, Unlock, AlertTriangle, Check, ArrowLeft, ArrowRight } from "lucide-react";
import { toast } from "sonner";
import { closeSeason, reopenSeason } from "./close-actions";
import { ExportButton } from "./season-controls";
import type { ActionResult } from "@/server/admin/shared";
import type { SeasonCloseReport, PlayerAward } from "@/server/admin/season-close";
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
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";

const initial: ActionResult = { error: null };

/** Radix has no empty option value, so "nobody" travels as a sentinel. */
const NONE = "none";

const STEPS = ["Check", "Honours", "Confirm"] as const;

function AwardLine({ label, awards }: { label: string; awards: PlayerAward[] }) {
  if (awards.length === 0) return null;
  return (
    <p className="text-sm text-fg-muted">
      <span className="text-fg-subtle">{label}:</span>{" "}
      <span className="text-fg-body">
        {awards.map((a) => `${a.name} (${a.value})`).join(", ")}
      </span>
      {awards.length > 1 ? (
        <span className="text-fg-subtle"> — joint</span>
      ) : null}
    </p>
  );
}

/**
 * The close dialog (D18 / spec 07 §3.1).
 *
 * Deliberately slow: a pre-flight report, an explicit champion for every
 * competition, the consequences in plain words, and a typed phrase. Every step
 * stays mounted so the whole thing submits as one form.
 */
export function CloseSeasonDialog({
  season,
  report,
  phrase,
}: {
  season: { id: string; number: number; name: string; slug: string };
  report: SeasonCloseReport;
  phrase: string;
}) {
  const [open, setOpen] = useState(false);
  const [step, setStep] = useState(0);
  const [typed, setTyped] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  function action(formData: FormData) {
    startTransition(async () => {
      const result = await closeSeason(initial, formData);
      if (result.error) {
        setError(result.error);
      } else {
        setError(null);
        setOpen(false);
        setStep(0);
        setTyped("");
        toast.success(`${season.name} is closed and archived.`);
      }
    });
  }

  const problems = [
    report.unplayedTotal > 0
      ? `${report.unplayedTotal} match${report.unplayedTotal === 1 ? "" : "es"} not played`
      : null,
    report.activeGameweeks > 0
      ? `${report.activeGameweeks} Gameweek${report.activeGameweeks === 1 ? "" : "s"} still active`
      : null,
    report.withoutChampion > 0
      ? `${report.withoutChampion} competition${report.withoutChampion === 1 ? "" : "s"} without a champion`
      : null,
    report.rulebookPublished ? null : "the rulebook has never been published",
  ].filter((line): line is string => line !== null);

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        setOpen(next);
        if (!next) {
          setStep(0);
          setTyped("");
          setError(null);
        }
      }}
    >
      <DialogTrigger asChild>
        <Button variant="secondary" size="sm">
          <Lock className="size-4" />
          Close season
        </Button>
      </DialogTrigger>
      <DialogContent className="max-h-[90vh] gap-4 overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>Close {season.name}</DialogTitle>
          <DialogDescription>
            Step {step + 1} of {STEPS.length} — {STEPS[step]}
          </DialogDescription>
        </DialogHeader>

        <form action={action} className="flex flex-col gap-4">
          <input type="hidden" name="id" value={season.id} />

          {/* --- 1 · pre-flight ------------------------------------------- */}
          <div hidden={step !== 0} className="flex flex-col gap-4">
            {problems.length === 0 ? (
              <p className="flex items-start gap-2 rounded-lg border border-border bg-bg-elev p-3 text-sm text-fg-body">
                <Check className="mt-0.5 size-4 shrink-0 text-success" />
                Everything is finished — no unplayed matches, no open Gameweeks,
                every competition has a champion.
              </p>
            ) : (
              <div className="flex flex-col gap-2 rounded-lg border border-warning/40 bg-warning/5 p-3">
                <p className="flex items-center gap-2 text-sm font-medium text-fg">
                  <AlertTriangle className="size-4 text-warning" />
                  Worth a look before you close
                </p>
                <ul className="list-inside list-disc text-sm text-fg-muted">
                  {problems.map((line) => (
                    <li key={line}>{line}</li>
                  ))}
                </ul>
                <p className="text-xs text-fg-subtle">
                  None of this blocks the close — it is here so nothing is
                  archived by accident.
                </p>
              </div>
            )}

            <div className="flex flex-col gap-2">
              {report.competitions.map((competition) => (
                <div
                  key={competition.id}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border px-3 py-2"
                >
                  <span className="text-sm text-fg-body">{competition.name}</span>
                  <span className="flex items-center gap-2 text-xs text-fg-muted">
                    <span className="tnum">
                      {competition.totalMatches - competition.unplayedMatches}/
                      {competition.totalMatches} played
                    </span>
                    <Badge variant={competition.champion ? "secondary" : "outline"}>
                      {competition.champion ? competition.champion.name : "no champion"}
                    </Badge>
                  </span>
                </div>
              ))}
            </div>

            <div className="flex flex-wrap items-center gap-2 rounded-lg border border-border bg-bg-elev p-3">
              <span className="text-sm text-fg-muted">
                Take a copy of the season before it is locked.
              </span>
              <ExportButton seasonId={season.id} seasonSlug={season.slug} />
            </div>
          </div>

          {/* --- 2 · honours ---------------------------------------------- */}
          <div hidden={step !== 1} className="flex flex-col gap-3">
            <p className="text-sm text-fg-muted">
              Confirm who won what. The picks below are computed — from the
              final for a knockout, from the table for a league — and are yours
              to change.
            </p>

            {report.competitions.map((competition) => (
              <div
                key={competition.id}
                className="flex flex-col gap-3 rounded-lg border border-border p-3"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-medium text-fg">{competition.name}</span>
                  <span className="text-xs text-fg-subtle">
                    {competition.source === "final"
                      ? "from the final"
                      : competition.source === "table"
                        ? "from the table"
                        : "not decided automatically"}
                  </span>
                </div>

                <div className="grid gap-3 sm:grid-cols-2">
                  <div className="flex flex-col gap-1.5">
                    <Label htmlFor={`champion-${competition.id}`}>Champion</Label>
                    <Select
                      name={`champion:${competition.id}`}
                      defaultValue={competition.champion?.id ?? NONE}
                    >
                      <SelectTrigger id={`champion-${competition.id}`} className="w-full">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value={NONE}>No champion</SelectItem>
                        {competition.teams.map((team) => (
                          <SelectItem key={team.id} value={team.id}>
                            {team.name}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="flex flex-col gap-1.5">
                    <Label htmlFor={`runner-up-${competition.id}`}>Runner-up</Label>
                    <Select
                      name={`runner_up:${competition.id}`}
                      defaultValue={competition.runnerUp?.id ?? NONE}
                    >
                      <SelectTrigger id={`runner-up-${competition.id}`} className="w-full">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value={NONE}>No runner-up</SelectItem>
                        {competition.teams.map((team) => (
                          <SelectItem key={team.id} value={team.id}>
                            {team.name}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                </div>

                <AwardLine label="Top scorer" awards={competition.topScorers} />
                <AwardLine label="Top assister" awards={competition.topAssisters} />
              </div>
            ))}

            <div className="flex flex-col gap-1 rounded-lg border border-border bg-bg-elev p-3">
              <span className="text-sm font-medium text-fg">Season-wide</span>
              <AwardLine label="Golden Boot" awards={report.combinedTopScorers} />
              <AwardLine label="Most assists" awards={report.combinedTopAssisters} />
              {report.combinedTopScorers.length === 0 &&
              report.combinedTopAssisters.length === 0 ? (
                <span className="text-sm text-fg-subtle">
                  No goals or assists were recorded this season.
                </span>
              ) : null}
            </div>
          </div>

          {/* --- 3 · confirm ---------------------------------------------- */}
          <div hidden={step !== 2} className="flex flex-col gap-4">
            <div className="flex flex-col gap-2 rounded-lg border border-danger/40 bg-danger/5 p-3">
              <p className="flex items-center gap-2 text-sm font-medium text-fg">
                <AlertTriangle className="size-4 text-danger" />
                What closing does
              </p>
              <ul className="list-inside list-disc text-sm text-fg-muted">
                <li>
                  Results, standings, stats, brackets and Gameweeks for{" "}
                  {season.name} become read-only — the database refuses the
                  write, not just the screen.
                </li>
                <li>Honours and squad snapshots are written to the archive.</li>
                <li>Open squad memberships are closed with today&apos;s date.</li>
                <li>The published rulebook is stored against the season.</li>
                <li>The four competitions are marked completed.</li>
                <li>Only the owner can reopen it.</li>
              </ul>
            </div>

            <div className="flex flex-col gap-2">
              <Label htmlFor="confirm">
                Type <span className="font-mono text-fg">{phrase}</span> to confirm
              </Label>
              <Input
                id="confirm"
                name="confirm"
                autoComplete="off"
                value={typed}
                onChange={(event) => setTyped(event.target.value)}
                placeholder={phrase}
              />
            </div>
          </div>

          {error ? (
            <p className="text-sm text-danger" role="alert">
              {error}
            </p>
          ) : null}

          <DialogFooter className="gap-2 sm:justify-between">
            <Button
              type="button"
              variant="ghost"
              disabled={step === 0 || pending}
              onClick={() => setStep((s) => Math.max(0, s - 1))}
            >
              <ArrowLeft className="size-4" />
              Back
            </Button>
            {step < STEPS.length - 1 ? (
              <Button type="button" onClick={() => setStep((s) => s + 1)}>
                Continue
                <ArrowRight className="size-4" />
              </Button>
            ) : (
              <Button
                type="submit"
                variant="destructive"
                disabled={pending || typed.trim().toUpperCase() !== phrase}
              >
                <Lock className="size-4" />
                {pending ? "Closing…" : `Close ${season.name}`}
              </Button>
            )}
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

/**
 * The escape hatch (D37). Rendered only for the owner — nobody else is told it
 * exists.
 */
export function ReopenSeasonDialog({
  season,
}: {
  season: { id: string; name: string };
}) {
  const [open, setOpen] = useState(false);
  const [typed, setTyped] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  function action(formData: FormData) {
    startTransition(async () => {
      const result = await reopenSeason(initial, formData);
      if (result.error) {
        setError(result.error);
      } else {
        setError(null);
        setOpen(false);
        setTyped("");
        toast.success(`${season.name} is open again.`);
      }
    });
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        setOpen(next);
        if (!next) {
          setTyped("");
          setError(null);
        }
      }}
    >
      <DialogTrigger asChild>
        <Button variant="ghost" size="sm">
          <Unlock className="size-4" />
          Reopen
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Reopen {season.name}</DialogTitle>
          <DialogDescription>
            Only you can do this, and it is written to the audit log.
          </DialogDescription>
        </DialogHeader>
        <form action={action} className="flex flex-col gap-4">
          <input type="hidden" name="id" value={season.id} />
          <ul className="list-inside list-disc rounded-lg border border-border bg-bg-elev p-3 text-sm text-fg-muted">
            <li>The season becomes editable again and its competitions active.</li>
            <li>
              Its honours and squad snapshots are removed — closing again rebuilds
              them from the corrected data.
            </li>
            <li>
              Squad memberships closed on the season&apos;s end date are reopened,
              including any player genuinely released that day.
            </li>
          </ul>
          <div className="flex flex-col gap-2">
            <Label htmlFor="reopen-confirm">
              Type <span className="font-mono text-fg">{season.name}</span> to confirm
            </Label>
            <Input
              id="reopen-confirm"
              name="confirm"
              autoComplete="off"
              value={typed}
              onChange={(event) => setTyped(event.target.value)}
              placeholder={season.name}
            />
          </div>
          {error ? (
            <p className="text-sm text-danger" role="alert">
              {error}
            </p>
          ) : null}
          <DialogFooter>
            <Button
              type="submit"
              disabled={
                pending || typed.trim().toLowerCase() !== season.name.toLowerCase()
              }
            >
              <Unlock className="size-4" />
              {pending ? "Reopening…" : "Reopen season"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

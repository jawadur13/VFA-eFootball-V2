"use client";

import { useState, useTransition } from "react";
import { ArrowUp, ArrowDown, Check, RotateCcw } from "lucide-react";
import { toast } from "sonner";
import { resolveTie, clearTie } from "./actions";
import type { LevelCluster } from "@/server/admin/tie-breaks";
import type { ActionResult } from "@/server/admin/shared";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { ConfirmAction } from "@/components/ui/confirm-action";
import { TeamCrest } from "@/components/public/team-crest";

const initial: ActionResult = { error: null };

/**
 * One unresolved tie, reordered in place.
 *
 * Deliberately not drag-and-drop: two or three rows, on a phone as often as a
 * desktop, where arrows are quicker and cannot be half-dropped.
 */
export function TieCard({ cluster }: { cluster: LevelCluster }) {
  const [order, setOrder] = useState(cluster.teams);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  const dirty =
    cluster.teams.some((team, index) => order[index]?.teamId !== team.teamId) ||
    !cluster.resolved;

  function move(index: number, by: number) {
    const next = [...order];
    const target = index + by;
    if (target < 0 || target >= next.length) return;
    [next[index], next[target]] = [next[target], next[index]];
    setOrder(next);
  }

  function submit(action: typeof resolveTie) {
    startTransition(async () => {
      const formData = new FormData();
      formData.set("stage_id", cluster.stageId);
      formData.set("group_id", cluster.groupId ?? "");
      formData.set("order", order.map((t) => t.teamId).join(","));
      const result = await action(initial, formData);
      if (result.error) {
        setError(result.error);
      } else {
        setError(null);
        toast.success(
          action === resolveTie ? "Order saved." : "Decision cleared — the teams sit level again.",
        );
      }
    });
  }

  // Clearing throws away a decision someone made, so it asks first; Undo puts
  // the saved order back (the order this card was given, not any unsaved moves).
  function send(action: typeof resolveTie, teams: { teamId: string }[]) {
    const formData = new FormData();
    formData.set("stage_id", cluster.stageId);
    formData.set("group_id", cluster.groupId ?? "");
    formData.set("order", teams.map((t) => t.teamId).join(","));
    return action(initial, formData);
  }
  const where = `${cluster.competitionName}${cluster.groupName ? ` — ${cluster.groupName}` : ""}`;

  return (
    <div className="flex flex-col gap-3 rounded-xl bg-bg-elev shadow-e1 p-4">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="flex flex-col gap-1">
          <span className="font-medium text-fg">
            {cluster.competitionName}
            {cluster.groupName ? ` — ${cluster.groupName}` : ""}
          </span>
          <span className="text-small text-fg-subtle">
            {cluster.stageName} · {cluster.points} pts · GD {cluster.goalDiff} · GF{" "}
            {cluster.goalsFor} · head-to-head {cluster.h2hPts}
          </span>
        </div>
        <Badge variant={cluster.resolved ? "secondary" : "outline"}>
          {cluster.resolved ? "decided" : "needs a decision"}
        </Badge>
      </div>

      <ol className="flex flex-col gap-1">
        {order.map((team, index) => (
          <li
            key={team.teamId}
            className="flex items-center gap-3 rounded-lg bg-bg-raised px-3 py-2"
          >
            <span className="tnum w-5 text-body text-fg-muted">{index + 1}</span>
            <TeamCrest name={team.name} logoUrl={team.logoUrl} size={20} />
            <span className="flex-1 text-body text-fg-body">{team.name}</span>
            <span className="flex gap-1">
              <Button
                type="button"
                variant="ghost"
                size="icon"
                aria-label={`Move ${team.name} up`}
                disabled={index === 0 || pending}
                onClick={() => move(index, -1)}
              >
                <ArrowUp className="size-4" />
              </Button>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                aria-label={`Move ${team.name} down`}
                disabled={index === order.length - 1 || pending}
                onClick={() => move(index, 1)}
              >
                <ArrowDown className="size-4" />
              </Button>
            </span>
          </li>
        ))}
      </ol>

      {error ? (
        <p className="text-body text-danger" role="alert">
          {error}
        </p>
      ) : null}

      <div className="flex flex-wrap gap-2">
        <Button
          type="button"
          size="sm"
          disabled={pending || !dirty}
          onClick={() => submit(resolveTie)}
        >
          <Check className="size-4" />
          {pending ? "Saving…" : "Save this order"}
        </Button>
        {cluster.resolved ? (
          <ConfirmAction
            trigger={
              <Button type="button" size="sm" variant="ghost" disabled={pending}>
                <RotateCcw className="size-4" aria-hidden="true" />
                Clear decision
              </Button>
            }
            title={`Clear the decided order in ${where}?`}
            body={`${cluster.teams.map((t) => t.name).join(", ")} sit level again on ${cluster.points} pts until someone decides.`}
            confirmLabel="Clear decision"
            pendingLabel="Clearing…"
            onConfirm={() => send(clearTie, order)}
            successMessage="Decision cleared — the teams sit level again."
            undo={{ run: () => send(resolveTie, cluster.teams) }}
          />
        ) : null}
      </div>
    </div>
  );
}

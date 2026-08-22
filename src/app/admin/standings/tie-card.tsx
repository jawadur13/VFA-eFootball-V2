"use client";

import { useState, useTransition } from "react";
import { ArrowUp, ArrowDown, Check, RotateCcw } from "lucide-react";
import { toast } from "sonner";
import { resolveTie, clearTie } from "./actions";
import type { LevelCluster } from "@/server/admin/tie-breaks";
import type { ActionResult } from "@/server/admin/shared";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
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

  return (
    <div className="flex flex-col gap-3 rounded-lg border border-border bg-bg-elev p-4">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="flex flex-col gap-1">
          <span className="font-medium text-fg">
            {cluster.competitionName}
            {cluster.groupName ? ` — ${cluster.groupName}` : ""}
          </span>
          <span className="text-xs text-fg-subtle">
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
            className="flex items-center gap-3 rounded-md border border-border bg-bg px-3 py-2"
          >
            <span className="tnum w-5 text-sm text-fg-muted">{index + 1}</span>
            <TeamCrest name={team.name} logoUrl={team.logoUrl} size={20} />
            <span className="flex-1 text-sm text-fg-body">{team.name}</span>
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
        <p className="text-sm text-danger" role="alert">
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
          <Button
            type="button"
            size="sm"
            variant="ghost"
            disabled={pending}
            onClick={() => submit(clearTie)}
          >
            <RotateCcw className="size-4" />
            Clear decision
          </Button>
        ) : null}
      </div>
    </div>
  );
}

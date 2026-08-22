"use client";

import { useActionState, useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { Trash2, Plus, Wand2 } from "lucide-react";
import {
  createStage,
  deleteStage,
  createGroup,
  assignTeamToGroup,
  removeTeamFromGroup,
} from "./actions";
import type { ActionResult } from "@/server/admin/shared";
import { generateRounds } from "./fixtures-actions";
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
type GroupTeam = { team_id: string; team_name: string };
type Group = { id: string; name: string; teams: GroupTeam[] };
type Stage = {
  id: string;
  name: string;
  type: string;
  order: number;
  matchCount: number;
  groups: Group[];
};

const initial: ActionResult = { error: null };

function useToastAction(fn: (p: ActionResult, f: FormData) => Promise<ActionResult>) {
  const [state, action, pending] = useActionState(fn, initial);
  const wasPending = useRef(false);
  useEffect(() => {
    if (wasPending.current && !pending && state.error) toast.error(state.error);
    wasPending.current = pending;
  }, [pending, state]);
  return [action, pending] as const;
}

const STAGE_TYPES_BY_FORMAT: Record<string, { value: string; label: string }[]> = {
  round_robin: [
    { value: "league", label: "League (round-robin)" },
  ],
  swiss_ko: [
    { value: "swiss", label: "Swiss league (manual)" },
    { value: "knockout", label: "Knockout" },
  ],
  groups_ko: [
    { value: "group", label: "Group stage" },
    { value: "knockout", label: "Knockout" },
  ],
  knockout: [
    { value: "knockout", label: "Knockout" },
  ],
};

export function StagesManager({
  competitionId,
  slug,
  competitionCode,
  competitionFormat,
  participants,
  stages,
}: {
  competitionId: string;
  slug: string;
  competitionCode: string;
  competitionFormat: string;
  participants: Team[];
  stages: Stage[];
}) {
  return (
    <div className="flex flex-col gap-5">
      <CreateStage competitionId={competitionId} slug={slug} competitionFormat={competitionFormat} />
      {stages.length === 0 ? (
        <p className="text-sm text-fg-muted">
          No stages yet. Add a league, group, or knockout stage above.
        </p>
      ) : (
        stages.map((stage) => (
          <StageCard
            key={stage.id}
            stage={stage}
            slug={slug}
            competitionId={competitionId}
            competitionCode={competitionCode}
            participants={participants}
          />
        ))
      )}
    </div>
  );
}

function CreateStage({
  competitionId,
  slug,
  competitionFormat,
}: {
  competitionId: string;
  slug: string;
  competitionFormat: string;
}) {
  const stageTypes = STAGE_TYPES_BY_FORMAT[competitionFormat] ?? [];
  const [type, setType] = useState(stageTypes[0]?.value ?? "knockout");
  const [action, pending] = useToastAction(createStage);
  return (
    <form
      action={action}
      className="flex flex-wrap items-end gap-2 rounded-md border border-border p-3"
    >
      <input type="hidden" name="competition_id" value={competitionId} />
      <input type="hidden" name="slug" value={slug} />
      <input type="hidden" name="type" value={type} />
      <div className="flex flex-col gap-1">
        <Label htmlFor="stage-name" className="text-xs">
          Stage name
        </Label>
        <Input
          id="stage-name"
          name="name"
          placeholder="League Phase"
          required
          className="w-full sm:w-48"
        />
      </div>
      {stageTypes.length > 1 ? (
      <div className="flex flex-col gap-1">
        <Label className="text-xs">Type</Label>
        <Select value={type} onValueChange={setType}>
          <SelectTrigger className="w-full sm:w-44">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {stageTypes.map((t) => (
              <SelectItem key={t.value} value={t.value}>
                {t.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
      ) : (
        <input type="hidden" name="type" value={type} />
      )}
      <div className="flex flex-col gap-1">
        <Label htmlFor="stage-order" className="text-xs">
          Order
        </Label>
        <Input
          id="stage-order"
          name="order"
          type="number"
          defaultValue={1}
          className="w-20"
        />
      </div>
      <Button type="submit" disabled={pending}>
        <Plus className="size-4" />
        Add stage
      </Button>
    </form>
  );
}

function canGenerateFixtures(competitionCode: string, stageType: string): boolean {
  if (competitionCode === "VPL" && stageType === "league") return true;
  if (competitionCode === "VCL" && stageType === "group") return true;
  return false;
}

function StageCard({
  stage,
  slug,
  competitionId,
  competitionCode,
  participants,
}: {
  stage: Stage;
  slug: string;
  competitionId: string;
  competitionCode: string;
  participants: Team[];
}) {
  const [deleteAction, deletePending] = useToastAction(deleteStage);
  const [genAction, genPending] = useToastAction(generateRounds);

  const generationAllowed = canGenerateFixtures(competitionCode, stage.type);

  return (
    <div className="rounded-lg border border-border bg-bg-elev p-4">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <h3 className="font-medium text-fg">{stage.name}</h3>
          <Badge variant="secondary">{stage.type}</Badge>
          <span className="text-xs text-fg-muted">
            {stage.matchCount} match{stage.matchCount === 1 ? "" : "es"}
          </span>
        </div>
        <form action={deleteAction}>
          <input type="hidden" name="id" value={stage.id} />
          <input type="hidden" name="slug" value={slug} />
          <Button
            type="submit"
            variant="ghost"
            size="icon"
            disabled={deletePending}
            aria-label="Delete stage"
            className="text-fg-muted hover:text-danger"
          >
            <Trash2 className="size-4" />
          </Button>
        </form>
      </div>

      {stage.type === "group" ? (
        <div className="mt-4 flex flex-col gap-3">
          <CreateGroup stageId={stage.id} slug={slug} />
          {stage.groups.map((g) => (
            <GroupBlock
              key={g.id}
              group={g}
              slug={slug}
              participants={participants}
            />
          ))}
          {competitionCode === "VCL" ? (
            <form action={genAction} className="flex items-center gap-3">
              <input type="hidden" name="stage_id" value={stage.id} />
              <input type="hidden" name="slug" value={slug} />
              <input type="hidden" name="double_round" value="off" />
              <Button type="submit" variant="secondary" disabled={genPending}>
                <Wand2 className="size-4" />
                {genPending ? "Generating…" : "Generate group fixtures"}
              </Button>
              <span className="text-xs text-fg-subtle">
                Replaces existing group-stage fixtures.
              </span>
            </form>
          ) : null}
        </div>
      ) : null}

      {generationAllowed ? (
        <form action={genAction} className="mt-4 flex items-center gap-3">
          <input type="hidden" name="stage_id" value={stage.id} />
          <input type="hidden" name="slug" value={slug} />
          {stage.type === "league" ? (
            <>
              <input type="hidden" name="double_round" value="on" />
              <span className="text-sm text-fg-muted">
                Double round-robin (home &amp; away)
              </span>
            </>
          ) : null}
          <Button type="submit" variant="secondary" disabled={genPending}>
            <Wand2 className="size-4" />
            {genPending ? "Generating…" : "Generate fixtures"}
          </Button>
          <span className="text-xs text-fg-subtle">
            Regenerating replaces existing fixtures for this stage.
          </span>
        </form>
      ) : stage.type === "swiss" || stage.type === "knockout" ? (
        <p className="mt-3 text-xs text-fg-subtle">
          {stage.type === "swiss"
            ? "Swiss stages use manual match creation on the Fixtures tab."
            : "Knockout stages use manual match creation on the Fixtures tab."}
        </p>
      ) : null}
      <input type="hidden" value={competitionId} readOnly />
    </div>
  );
}

function CreateGroup({ stageId, slug }: { stageId: string; slug: string }) {
  const [action, pending] = useToastAction(createGroup);
  return (
    <form action={action} className="flex flex-wrap items-end gap-2">
      <input type="hidden" name="stage_id" value={stageId} />
      <input type="hidden" name="slug" value={slug} />
      <Input name="name" placeholder="Group A" required className="w-32" />
      <Input
        name="order"
        type="number"
        defaultValue={1}
        className="w-20"
        aria-label="Group order"
      />
      <Button type="submit" variant="outline" size="sm" disabled={pending}>
        <Plus className="size-4" />
        Add group
      </Button>
    </form>
  );
}

function GroupBlock({
  group,
  slug,
  participants,
}: {
  group: Group;
  slug: string;
  participants: Team[];
}) {
  const [teamId, setTeamId] = useState("");
  const [assignAction, assignPending] = useToastAction(assignTeamToGroup);
  const [removeAction] = useToastAction(removeTeamFromGroup);
  const assigned = new Set(group.teams.map((t) => t.team_id));
  const available = participants.filter((t) => !assigned.has(t.id));

  return (
    <div className="rounded-md border border-border p-3">
      <p className="mb-2 text-sm font-medium text-fg">{group.name}</p>
      <div className="flex flex-wrap gap-2">
        {group.teams.map((t) => (
          <form key={t.team_id} action={removeAction}>
            <input type="hidden" name="group_id" value={group.id} />
            <input type="hidden" name="team_id" value={t.team_id} />
            <input type="hidden" name="slug" value={slug} />
            <button
              type="submit"
              className="flex items-center gap-1 rounded-full border border-border px-2 py-0.5 text-xs text-fg-muted hover:border-danger hover:text-danger"
            >
              {t.team_name}
              <Trash2 className="size-3" />
            </button>
          </form>
        ))}
        {group.teams.length === 0 ? (
          <span className="text-xs text-fg-subtle">No teams assigned.</span>
        ) : null}
      </div>
      <form action={assignAction} className="mt-3 flex items-end gap-2">
        <input type="hidden" name="group_id" value={group.id} />
        <input type="hidden" name="slug" value={slug} />
        <input type="hidden" name="team_id" value={teamId} />
        <Select value={teamId} onValueChange={setTeamId}>
          <SelectTrigger className="w-full sm:w-48">
            <SelectValue placeholder="Assign team…" />
          </SelectTrigger>
          <SelectContent>
            {available.map((t) => (
              <SelectItem key={t.id} value={t.id}>
                {t.name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Button type="submit" size="sm" disabled={assignPending || !teamId}>
          Assign
        </Button>
      </form>
    </div>
  );
}

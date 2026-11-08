"use client";

import { useId, useState, useTransition } from "react";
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
import { DeleteButton } from "@/components/delete-button";
import { ConfirmAction } from "@/components/ui/confirm-action";
import { useToastAction } from "@/components/admin/use-toast-action";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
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

const STAGE_TYPES_BY_FORMAT: Record<string, { value: string; label: string }[]> = {
  round_robin: [{ value: "league", label: "League (round-robin)" }],
  swiss_ko: [
    { value: "swiss", label: "Swiss league (manual)" },
    { value: "knockout", label: "Knockout" },
  ],
  groups_ko: [
    { value: "group", label: "Group stage" },
    { value: "knockout", label: "Knockout" },
  ],
  knockout: [{ value: "knockout", label: "Knockout" }],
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
      <CreateStage
        competitionId={competitionId}
        slug={slug}
        competitionFormat={competitionFormat}
      />
      {stages.length === 0 ? (
        <p className="text-body text-fg-muted">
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
  const uid = useId();
  const stageTypes = STAGE_TYPES_BY_FORMAT[competitionFormat] ?? [];
  const [type, setType] = useState(stageTypes[0]?.value ?? "knockout");
  const [action, pending] = useToastAction(createStage, (f) => `Stage ${String(f.get("name") ?? "").trim()} added.`);
  return (
    <form
      action={action}
      className="flex flex-wrap items-end gap-2 rounded-md bg-bg-raised p-3"
    >
      <input type="hidden" name="competition_id" value={competitionId} />
      <input type="hidden" name="slug" value={slug} />
      <input type="hidden" name="type" value={type} />
      <div className="flex flex-col gap-1">
        <Label htmlFor="stage-name" className="text-small">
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
          <Label htmlFor={`${uid}-type`} className="text-small">Type</Label>
          <Select value={type} onValueChange={setType}>
            <SelectTrigger id={`${uid}-type`} className="w-full sm:w-44">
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
        <Label htmlFor="stage-order" className="text-small">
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

/**
 * Generate (or regenerate) a stage's fixtures.
 *
 * This deletes every fixture in the stage, so the confirmation is a word typed
 * rather than a button pressed. The server refuses if any match is played or
 * live; the sentence says so before anyone gets that far.
 */
function GenerateFixturesDialog({ stage, slug }: { stage: Stage; slug: string }) {
  const uid = useId();
  const [open, setOpen] = useState(false);
  const [confirm, setConfirm] = useState("");
  const [pending, startTransition] = useTransition();

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        setOpen(next);
        if (!next) setConfirm("");
      }}
    >
      <DialogTrigger asChild>
        <Button type="button" variant="secondary">
          <Wand2 className="size-4" />
          Generate fixtures
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Generate fixtures for {stage.name}</DialogTitle>
        </DialogHeader>

        <form
          action={(formData) => {
            startTransition(async () => {
              const result = await generateRounds({ error: null }, formData);
              if (result.error) toast.error(result.error);
              else {
                toast.success("Fixtures generated.");
                setOpen(false);
                setConfirm("");
              }
            });
          }}
          className="flex flex-col gap-4"
        >
          <input type="hidden" name="stage_id" value={stage.id} />
          <input type="hidden" name="slug" value={slug} />
          <p className="text-body text-fg-body">
            This deletes the <strong>{stage.matchCount}</strong> fixture
            {stage.matchCount === 1 ? "" : "s"} currently in this stage and builds the
            schedule again. Any Gameweek assigned to a fixture is lost.
          </p>
          <p className="text-small text-fg-subtle">
            If any match in this stage has been played, nothing is changed and you will be
            told so.
          </p>

          <div className="flex flex-col gap-1">
            <Label htmlFor={`${uid}-confirm`} className="text-small">Type REGENERATE to confirm</Label>
            <Input
              id={`${uid}-confirm`}
              name="confirm"
              autoComplete="off"
              placeholder="REGENERATE"
              className="text-base md:text-body"
              value={confirm}
              onChange={(e) => setConfirm(e.target.value)}
            />
          </div>

          <DialogFooter>
            <Button type="submit" disabled={pending || confirm !== "REGENERATE"}>
              {pending ? "Generating…" : "Generate fixtures"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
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
  const generationAllowed = canGenerateFixtures(competitionCode, stage.type);

  return (
    <div className="rounded-xl bg-bg-elev shadow-e1 p-4">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <h3 className="font-medium text-fg">{stage.name}</h3>
          <Badge variant="secondary">{stage.type}</Badge>
          <span className="text-small text-fg-muted">
            {stage.matchCount} match{stage.matchCount === 1 ? "" : "es"}
          </span>
        </div>
        <DeleteButton
          action={deleteStage}
          id={stage.id}
          fields={{ slug }}
          label={`stage ${stage.name}`}
          description={
            stage.matchCount > 0
              ? `${stage.matchCount} match${stage.matchCount === 1 ? "" : "es"} in this stage will be deleted with it.`
              : "The stage has no matches."
          }
          confirmPhrase={stage.matchCount > 0 ? "DELETE" : undefined}
          successMessage="Stage deleted."
        />
      </div>

      {stage.type === "group" ? (
        <div className="mt-4 flex flex-col gap-3">
          <CreateGroup stageId={stage.id} slug={slug} />
          {stage.groups.map((g) => (
            <GroupBlock key={g.id} group={g} slug={slug} participants={participants} />
          ))}
        </div>
      ) : null}

      {generationAllowed ? (
        <div className="mt-4 flex items-center gap-3">
          {stage.type === "league" ? (
            <span className="text-body text-fg-muted">
              Double round-robin (home &amp; away)
            </span>
          ) : null}
          <GenerateFixturesDialog stage={stage} slug={slug} />
          <span className="text-small text-fg-subtle">
            Regenerating replaces existing fixtures for this stage.
          </span>
        </div>
      ) : stage.type === "swiss" || stage.type === "knockout" ? (
        <p className="mt-3 text-small text-fg-subtle">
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
  const [action, pending] = useToastAction(createGroup, (f) => `${String(f.get("name") ?? "").trim()} added.`);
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
  const [assignAction, assignPending] = useToastAction(assignTeamToGroup, (f) => {
    const team = participants.find((p) => p.id === f.get("team_id"));
    return `${team?.name ?? "Club"} added to ${group.name}.`;
  });
  const assigned = new Set(group.teams.map((t) => t.team_id));
  const available = participants.filter((t) => !assigned.has(t.id));

  return (
    <div className="rounded-md bg-bg-raised p-3">
      <p className="mb-2 text-body font-medium text-fg">{group.name}</p>
      <div className="flex flex-wrap gap-2">
        {group.teams.map((t) => (
          <RemoveFromGroup key={t.team_id} group={group} team={t} slug={slug} />
        ))}
        {group.teams.length === 0 ? (
          <span className="text-small text-fg-subtle">No teams assigned.</span>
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

/**
 * One club in a group, as a chip that removes it (spec A3, A10). It was a
 * one-tap 22px target beside other 22px targets; now it asks first, names the
 * club and the group, and the toast offers Undo — putting the club back is the
 * same assign the form below does.
 */
function RemoveFromGroup({ group, team, slug }: { group: Group; team: GroupTeam; slug: string }) {
  function send(action: typeof removeTeamFromGroup) {
    const formData = new FormData();
    formData.set("group_id", group.id);
    formData.set("team_id", team.team_id);
    formData.set("slug", slug);
    return action(initial, formData);
  }
  return (
    <ConfirmAction
      trigger={
        <button
          type="button"
          aria-label={`Remove ${team.team_name} from ${group.name}`}
          className="flex items-center gap-1 rounded-full border border-input px-2 py-0.5 text-small text-fg-muted hover:border-danger hover:text-danger focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring pointer-coarse:min-h-11 pointer-coarse:px-3"
        >
          {team.team_name}
          <Trash2 className="size-3" aria-hidden="true" />
        </button>
      }
      title={`Remove ${team.team_name} from ${group.name}?`}
      body="The club stays in the competition and can be assigned again."
      confirmLabel="Remove"
      pendingLabel="Removing…"
      onConfirm={() => send(removeTeamFromGroup)}
      successMessage={`${team.team_name} removed from ${group.name}.`}
      undo={{ run: () => send(assignTeamToGroup) }}
    />
  );
}

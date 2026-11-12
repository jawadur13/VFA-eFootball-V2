"use client";

import { useMemo, useRef, useState, useTransition } from "react";
import { toast } from "sonner";
import { Check, Search, X } from "lucide-react";
import { setParticipants } from "./actions";
import type { ActionResult } from "@/server/admin/shared";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { matchesText } from "@/lib/filter";
import { cn } from "@/lib/utils";
import { NoMatches } from "@/components/ui/no-matches";

type Team = { id: string; name: string; status: string };
type Participant = { id: string; team_id: string; team_name: string };

const initial: ActionResult = { error: null };

/**
 * Who is in this competition — the whole list, ticked.
 *
 * It used to be a dropdown and an Add button: pick a club, submit, wait,
 * repeat. Sixteen clubs meant sixteen round trips, and because each added club
 * left the dropdown the list never sat still under the cursor.
 *
 * Now every club is on screen with a tick, so enrolling a group stage is a
 * handful of clicks and one save. Nothing is written until you save, which is
 * also what makes "select all" and a search worth having.
 */
export function ParticipantsManager({
  competitionId,
  slug,
  participants,
  candidates,
  hiddenCount,
}: {
  competitionId: string;
  slug: string;
  participants: Participant[];
  /** Active clubs, plus any inactive one already enrolled. Filtered server-side. */
  candidates: Team[];
  /** Inactive clubs left out, so the page can say how many. */
  hiddenCount: number;
}) {
  const enrolled = useMemo(
    () => new Set(participants.map((participant) => participant.team_id)),
    [participants],
  );

  const [selected, setSelected] = useState<Set<string>>(() => new Set(enrolled));
  const [query, setQuery] = useState("");
  const searchRef = useRef<HTMLInputElement>(null);
  const [pending, startTransition] = useTransition();

  const visible = candidates.filter((team) => matchesText([team.name], query));

  // What the save would actually do, so the button can say it.
  const added = [...selected].filter((id) => !enrolled.has(id)).length;
  const removed = [...enrolled].filter((id) => !selected.has(id)).length;
  const dirty = added > 0 || removed > 0;

  function toggle(id: string) {
    setSelected((was) => {
      const next = new Set(was);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  function action(formData: FormData) {
    startTransition(async () => {
      const result = await setParticipants(initial, formData);
      // A refusal here is partial: the clubs that could be saved were saved,
      // so the message names the ones that could not rather than implying
      // nothing happened.
      if (result.error) toast.error(result.error, { duration: 10000 });
      else toast.success("Participants saved.");
    });
  }

  return (
    <form action={action} className="flex flex-col gap-4">
      <input type="hidden" name="competition_id" value={competitionId} />
      <input type="hidden" name="slug" value={slug} />
      {[...selected].map((id) => (
        <input key={id} type="hidden" name="team_id" value={id} />
      ))}

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="relative w-full sm:w-72">
          <Search
            className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-fg-subtle"
            aria-hidden="true"
          />
          <Input
            ref={searchRef}
            type="search"
            aria-label="Search clubs"
            placeholder="Search clubs"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            className="pl-9"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <span className="text-small text-fg-subtle">
            {selected.size} of {candidates.length} selected
          </span>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            // Select-all applies to what is on screen, so it composes with the
            // search: filter to "United", tick all of them, clear the search.
            onClick={() =>
              setSelected((was) => new Set([...was, ...visible.map((team) => team.id)]))
            }
            disabled={visible.every((team) => selected.has(team.id))}
          >
            Select {query ? "these" : "all"}
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() =>
              setSelected((was) => {
                const next = new Set(was);
                for (const team of visible) next.delete(team.id);
                return next;
              })
            }
            disabled={!visible.some((team) => selected.has(team.id))}
          >
            Clear {query ? "these" : "all"}
          </Button>
        </div>
      </div>

      {hiddenCount > 0 ? (
        <p className="text-small text-fg-subtle">
          {hiddenCount} inactive {hiddenCount === 1 ? "club is" : "clubs are"} not listed.
          Make one active under Clubs to enter it.
        </p>
      ) : null}

      {visible.length === 0 && candidates.length > 0 ? (
        <NoMatches
          query={query}
          noun="clubs"
          compact
          onClear={() => {
            setQuery("");
            searchRef.current?.focus();
          }}
        />
      ) : visible.length === 0 ? (
        <p className="rounded-md bg-bg-raised p-4 text-body text-fg-muted">
          {hiddenCount === 0
            ? "No clubs exist yet. Create one under Teams first."
            : "Every club is inactive. Make one active under Clubs to enter it."}
        </p>
      ) : (
        <ul className="grid grid-cols-1 gap-1 sm:grid-cols-2 lg:grid-cols-3">
          {visible.map((team) => {
            const on = selected.has(team.id);
            const wasEnrolled = enrolled.has(team.id);
            return (
              <li key={team.id}>
                <label
                  className={cn(
                    "flex cursor-pointer items-center gap-2 rounded-md px-3 py-2 text-body transition-colors",
                    on ? "bg-bg-raised text-fg" : "text-fg-body hover:bg-bg-hover",
                  )}
                >
                  <input
                    type="checkbox"
                    checked={on}
                    onChange={() => toggle(team.id)}
                    className="size-4 shrink-0 accent-[var(--brand-accent-blue)]"
                  />
                  <span className="min-w-0 flex-1 truncate">{team.name}</span>
                  {/* Only ever shown on a club already in the competition. */}
                  {team.status === "retired" ? (
                    <Badge variant="outline" className="shrink-0">
                      inactive
                    </Badge>
                  ) : null}
                  {/* Which way this one is about to move, before you save. */}
                  {on && !wasEnrolled ? (
                    <Badge variant="secondary" className="shrink-0">
                      adding
                    </Badge>
                  ) : null}
                  {!on && wasEnrolled ? (
                    <Badge variant="outline" className="shrink-0">
                      removing
                    </Badge>
                  ) : null}
                </label>
              </li>
            );
          })}
        </ul>
      )}

      <div className="flex flex-wrap items-center gap-3">
        <Button type="submit" disabled={pending || !dirty}>
          {pending ? "Saving…" : "Save participants"}
        </Button>
        {dirty ? (
          <span className="flex items-center gap-3 text-small text-fg-muted">
            {added > 0 ? <span>{added} to add</span> : null}
            {removed > 0 ? <span>{removed} to remove</span> : null}
            <button
              type="button"
              onClick={() => setSelected(new Set(enrolled))}
              className="flex items-center gap-1 text-fg-subtle hover:text-fg"
            >
              <X className="size-3.5" aria-hidden="true" />
              Undo
            </button>
          </span>
        ) : (
          <span className="flex items-center gap-1 text-small text-fg-subtle">
            <Check className="size-4 text-success" aria-hidden="true" />
            Saved
          </span>
        )}
      </div>

      <p className="text-small text-fg-subtle">
        A club that already has fixtures here cannot be removed — its results and table
        row would be left behind. Delete those matches first.
      </p>
    </form>
  );
}

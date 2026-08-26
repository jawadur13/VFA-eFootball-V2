"use client";

import { useState, useTransition } from "react";
import { toast } from "sonner";
import { ClipboardPaste, TriangleAlert } from "lucide-react";
import {
  previewSquadList,
  applySquadList,
  type ImportRow,
  type ImportDecision,
} from "./import-actions";
import type { ActionResult } from "@/server/admin/shared";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

const initial: ActionResult = { error: null };

/** What the admin has decided about each line, keyed by its index. */
type Choice =
  { action: "assign"; playerId: string } | { action: "create" } | { action: "skip" };

/**
 * Paste the auction sheet.
 *
 * Nothing is written until the preview has been read: the screen says what it
 * intends to do with every line, and an import that guesses wrong silently
 * would be worse than typing the squad out by hand.
 */
export function SquadImport({ teamId, teamName }: { teamId: string; teamName: string }) {
  const [open, setOpen] = useState(false);
  const [text, setText] = useState("");
  const [rows, setRows] = useState<ImportRow[] | null>(null);
  const [choices, setChoices] = useState<Record<number, Choice>>({});
  const [pending, startTransition] = useTransition();

  function preview() {
    if (!text.trim()) return;
    startTransition(async () => {
      const found = await previewSquadList(text);
      setRows(found);
      // The obvious answer is pre-selected; the point of the screen is that
      // you can see it and change it, not that you have to make it.
      setChoices(
        Object.fromEntries(
          found.map((row, index) => [
            index,
            row.verdict === "matched" && row.candidates[0]
              ? ({ action: "assign", playerId: row.candidates[0].id } as Choice)
              : row.verdict === "new"
                ? ({ action: "create" } as Choice)
                : ({ action: "skip" } as Choice),
          ]),
        ),
      );
    });
  }

  function apply() {
    if (!rows) return;

    const decisions: ImportDecision[] = rows.map((row, index) => {
      const choice = choices[index] ?? { action: "skip" };
      if (choice.action === "assign") {
        return {
          action: "assign",
          playerId: choice.playerId,
          position: row.position,
          jersey: row.jersey,
        };
      }
      if (choice.action === "create") {
        return {
          action: "create",
          name: row.name,
          position: row.position ?? "MF",
          jersey: row.jersey,
        };
      }
      return { action: "skip" };
    });

    startTransition(async () => {
      const form = new FormData();
      form.set("team_id", teamId);
      form.set("decisions", JSON.stringify(decisions));
      const result = await applySquadList(initial, form);
      if (result.error) toast.error(result.error);
      else {
        toast.success("Squad imported.");
        setRows(null);
        setText("");
        setOpen(false);
      }
    });
  }

  const counts = rows
    ? {
        matched: rows.filter((row) => row.verdict === "matched").length,
        ambiguous: rows.filter((row) => row.verdict === "ambiguous").length,
        fresh: rows.filter((row) => row.verdict === "new").length,
      }
    : null;

  if (!open) {
    return (
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-bg-elev p-4 shadow-e1">
        <span className="text-body text-fg-muted">
          Have the auction list for {teamName}? Paste the whole thing at once.
        </span>
        <Button type="button" variant="outline" onClick={() => setOpen(true)}>
          <ClipboardPaste className="size-4" aria-hidden />
          Paste a squad
        </Button>
      </div>
    );
  }

  return (
    <section className="flex flex-col gap-4 rounded-xl bg-bg-elev p-4 shadow-e1">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="text-subtitle font-display text-fg">Paste a squad</h2>
        <Button type="button" variant="ghost" size="sm" onClick={() => setOpen(false)}>
          Close
        </Button>
      </div>

      {!rows ? (
        <>
          <div className="flex flex-col gap-2 rounded-lg bg-bg-raised p-3 text-small text-fg-muted">
            <span className="text-fg">One player per line. That is the only rule.</span>
            <span>
              Position and shirt number are optional and can be in any order, separated by
              a comma, a tab or a <code>|</code>. Numbered lists, quotes, blank lines and
              a spreadsheet header row are all ignored.
            </span>
            <code className="whitespace-pre-wrap text-fg-subtle">
              {`Erling Haaland
Rodri, MF, 16
9, Bernardo Silva, FW
1. Alisson | GK`}
            </code>
          </div>

          <textarea
            value={text}
            onChange={(event) => setText(event.target.value)}
            rows={10}
            placeholder="Paste here…"
            aria-label="The squad list"
            className="w-full rounded-lg border border-input bg-transparent p-3 font-mono text-small text-fg placeholder:text-fg-subtle focus-visible:border-ring focus-visible:outline-none"
          />

          <div className="flex items-center gap-3">
            <Button type="button" onClick={preview} disabled={pending || !text.trim()}>
              Read the list
            </Button>
            <span className="text-small text-fg-subtle">
              Nothing is saved until you have seen what it found.
            </span>
          </div>
        </>
      ) : (
        <>
          <div className="flex flex-wrap gap-2">
            <Badge>{counts?.matched} matched</Badge>
            {counts?.ambiguous ? (
              <Badge variant="secondary">{counts.ambiguous} to check</Badge>
            ) : null}
            {counts?.fresh ? <Badge variant="outline">{counts.fresh} new</Badge> : null}
          </div>

          <ul className="flex flex-col gap-1">
            {rows.map((row, index) => {
              const choice = choices[index] ?? { action: "skip" };
              return (
                <li
                  key={`${row.source}-${index}`}
                  className="flex flex-wrap items-center gap-3 rounded-lg bg-bg-raised px-3 py-2"
                >
                  <span className="min-w-0 flex-1">
                    <span className="text-body text-fg">{row.name}</span>
                    {row.position || row.jersey ? (
                      <span className="ml-2 text-small text-fg-subtle">
                        {[row.position, row.jersey].filter(Boolean).join(" · ")}
                      </span>
                    ) : null}
                    {row.warning ? (
                      <span className="mt-0.5 flex items-center gap-1 text-small text-warning">
                        <TriangleAlert className="size-3.5 shrink-0" aria-hidden />
                        {row.warning}
                      </span>
                    ) : null}
                  </span>

                  <Select
                    value={
                      choice.action === "assign"
                        ? choice.playerId
                        : choice.action === "create"
                          ? "__create__"
                          : "__skip__"
                    }
                    onValueChange={(value) =>
                      setChoices((current) => ({
                        ...current,
                        [index]:
                          value === "__create__"
                            ? { action: "create" }
                            : value === "__skip__"
                              ? { action: "skip" }
                              : { action: "assign", playerId: value },
                      }))
                    }
                  >
                    <SelectTrigger
                      className="w-full sm:w-80"
                      aria-label={`What to do with ${row.name}`}
                    >
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {row.candidates.map((candidate) => (
                        <SelectItem key={candidate.id} value={candidate.id}>
                          {candidate.name} — {candidate.description}
                        </SelectItem>
                      ))}
                      <SelectItem value="__create__">
                        Create a new player: {row.name}
                      </SelectItem>
                      <SelectItem value="__skip__">Skip this line</SelectItem>
                    </SelectContent>
                  </Select>
                </li>
              );
            })}
          </ul>

          <div className="flex flex-wrap items-center gap-3">
            <Button type="button" onClick={apply} disabled={pending}>
              Import{" "}
              {rows.filter((_, i) => (choices[i]?.action ?? "skip") !== "skip").length}{" "}
              players
            </Button>
            <Button type="button" variant="ghost" onClick={() => setRows(null)}>
              Back to the list
            </Button>
          </div>
        </>
      )}
    </section>
  );
}

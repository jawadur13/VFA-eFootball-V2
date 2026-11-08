"use client";

import { useState, useTransition } from "react";
import { toast } from "sonner";
import { useChangedRows } from "./use-changed-rows";
import {
  fixBeforeSavingMessage,
  handOverArmband,
  invalidRows,
  orderSaves,
  sameRow,
  saveInSequence,
  saveSummary,
  type SquadRowValue,
} from "./squad-batch";

type Result = { error: string | null };

/**
 * The shared state behind both squad editors: one row of values per player,
 * which rows differ from what is saved, and one Save for all of them.
 *
 * Saving calls `save` once per changed row, one after another, then shows a
 * single toast. A row that fails keeps its edit, stays marked, and shows its
 * own error; the rest are accepted as saved.
 *
 * `rows` is the server's current view. A player who arrives after mount (the
 * admin signed somebody) simply shows the server value until edited.
 */
export function useSquadBatch({
  rows,
  save,
}: {
  rows: { id: string; value: SquadRowValue }[];
  save: (id: string, value: SquadRowValue) => Promise<Result>;
}) {
  const server: Record<string, SquadRowValue> = {};
  for (const row of rows) server[row.id] = row.value;

  const { values, set, changedIds, reset, commit } = useChangedRows(server, sameRow);
  // Ids known at mount; a later arrival has no baseline in the hook yet.
  const [mountIds] = useState(() => new Set(Object.keys(server)));
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [pending, startTransition] = useTransition();

  const valueOf = (id: string): SquadRowValue => values[id] ?? server[id];

  const changed = changedIds.filter(
    (id) =>
      id in server &&
      (mountIds.has(id) || !sameRow(values[id], server[id])),
  );
  const changedSet = new Set(changed);

  function clearError(id: string) {
    setErrors((cur) => {
      if (!(id in cur)) return cur;
      const next = { ...cur };
      delete next[id];
      return next;
    });
  }

  function edit(id: string, patch: Partial<SquadRowValue>) {
    clearError(id);
    if (patch.captain !== undefined) {
      // Mirror the server's hand-over so the previous wearer is a change too.
      const current: Record<string, SquadRowValue> = {};
      for (const key of Object.keys(server)) current[key] = valueOf(key);
      const next = handOverArmband(current, id, patch.captain);
      for (const key of Object.keys(next)) {
        const row = key === id ? { ...next[key], ...patch } : next[key];
        if (row !== current[key]) set(key, row);
      }
      return;
    }
    set(id, { ...valueOf(id), ...patch });
  }

  function discard() {
    reset();
    setErrors({});
  }

  function saveAll() {
    if (pending || changed.length === 0) return;
    const snapshot: Record<string, SquadRowValue> = {};
    for (const id of changed) snapshot[id] = valueOf(id);
    const ordered = orderSaves(changed, snapshot);

    /*
      All or nothing: a bad number anywhere holds the whole batch back, so an
      armband hand-over can never be sent half-done. Caught here, so it costs
      no round trip either.
    */
    const invalid = invalidRows(ordered, snapshot);
    if (invalid.length > 0) {
      const nextErrors: Record<string, string> = {};
      for (const result of invalid) nextErrors[result.id] = result.error ?? "";
      setErrors(nextErrors);
      toast.error(fixBeforeSavingMessage(invalid.length));
      return;
    }

    startTransition(async () => {
      const results = await saveInSequence(ordered, (id) => save(id, snapshot[id]));

      const nextErrors: Record<string, string> = {};
      for (const result of results) {
        if (result.error) nextErrors[result.id] = result.error;
        else commit(result.id);
      }
      setErrors(nextErrors);

      const summary = saveSummary(results);
      if (summary.kind === "success") toast.success(summary.message);
      else toast.error(summary.message);
    });
  }

  return {
    valueOf,
    edit,
    changed,
    isChanged: (id: string) => changedSet.has(id),
    errorOf: (id: string): string | undefined => errors[id],
    pending,
    saveAll,
    discard,
  };
}

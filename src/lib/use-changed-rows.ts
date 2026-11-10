"use client";

import { useCallback, useMemo, useState } from "react";
import { changedIds as diff, commitRow, defaultEqual, setRow, type Equal } from "./changed-rows";

/**
 * Tracks edits to a set of rows keyed by id against the values last saved, for
 * pages that save many rows at once behind a SaveBar (spec X5).
 *
 * - `set(id, v)` edits one row; editing it back to the saved value un-changes it.
 * - `reset()` discards every edit.
 * - `commit(id)` accepts one row's current value as saved (after a save succeeds).
 *
 * `initial` is read once, on mount; remount (e.g. with a `key`) to start over
 * from new server data.
 */
export function useChangedRows<T>(
  initial: Record<string, T>,
  equal: Equal<T> = defaultEqual,
) {
  const [baseline, setBaseline] = useState(initial);
  const [values, setValues] = useState(initial);

  const set = useCallback((id: string, v: T) => setValues((cur) => setRow(cur, id, v)), []);
  const reset = useCallback(() => setValues(baseline), [baseline]);
  const commit = useCallback(
    (id: string) => setBaseline((base) => commitRow(base, values, id)),
    [values],
  );
  const changedIds = useMemo(() => diff(baseline, values, equal), [baseline, values, equal]);

  return { values, set, changedIds, reset, commit };
}

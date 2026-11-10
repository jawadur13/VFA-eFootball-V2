/**
 * Saving a squad screen's edits in one go (spec M9, A12).
 *
 * Both squad editors — a manager's own and the admin builder — keep one row of
 * form values per player, and save every changed row with the existing
 * per-row action, one call after another. Everything here is pure so the
 * rules can be tested without a browser or a database.
 */
import { parseJersey } from "./squad-warnings";

/** The Select sentinel for "no armband" — an empty string is not a valid value. */
export const NO_ARMBAND = "none";

/**
 * One row as the form holds it: strings, exactly what the inputs show.
 * `position` is only edited on the admin builder.
 */
export type SquadRowValue = {
  jersey: string;
  captain: string;
  position?: string;
};

export function rowFrom(
  jerseyNo: number | null,
  captainRank: number | null,
  position?: string,
): SquadRowValue {
  const row: SquadRowValue = {
    jersey: jerseyNo === null ? "" : String(jerseyNo),
    captain: captainRank ? String(captainRank) : NO_ARMBAND,
  };
  if (position !== undefined) row.position = position;
  return row;
}

/** Same values, ignoring whitespace around the shirt number. */
export function sameRow(a: SquadRowValue, b: SquadRowValue): boolean {
  return (
    a.jersey.trim() === b.jersey.trim() &&
    a.captain === b.captain &&
    (a.position ?? "") === (b.position ?? "")
  );
}

/** Only digits, so a phone keyboard can never type anything else into the box. */
export function cleanJersey(raw: string): string {
  return raw.replace(/\D+/g, "");
}

/**
 * Give one row an armband, taking it off whoever else wore it.
 *
 * The server does the same hand-over on save (`applySquadEdit`); doing it here
 * too means the screen shows what will be saved, and the previous wearer
 * becomes a changed row in its own right rather than silently losing it.
 */
export function handOverArmband(
  values: Record<string, SquadRowValue>,
  id: string,
  captain: string,
): Record<string, SquadRowValue> {
  const next: Record<string, SquadRowValue> = {};
  for (const [key, row] of Object.entries(values)) {
    if (key === id) next[key] = { ...row, captain };
    else if (captain !== NO_ARMBAND && row.captain === captain) {
      next[key] = { ...row, captain: NO_ARMBAND };
    } else next[key] = row;
  }
  return next;
}

/** What is wrong with a row before it is sent, or null. Mirrors the server's check. */
export function rowProblem(row: SquadRowValue): string | null {
  const jersey = parseJersey(row.jersey);
  return "error" in jersey ? jersey.error : null;
}

/**
 * Every row that would be refused, checked before anything is sent.
 *
 * All or nothing on purpose: an armband hand-over spans two rows, and sending
 * the half that passes would leave the club with a captain taken away and
 * never given to anybody.
 */
export function invalidRows(ids: string[], values: Record<string, SquadRowValue>): RowResult[] {
  const invalid: RowResult[] = [];
  for (const id of ids) {
    const row = values[id];
    const problem = row ? rowProblem(row) : null;
    if (problem) invalid.push({ id, error: problem });
  }
  return invalid;
}

/** The toast when the batch was held back for bad rows. */
export function fixBeforeSavingMessage(count: number): string {
  return `Fix ${count} ${count === 1 ? "row" : "rows"} before saving — nothing was saved.`;
}

/**
 * The note above a searched list when unsaved or failed rows are out of
 * sight, or null when nothing is hidden.
 */
export function hiddenRowsMessage(hidden: number, failed: number): string | null {
  if (hidden <= 0) return null;
  const rows = `${hidden} unsaved ${hidden === 1 ? "row is" : "rows are"} hidden by the search`;
  if (failed <= 0) return `${rows}.`;
  return `${rows}, ${failed === hidden ? (hidden === 1 ? "and it" : "and they") : `${failed} of them`} failed to save.`;
}

/**
 * The order to save changed rows in: rows giving an armband up (or never
 * wearing one) first, then armbands in rank order, captain first.
 *
 * Each save of an armband takes it off anybody else, so any order ends in the
 * same place; this one just never has two players wearing the same armband
 * in between, and it is stable so the toast reads in screen order.
 */
export function orderSaves(ids: string[], values: Record<string, SquadRowValue>): string[] {
  const rank = (id: string) => {
    const captain = values[id]?.captain ?? NO_ARMBAND;
    return captain === NO_ARMBAND ? 0 : Number(captain) || 0;
  };
  return ids
    .map((id, index) => ({ id, index }))
    .sort((a, b) => rank(a.id) - rank(b.id) || a.index - b.index)
    .map(({ id }) => id);
}

export type RowResult = { id: string; error: string | null };

/**
 * Run `save` for each id, strictly one after another, and collect the
 * results. A row that throws counts as failed with a plain sentence; one
 * failure never stops the rest.
 */
export async function saveInSequence(
  ids: string[],
  save: (id: string) => Promise<{ error: string | null }>,
): Promise<RowResult[]> {
  const results: RowResult[] = [];
  for (const id of ids) {
    try {
      const { error } = await save(id);
      results.push({ id, error });
    } catch {
      results.push({ id, error: "Something went wrong. This row was not saved." });
    }
  }
  return results;
}

export type SaveSummary = { kind: "success" | "partial" | "error"; message: string };

/** The one toast after a batch save. */
export function saveSummary(results: RowResult[]): SaveSummary {
  const failed = results.filter((r) => r.error).length;
  const saved = results.length - failed;
  const players = (n: number) => `${n} player${n === 1 ? "" : "s"}`;

  if (failed === 0) return { kind: "success", message: `Saved ${players(saved)}.` };
  if (saved === 0) {
    return {
      kind: "error",
      message:
        failed === 1
          ? "Nothing was saved — the marked row shows why."
          : `Nothing was saved — the ${failed} marked rows show why.`,
    };
  }
  return {
    kind: "partial",
    message: `Saved ${players(saved)}. ${failed} didn't save — the marked ${failed === 1 ? "row shows" : "rows show"} why.`,
  };
}

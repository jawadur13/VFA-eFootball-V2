/**
 * Which match did this goal belong to?
 *
 * The source records a player's goals and assists per **match** but never says
 * which match — only the Gameweek. Where a club played once that week there is
 * nothing to decide. Where it played two, three or four times, the rows have to
 * be dealt out, and two facts do most of the dealing:
 *
 *   1 · **The scoreline.** The goals credited to a club's players in a match
 *       must add up to the goals the club scored in it.
 *
 *   2 · **One row per player per match.** `player_match_stats` is unique on
 *       `(match_id, player_id)`, so a player with two rows that Gameweek must
 *       have played in two different matches. This is the stronger of the two
 *       and it is easy to miss.
 *
 * Together they leave exactly one answer far more often than either alone.
 * Where they leave several, `assign` still has to choose — that is the part
 * Jawadur called a calculative guess — but it reports which rows were forced
 * and which were chosen, so the difference is never lost.
 *
 * Pure: no database, no files. The caller supplies the rows and the targets.
 *
 * Lives in src/lib so it is typechecked, linted and tested with the app;
 * `scripts/lib/goal-assign.mjs` re-exports it for the import scripts, so the
 * file must stay erasable TypeScript (no enums, no parameter properties) for
 * Node to run it directly.
 */

export type GoalRow = { player: string; goals: number };
export type Certainty = "only" | "chosen" | "none";
export type Placement = { places: number[]; certainty: Certainty[]; ok: boolean };

/**
 * Every legal way to deal `rows` into `targets`.
 *
 * A row is `{ player, goals }`; a target is the number of goals the club scored
 * in that match. Capped, because a group of assist-only rows with several
 * matches to choose from has a factorial number of arrangements and enumerating
 * them all would buy nothing.
 */
export function arrangements(
  rows: GoalRow[],
  targets: number[],
  cap = 20000,
): number[][] {
  const found: number[][] = [];
  const scored: number[] = new Array(targets.length).fill(0);
  const taken = targets.map(() => new Set<string>());
  const place: number[] = new Array(rows.length).fill(-1);

  const walk = (i: number): void => {
    if (found.length >= cap) return;
    if (i === rows.length) {
      if (scored.every((v, j) => v === targets[j])) found.push([...place]);
      return;
    }
    for (let j = 0; j < targets.length; j++) {
      if (scored[j] + rows[i].goals > targets[j]) continue;
      if (taken[j].has(rows[i].player)) continue;

      scored[j] += rows[i].goals;
      taken[j].add(rows[i].player);
      place[i] = j;
      walk(i + 1);
      scored[j] -= rows[i].goals;
      taken[j].delete(rows[i].player);
      place[i] = -1;
    }
  };

  walk(0);
  return found;
}

/**
 * One row per match, and how sure we are of each.
 *
 * Returns `{ places, certainty, ok }`:
 *   - `places[i]` — the index of the match row `i` goes to, or -1
 *   - `certainty[i]` — `"only"` when every legal arrangement agrees, `"chosen"`
 *     when they do not
 *   - `ok` — false when no arrangement fits at all, which means the source and
 *     the scoreline disagree and the caller must decide what to do
 *
 * When several arrangements fit, the first is taken. They are generated in the
 * order the matches were given, so passing a club's matches in Gameweek order
 * makes the choice stable rather than arbitrary — the same input always gives
 * the same answer, which matters for a re-run.
 */
export function assign(
  rows: GoalRow[],
  targets: number[],
  prefer?: (candidate: number[]) => number,
): Placement {
  if (targets.length === 0) {
    return {
      places: rows.map(() => -1),
      certainty: rows.map((): Certainty => "none"),
      ok: false,
    };
  }
  if (targets.length === 1) {
    return {
      places: rows.map(() => 0),
      certainty: rows.map((): Certainty => "only"),
      ok: rows.reduce((s, r) => s + r.goals, 0) === targets[0],
    };
  }

  const all = arrangements(rows, targets);
  if (all.length > 0) {
    /*
      Where several arrangements fit, `prefer` breaks the tie. It exists for one
      reason: the Golden Boot is kept per competition, and a club's Gameweek is
      often one league match and one cup match. Dealing a goal into the wrong
      one leaves the player's combined total right and their VPL/VCL split
      wrong — which the leaderboards would catch, correctly, as an error.

      Without it the first arrangement wins, which is stable but arbitrary.
    */
    let places = all[0];
    if (prefer && all.length > 1) {
      let best = -Infinity;
      for (const candidate of all) {
        const score = prefer(candidate);
        if (score > best) {
          best = score;
          places = candidate;
        }
      }
    }
    const certainty = places.map((_, i): Certainty =>
      all.every((a) => a[i] === places[i]) ? "only" : "chosen",
    );
    return { places, certainty, ok: true };
  }

  /*
    Nothing adds up exactly, which means the source names fewer scorers than the
    club scored — a goal nobody wrote down. The rows we have are still true, so
    they are placed under the weaker rule: **never more than the club scored in
    a match**, and still one row per player per match.

    Falling back rather than giving up matters. Without it a whole club-week
    lands on one match, and a player with two rows collides with themselves.
  */
  const loose = spread(rows, targets);
  return {
    places: loose,
    certainty: rows.map((): Certainty => "chosen"),
    ok: false,
  };
}

/**
 * Place every row without exceeding any match's goals.
 *
 * Depth-first with the same two rules minus the requirement to hit the targets
 * exactly. Returns the first complete placement; if even that is impossible —
 * which would mean the source credits a club with more goals than it scored,
 * and those are moved before this is called — the leftovers go on the match
 * with the most room.
 */
function spread(rows: GoalRow[], targets: number[]): number[] {
  const scored: number[] = new Array(targets.length).fill(0);
  const taken = targets.map(() => new Set<string>());
  const places: number[] = new Array(rows.length).fill(-1);

  const walk = (i: number): boolean => {
    if (i === rows.length) return true;
    for (let j = 0; j < targets.length; j++) {
      if (scored[j] + rows[i].goals > targets[j]) continue;
      if (taken[j].has(rows[i].player)) continue;
      scored[j] += rows[i].goals;
      taken[j].add(rows[i].player);
      places[i] = j;
      if (walk(i + 1)) return true;
      scored[j] -= rows[i].goals;
      taken[j].delete(rows[i].player);
      places[i] = -1;
    }
    return false;
  };

  if (walk(0)) return places;

  // Last resort: give each row the emptiest match it is not already in.
  return rows.map((r, i) => {
    let best = 0;
    for (let j = 1; j < targets.length; j++) {
      if (taken[j].has(r.player)) continue;
      if (targets[j] - scored[j] > targets[best] - scored[best]) best = j;
    }
    scored[best] += r.goals;
    taken[best].add(r.player);
    places[i] = best;
    return best;
  });
}

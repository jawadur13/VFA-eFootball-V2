/**
 * Reading `docs/goal csv/` — Season 8's goals, assists and awards.
 *
 * Six files exported from the league's own spreadsheet. They are UTF-8 and
 * comma-separated, but they are a spreadsheet rather than a table: blank spacer
 * rows, a second unrelated list living in columns 10 and 11, and headers with
 * trailing spaces (`"Competition "`). So the reader is deliberately forgiving
 * about shape and strict about nothing else.
 *
 * **The Gameweek correction.** The spreadsheet has no week 10 — it goes
 * 1–9, then 11–18. Jawadur's instruction: from 11 on, subtract one. So the
 * spreadsheet's 18 is the season's 17, and the season's real Gameweeks 18 and
 * 19 (Round 22, and the Final) are simply not in here, because they have not
 * been played.
 *
 * Every week that leaves this module is a **real** Gameweek. The spreadsheet's
 * own numbering is kept beside it as `csvWeek` so a disagreement can be traced
 * back to the row it came from.
 */
import { readFileSync } from "node:fs";

export const CSV_DIR = "docs/goal csv";

/**
 * A CSV parser that handles quoted fields.
 *
 * Small on purpose: these files are exported by a spreadsheet, so the only
 * complication is quotes around fields with commas in them, and doubled quotes
 * inside those.
 */
export function parseCsv(text) {
  const rows = [];
  let row = [];
  let field = "";
  let quoted = false;

  for (let i = 0; i < text.length; i++) {
    const c = text[i];

    if (quoted) {
      if (c === '"') {
        if (text[i + 1] === '"') {
          field += '"';
          i++;
        } else quoted = false;
      } else field += c;
      continue;
    }

    if (c === '"') quoted = true;
    else if (c === ",") {
      row.push(field);
      field = "";
    } else if (c === "\n") {
      row.push(field);
      rows.push(row);
      row = [];
      field = "";
    } else if (c !== "\r") field += c;
  }

  if (field !== "" || row.length > 0) {
    row.push(field);
    rows.push(row);
  }
  return rows;
}

/** One file, as `{ header, rows }` with every cell trimmed. */
export function read(name) {
  const text = readFileSync(`${CSV_DIR}/${name}`, "utf8");
  const all = parseCsv(text).map((r) => r.map((c) => c.trim()));
  return { header: all[0] ?? [], rows: all.slice(1) };
}

/**
 * The spreadsheet's week number, as a real Gameweek.
 *
 * Returns null for anything that is not a week, so a spacer row cannot become
 * Gameweek NaN and quietly join week 1.
 */
export function realWeek(csvWeek) {
  const n = Number(String(csvWeek ?? "").trim());
  if (!Number.isInteger(n) || n < 1) return null;
  if (n === 10) return null; // does not exist in the source
  return n >= 11 ? n - 1 : n;
}

/** A number, or null — an empty cell means "none", not zero, until it is summed. */
export function num(cell) {
  const t = String(cell ?? "").trim();
  if (!t) return null;
  const n = Number(t);
  return Number.isFinite(n) ? n : null;
}

/** `null` counted as 0, for totals. */
export const zero = (v) => v ?? 0;

// --- the six files ----------------------------------------------------------

/** `Match_Results` — one row per match, with its man of the match. */
export function readMatches() {
  const { rows } = read("VFA Season 8 Official Stats - Match_Results.csv");
  return rows
    .filter((r) => r[0] && r[3] && r[4])
    .map((r) => ({
      id: r[0],
      competition: r[1],
      csvWeek: Number(r[2]),
      week: realWeek(r[2]),
      home: r[3],
      away: r[4],
      homeGoals: num(r[5]),
      awayGoals: num(r[6]),
      motm: r[7] || null,
      stage: r[8] || null,
    }));
}

/** `Player_Stats` — goals and assists per **match**. Weeks 1–5 only. */
export function readMatchStats() {
  const { rows } = read("VFA Season 8 Official Stats - Player_Stats.csv");
  return rows
    .filter((r) => r[0] && r[2])
    .map((r) => ({
      matchId: r[0],
      competition: r[1],
      player: r[2],
      team: r[3],
      goals: num(r[4]),
      assists: num(r[5]),
      rating: num(r[6]),
      csvWeek: Number(r[7]),
      week: realWeek(r[7]),
    }));
}

/** `Player_of_Week` — goals and assists per **week**, for every week. */
export function readWeekStats() {
  const { rows } = read("VFA Season 8 Official Stats - Player_of_Week.csv");
  return rows
    .filter((r) => r[0] && r[5])
    .map((r) => ({
      player: r[0],
      team: r[1],
      goals: num(r[2]),
      assists: num(r[3]),
      rating: num(r[4]),
      csvWeek: Number(r[5]),
      week: realWeek(r[5]),
      score: num(r[6]),
    }));
}

/**
 * A leaderboard file — `Golden_Boot_VPL`, `Golden_Boot_VCL`, `Playmaker`.
 *
 * Two lists in one sheet: every player with a total in columns 0–2, and the
 * league's own ranked top scorers in columns 4–7. They should agree, and
 * checking that they do is free.
 */
export function readLeaderboard(name, valueLabel) {
  const { rows } = read(name);
  const totals = rows
    .filter((r) => r[0] && r[0] !== "Player")
    .map((r) => ({ player: r[0], team: r[1], value: zero(num(r[2])) }));

  const ranked = rows
    .filter((r) => r[4] && r[4] !== "Rank" && Number.isInteger(Number(r[4])))
    .map((r) => ({
      rank: Number(r[4]),
      player: r[5],
      team: r[6],
      value: zero(num(r[7])),
    }));

  return { label: valueLabel, totals, ranked };
}

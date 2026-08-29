/**
 * What is in `docs/goal csv/`, and whether it can be imported.
 *
 * **Reads only.** Nothing here writes to the database or to the site. It
 * answers the questions that have to be settled before an importer is written,
 * and prints the findings for `docs/goal-csv-report.md`.
 *
 * The hard part is not arithmetic. For most of the season the source gives a
 * player's goals without saying which match they were scored in, and
 * `player_match_stats` records them per match — so the rows have to be dealt
 * out. The scoreline is a real constraint on that, and most of this script is
 * measuring how far it goes.
 *
 *   node scripts/analyse-goal-csv.mjs
 */
import { createClient } from "@supabase/supabase-js";
import { loadEnv, requireEnv } from "./lib/env.mjs";
import {
  readMatches,
  readMatchStats,
  readWeekStats,
  readLeaderboard,
  zero,
} from "./lib/goal-csv.mjs";

loadEnv();
const { NEXT_PUBLIC_SUPABASE_URL, SUPABASE_SECRET_KEY } = requireEnv(
  "NEXT_PUBLIC_SUPABASE_URL",
  "SUPABASE_SECRET_KEY",
);
const db = createClient(NEXT_PUBLIC_SUPABASE_URL, SUPABASE_SECRET_KEY, {
  auth: { autoRefreshToken: false, persistSession: false },
});

/** The one club the spreadsheet writes two ways. */
const TEAM_ALIAS = new Map([
  ["destroyer fc", "The Destroyers FC"],
  ["destroyers fc", "The Destroyers FC"],
]);

const key = (s) =>
  String(s ?? "")
    .trim()
    .toLowerCase();
const teamName = (s) => TEAM_ALIAS.get(key(s)) ?? String(s ?? "").trim();
const say = (...parts) => console.log(parts.join(" "));
const head = (title) => {
  say("");
  say("## " + title);
  say("");
};

// --- the source -------------------------------------------------------------
const csvMatches = readMatches();
const matchStats = readMatchStats();
const weekStats = readWeekStats();
const goalsVPL = readLeaderboard(
  "VFA Season 8 Official Stats - Golden_Boot_VPL.csv",
  "goals",
);
const goalsVCL = readLeaderboard(
  "VFA Season 8 Official Stats - Golden_Boot_VCL.csv",
  "goals",
);
const playmaker = readLeaderboard(
  "VFA Season 8 Official Stats - Playmaker.csv",
  "assists",
);

// --- the database -----------------------------------------------------------
const { data: season } = await db
  .from("seasons")
  .select("id")
  .eq("number", 8)
  .maybeSingle();

const { data: comps } = await db
  .from("competitions")
  .select("id, code")
  .eq("season_id", season.id);
const compById = new Map((comps ?? []).map((c) => [c.id, c.code]));

const { data: dbMatches } = await db
  .from("matches")
  .select(
    "id, competition_id, status, home_score, away_score, motm_player_id, gameweeks(number), home:home_team_id(id, name), away:away_team_id(id, name)",
  )
  .eq("is_two_legged", false)
  .in(
    "competition_id",
    (comps ?? []).map((c) => c.id),
  );

const { data: dbPlayers } = await db
  .from("players")
  .select("id, name, teams(name)")
  .not("team_id", "is", null);

const { data: dbTeams } = await db
  .from("teams")
  .select("id, name")
  .eq("status", "active");
const dbTeamByName = new Map((dbTeams ?? []).map((t) => [key(t.name), t]));

const played = (dbMatches ?? []).filter((m) => m.status === "played");

say("# What the goal CSVs contain");
say("");
say("Read-only. Every figure comes from the six files plus the database.");

// ---------------------------------------------------------------------------
head("1 · Shape and coverage");

const weeks = [...new Set(csvMatches.map((m) => m.week))].sort((a, b) => a - b);
const msWeeks = [...new Set(matchStats.map((r) => r.week))].sort(
  (a, b) => a - b,
);
const wsWeeks = [...new Set(weekStats.map((r) => r.week))].sort(
  (a, b) => a - b,
);

say("- Matches in `Match_Results`: **" + csvMatches.length + "**");
say("- Real Gameweeks covered: **" + weeks[0] + "–" + weeks.at(-1) + "**");
say("- Per-match rows in `Player_Stats`: **" + matchStats.length + "**");
say("  — covering Gameweeks **" + msWeeks.join(", ") + "** and no others");
say("- Rows in `Player_of_Week`: **" + weekStats.length + "**");
say("  — covering Gameweeks **" + wsWeeks[0] + "–" + wsWeeks.at(-1) + "**");
say(
  "- Leaderboards: **" +
    goalsVPL.totals.length +
    " players** each, and each agrees with its own ranked list exactly.",
);
say(
  "- Season totals in the source: **" +
    goalsVPL.totals.reduce((s, t) => s + t.value, 0) +
    " VPL goals**, **" +
    goalsVCL.totals.reduce((s, t) => s + t.value, 0) +
    " VCL goals**, **" +
    playmaker.totals.reduce((s, t) => s + t.value, 0) +
    " assists** across both.",
);

// ---------------------------------------------------------------------------
head("2 · The Gameweek correction");

const csvWeeks = [...new Set(csvMatches.map((m) => m.csvWeek))].sort(
  (a, b) => a - b,
);
say(
  "Spreadsheet weeks: `" +
    csvWeeks.join(", ") +
    "` — **10 is absent**, as you said.",
);
say(
  "After subtracting one from 11 upward: `" +
    weeks.join(", ") +
    "`, with no gap.",
);
say("");
say(
  "Gameweeks 18 and 19 are not in the source, which is right — they are the seven " +
    "Round 22 matches and the Final, and they have not been played.",
);

// ---------------------------------------------------------------------------
head("3 · Do the CSV matches match ours?");

/*
  Gameweek plus the two clubs is nearly enough, and not quite: a club pair can
  meet twice in one Gameweek — a league fixture and a cup one — and the cup's
  two legs are both written in the spreadsheet's week 18 while ours are a week
  apart. So candidates are gathered by the pair of clubs and then scored: the
  same Gameweek is worth something, the same scoreline settles it. Each of our
  matches can be claimed once.
*/
const byPair = new Map();
for (const m of played) {
  const k = [key(m.home?.name), key(m.away?.name)].sort().join("|");
  const list = byPair.get(k) ?? [];
  list.push(m);
  byPair.set(k, list);
}

const pairKey = (c) =>
  [key(teamName(c.home)), key(teamName(c.away))].sort().join("|");

function fit(c, m) {
  const straight = key(m.home?.name) === key(teamName(c.home));
  const ourHome = straight ? c.homeGoals : c.awayGoals;
  const ourAway = straight ? c.awayGoals : c.homeGoals;
  const sameScore = m.home_score === ourHome && m.away_score === ourAway;
  const gap = Math.abs((m.gameweeks?.number ?? -99) - c.week);
  return (sameScore ? 100 : 0) + (gap === 0 ? 10 : gap === 1 ? 5 : 0);
}

// Rows whose club pair met only once go first, so an ambiguous row cannot
// claim the match a decisive one needed.
const ordered = [...csvMatches].sort(
  (a, b) =>
    (byPair.get(pairKey(a)) ?? []).length -
    (byPair.get(pairKey(b)) ?? []).length,
);

const claimed = new Set();
const pairOf = new Map();
const unpaired = [];

for (const c of ordered) {
  const candidates = (byPair.get(pairKey(c)) ?? []).filter(
    (m) => !claimed.has(m.id),
  );
  if (candidates.length === 0) {
    unpaired.push(c);
    continue;
  }
  let best = candidates[0];
  let bestFit = fit(c, best);
  for (const m of candidates.slice(1)) {
    const f = fit(c, m);
    if (f > bestFit) {
      best = m;
      bestFit = f;
    }
  }
  claimed.add(best.id);
  pairOf.set(c.id, {
    ours: best,
    reversed: key(best.home?.name) !== key(teamName(c.home)),
  });
}

const swapped = [...pairOf.values()].filter((p) => p.reversed).length;
const scoreDisagreements = [];
const weekDisagreements = [];
for (const [id, p] of pairOf) {
  const c = csvMatches.find((m) => m.id === id);
  const ourHome = p.reversed ? c.awayGoals : c.homeGoals;
  const ourAway = p.reversed ? c.homeGoals : c.awayGoals;
  if (p.ours.home_score !== ourHome || p.ours.away_score !== ourAway) {
    scoreDisagreements.push({ c, ours: p.ours, reversed: p.reversed });
  }
  if ((p.ours.gameweeks?.number ?? -1) !== c.week) {
    weekDisagreements.push({ c, ours: p.ours });
  }
}

say(
  "- **" +
    pairOf.size +
    " of " +
    csvMatches.length +
    "** CSV matches pair with one of ours.",
);
say(
  "- **" +
    swapped +
    "** are written with the clubs the other way round — the spreadsheet's home club is our " +
    "away club. Harmless once the score is read round with it.",
);
say("- **" + scoreDisagreements.length + "** disagree on the score.");
for (const { c, ours, reversed } of scoreDisagreements) {
  say(
    "  - GW" +
      c.week +
      " `" +
      c.id +
      "` — CSV **" +
      c.home +
      " " +
      c.homeGoals +
      "–" +
      c.awayGoals +
      " " +
      c.away +
      "**, ours **" +
      ours.home?.name +
      " " +
      ours.home_score +
      "–" +
      ours.away_score +
      " " +
      ours.away?.name +
      "**" +
      (reversed ? " _(sides swapped)_" : ""),
  );
}
say(
  "- **" +
    weekDisagreements.length +
    "** sit in a different Gameweek from ours.",
);
for (const { c, ours } of weekDisagreements) {
  say(
    "  - `" +
      c.id +
      "` " +
      (c.stage ?? "") +
      " — CSV says GW" +
      c.week +
      ", ours says GW" +
      ours.gameweeks?.number +
      " (" +
      ours.home?.name +
      " " +
      ours.home_score +
      "–" +
      ours.away_score +
      " " +
      ours.away?.name +
      ")",
  );
}
if (unpaired.length > 0) {
  say("- **" + unpaired.length + "** CSV rows find no partner:");
  for (const c of unpaired) {
    say("  - GW" + c.week + " `" + c.id + "` — " + c.home + " v " + c.away);
  }
}

const missingFromCsv = played.filter((m) => !claimed.has(m.id));
say(
  "- **" +
    missingFromCsv.length +
    "** played matches of ours are **not** in the CSV:",
);
for (const m of missingFromCsv) {
  say(
    "  - GW" +
      (m.gameweeks?.number ?? "–") +
      " " +
      compById.get(m.competition_id) +
      " — " +
      m.home?.name +
      " " +
      m.home_score +
      "–" +
      m.away_score +
      " " +
      m.away?.name,
  );
}

// ---------------------------------------------------------------------------
head("4 · Players and clubs");

const dbPlayerByName = new Map();
for (const p of dbPlayers ?? []) {
  const k = key(p.name);
  const list = dbPlayerByName.get(k) ?? [];
  list.push(p);
  dbPlayerByName.set(k, list);
}

const csvPlayers = new Map();
for (const t of [...goalsVPL.totals, ...goalsVCL.totals, ...playmaker.totals]) {
  csvPlayers.set(key(t.player), { player: t.player, team: teamName(t.team) });
}

const unknownPlayers = [];
const wrongClub = [];
for (const [k, info] of csvPlayers) {
  const found = dbPlayerByName.get(k);
  if (!found) {
    unknownPlayers.push(info);
    continue;
  }
  if (!found.some((p) => key(p.teams?.name) === key(info.team))) {
    wrongClub.push({
      ...info,
      ours: found.map((p) => p.teams?.name).join(", "),
    });
  }
}

say("- Distinct players named in the CSVs: **" + csvPlayers.size + "**");
say("- Players in our Season 8 squads: **" + (dbPlayers ?? []).length + "**");
say(
  "- Named in the CSV but **not in our database**: **" +
    unknownPlayers.length +
    "**",
);
for (const p of unknownPlayers) say("  - " + p.player + " (" + p.team + ")");
say(
  "- In our database but at a **different club**: **" + wrongClub.length + "**",
);
for (const p of wrongClub)
  say("  - " + p.player + " — CSV " + p.team + ", ours " + p.ours);

const csvTeamNames = [
  ...new Set(
    [
      ...csvMatches.flatMap((m) => [m.home, m.away]),
      ...weekStats.map((w) => w.team),
    ].map(teamName),
  ),
];
const unknownTeams = csvTeamNames.filter((n) => !dbTeamByName.has(key(n)));
say("- Club names the database does not know: **" + unknownTeams.length + "**");
for (const n of unknownTeams) say("  - " + n);

// ---------------------------------------------------------------------------
head("5 · Do the files agree with each other?");

const weeklyGoals = new Map();
const weeklyAssists = new Map();
for (const r of weekStats) {
  const k = key(r.player);
  weeklyGoals.set(k, (weeklyGoals.get(k) ?? 0) + zero(r.goals));
  weeklyAssists.set(k, (weeklyAssists.get(k) ?? 0) + zero(r.assists));
}

const seasonGoals = new Map();
for (const t of [...goalsVPL.totals, ...goalsVCL.totals]) {
  seasonGoals.set(
    key(t.player),
    (seasonGoals.get(key(t.player)) ?? 0) + t.value,
  );
}

const goalGaps = [];
for (const [k, total] of seasonGoals) {
  const w = weeklyGoals.get(k) ?? 0;
  if (w !== total) {
    goalGaps.push({ player: csvPlayers.get(k)?.player ?? k, weekly: w, total });
  }
}
const assistGaps = [];
for (const t of playmaker.totals) {
  const w = weeklyAssists.get(key(t.player)) ?? 0;
  if (w !== t.value)
    assistGaps.push({ player: t.player, weekly: w, total: t.value });
}

say("`Player_of_Week` summed per player, against the season leaderboards:");
say("");
say(
  "- **Goals: " +
    (seasonGoals.size - goalGaps.length) +
    " of " +
    seasonGoals.size +
    " players agree** with VPL + VCL combined.",
);
for (const g of goalGaps) {
  say(
    "  - " +
      g.player +
      " — the weeks add to **" +
      g.weekly +
      "**, the leaderboards say **" +
      g.total +
      "**",
  );
}
say(
  "- **Assists: " +
    (playmaker.totals.length - assistGaps.length) +
    " of " +
    playmaker.totals.length +
    " agree** with Playmaker.",
);
for (const g of assistGaps) {
  say(
    "  - " +
      g.player +
      " — the weeks add to **" +
      g.weekly +
      "**, Playmaker says **" +
      g.total +
      "**",
  );
}

/*
  And the finding that changes the whole job. Gameweeks 1–5 are in both files:
  `Player_Stats` per match, `Player_of_Week` supposedly per week. Summing the
  weekly rows per player and comparing says which it really is.
*/
const early = new Map();
for (const r of matchStats) {
  const k = key(r.player) + "|" + r.week;
  const cur = early.get(k) ?? { goals: 0, assists: 0, rows: 0 };
  cur.goals += zero(r.goals);
  cur.assists += zero(r.assists);
  cur.rows += 1;
  early.set(k, cur);
}
const weekly = new Map();
for (const r of weekStats.filter((r) => r.week <= 5)) {
  const k = key(r.player) + "|" + r.week;
  const cur = weekly.get(k) ?? { goals: 0, assists: 0, rows: 0 };
  cur.goals += zero(r.goals);
  cur.assists += zero(r.assists);
  cur.rows += 1;
  weekly.set(k, cur);
}
let bothSame = 0;
let rowsSame = 0;
for (const [k, m] of early) {
  const w = weekly.get(k) ?? { goals: 0, assists: 0, rows: 0 };
  if (w.goals === m.goals && w.assists === m.assists) bothSame += 1;
  if (w.rows === m.rows) rowsSame += 1;
}
say("");
say(
  "- Gameweeks 1–5 are in **both** files. Summed per player per Gameweek: **" +
    bothSame +
    " of " +
    early.size +
    " agree exactly**, and the **number of rows** agrees for **" +
    rowsSame +
    " of " +
    early.size +
    "**.",
);

const perPlayerWeek = new Map();
for (const r of weekStats) {
  const k = key(r.player) + "|" + r.week;
  perPlayerWeek.set(k, (perPlayerWeek.get(k) ?? 0) + 1);
}
const rowSpread = {};
for (const n of perPlayerWeek.values()) rowSpread[n] = (rowSpread[n] ?? 0) + 1;
say("");
say(
  "**So `Player_of_Week` is not a weekly lump — it is one row per player per match**, with only " +
    "the match id left off. Rows per player per Gameweek, across the file: " +
    Object.entries(rowSpread)
      .map(([n, c]) => c + " with " + n)
      .join(", ") +
    ".",
);

// ---------------------------------------------------------------------------
head("6 · Can the scoreline say which match a row belongs to?");

const playedByTeamWeek = new Map();
for (const m of played) {
  for (const side of [m.home, m.away]) {
    if (!side) continue;
    const k = key(side.name) + "|" + m.gameweeks?.number;
    const list = playedByTeamWeek.get(k) ?? [];
    list.push(m);
    playedByTeamWeek.set(k, list);
  }
}
const goalsScoredBy = (m, name) =>
  key(m.home?.name) === name ? (m.home_score ?? 0) : (m.away_score ?? 0);

/** Every way of dealing the goal rows into the matches so each total is met. */
function solutions(rows, targets, cap = 4000) {
  const found = [];
  const acc = new Array(targets.length).fill(0);
  const place = new Array(rows.length).fill(-1);

  const walk = (i) => {
    if (found.length >= cap) return;
    if (i === rows.length) {
      if (acc.every((v, j) => v === targets[j])) found.push([...place]);
      return;
    }
    for (let j = 0; j < targets.length; j++) {
      if (acc[j] + rows[i] > targets[j]) continue;
      acc[j] += rows[i];
      place[i] = j;
      walk(i + 1);
      acc[j] -= rows[i];
      place[i] = -1;
    }
  };
  walk(0);
  return found;
}

const groups = new Map();
for (const r of weekStats) {
  const k = key(teamName(r.team)) + "|" + r.week;
  const list = groups.get(k) ?? [];
  list.push(r);
  groups.set(k, list);
}

let groupsOne = 0;
let groupsSolved = 0;
let groupsMany = 0;
let pinnedGoalRows = 0;
let looseGoalRows = 0;
let assistOnlyRows = 0;
const impossible = [];

for (const [k, rows] of groups) {
  const [name, week] = k.split("|");
  const matches = playedByTeamWeek.get(k) ?? [];
  const goalRows = rows.filter((r) => zero(r.goals) > 0);
  assistOnlyRows += rows.length - goalRows.length;

  if (matches.length <= 1) {
    groupsOne += 1;
    pinnedGoalRows += goalRows.length;
    continue;
  }

  const targets = matches.map((m) => goalsScoredBy(m, name));
  const sols = solutions(
    goalRows.map((r) => zero(r.goals)),
    targets,
  );

  if (sols.length === 0) {
    looseGoalRows += goalRows.length;
    impossible.push({ name, week: Number(week), rows: goalRows, targets });
    continue;
  }
  if (sols.length === 1) {
    groupsSolved += 1;
    pinnedGoalRows += goalRows.length;
    continue;
  }
  groupsMany += 1;
  for (let i = 0; i < goalRows.length; i++) {
    const first = sols[0][i];
    if (sols.every((s) => s[i] === first)) pinnedGoalRows += 1;
    else looseGoalRows += 1;
  }
}

const totalGroups = groupsOne + groupsSolved + groupsMany + impossible.length;
say(
  "Every row has to land on a match. Where a club played once that Gameweek there is nothing to " +
    "decide. Where it played twice or more, the **scoreline is a constraint**: the goals credited " +
    "to a club's players in a match must add up to what the club scored in it.",
);
say("");
say("Across all **" + totalGroups + "** club-and-Gameweek groups:");
say("");
say("- **" + groupsOne + "** — the club played once. Nothing to decide.");
say(
  "- **" +
    groupsSolved +
    "** — played more than once, and the scoreline leaves **exactly one** way to deal the goals.",
);
say("- **" + groupsMany + "** — more than one way fits.");
say(
  "- **" +
    impossible.length +
    "** — **no** way fits: the credited goals cannot make the scoreline.",
);
say("");
say("Row by row, of the rows carrying goals:");
say("");
say("- **" + pinnedGoalRows + " pinned** to a single match.");
say("- **" + looseGoalRows + " loose** — the score cannot say which.");
say(
  "- **" +
    assistOnlyRows +
    " assist-only rows**, which no scoreline can pin: an assist leaves no mark on the score " +
    "that the goal has not already left.",
);

if (impossible.length > 0) {
  say("");
  say(
    "The **" +
      impossible.length +
      "** groups where nothing fits — these need your eye:",
  );
  for (const g of impossible.sort((a, b) => a.week - b.week)) {
    const club = dbTeamByName.get(g.name)?.name ?? g.name;
    say(
      "  - **GW" +
        g.week +
        " " +
        club +
        "** — credited " +
        g.rows.map((r) => zero(r.goals)).join(" + ") +
        " = " +
        g.rows.reduce((s, r) => s + zero(r.goals), 0) +
        ", but the club scored " +
        g.targets.join(" and ") +
        " = " +
        g.targets.reduce((a, b) => a + b, 0),
    );
  }
}

// ---------------------------------------------------------------------------
head("7 · Man of the match");

const withMotm = csvMatches.filter((m) => m.motm);
const motmNames = new Set(withMotm.map((m) => key(m.motm)));
const motmUnknown = [...motmNames].filter((n) => !dbPlayerByName.has(n));

say(
  "- Matches with one named: **" +
    withMotm.length +
    "** of " +
    csvMatches.length,
);
say("- Distinct players named: **" + motmNames.size + "**");
say("- Named but not in our database: **" + motmUnknown.length + "**");
for (const n of motmUnknown) say("  - " + n);

const wrongSide = [];
for (const c of withMotm) {
  const found = dbPlayerByName.get(key(c.motm)) ?? [];
  const clubs = new Set(found.map((p) => key(p.teams?.name)));
  if (
    clubs.size &&
    !clubs.has(key(teamName(c.home))) &&
    !clubs.has(key(teamName(c.away)))
  ) {
    wrongSide.push({ c, at: found.map((p) => p.teams?.name).join("/") });
  }
}
say("- Named a player at **neither** club: **" + wrongSide.length + "**");
for (const { c, at } of wrongSide) {
  say(
    "  - `" +
      c.id +
      "` GW" +
      c.week +
      " " +
      c.home +
      " v " +
      c.away +
      " — **" +
      c.motm +
      "** plays for " +
      at,
  );
}

// ---------------------------------------------------------------------------
head("8 · Player of the week");

const byWeek = new Map();
for (const r of weekStats) {
  const list = byWeek.get(r.week) ?? [];
  list.push(r);
  byWeek.set(r.week, list);
}

let formulaOk = 0;
for (const r of weekStats) {
  const guess = zero(r.goals) * 3 + zero(r.assists) * 2 + zero(r.rating);
  if (Math.abs(guess - zero(r.score)) < 0.001) formulaOk += 1;
}
say(
  "`Score` is **goals×3 + assists×2 + rating**: **" +
    formulaOk +
    " of " +
    weekStats.length +
    "** rows fit that exactly.",
);
say("");
say(
  "But the rows are per **match**, so a player who featured twice in a Gameweek has two scores. " +
    "That gives two different answers to who won the week:",
);
say("");
say("| GW | Highest single score | Highest Gameweek total | Same? |");
say("| --- | --- | --- | --- |");
for (const w of [...byWeek.keys()].sort((a, b) => a - b)) {
  const list = [...byWeek.get(w)].sort((a, b) => zero(b.score) - zero(a.score));
  const single = list[0];
  const tiedSingle = list.filter((r) => zero(r.score) === zero(single.score));

  const totals = new Map();
  for (const r of byWeek.get(w)) {
    const k = key(r.player);
    const cur = totals.get(k) ?? {
      player: r.player,
      team: r.team,
      g: 0,
      a: 0,
      s: 0,
    };
    cur.g += zero(r.goals);
    cur.a += zero(r.assists);
    cur.s += zero(r.score);
    totals.set(k, cur);
  }
  const ranked = [...totals.values()].sort((a, b) => b.s - a.s);
  const top = ranked[0];
  const tiedTotal = ranked.filter((r) => r.s === top.s);

  say(
    "| " +
      w +
      " | " +
      single.player +
      " (" +
      zero(single.goals) +
      "G " +
      zero(single.assists) +
      "A, " +
      zero(single.score) +
      ")" +
      (tiedSingle.length > 1 ? " ⚠ " + tiedSingle.length + " tie" : "") +
      " | " +
      top.player +
      " (" +
      top.g +
      "G " +
      top.a +
      "A, " +
      Math.round(top.s * 10) / 10 +
      ")" +
      (tiedTotal.length > 1 ? " ⚠ " + tiedTotal.length + " tie" : "") +
      " | " +
      (key(top.player) === key(single.player) ? "yes" : "**no**") +
      " |",
  );
}

/**
 * Season 8's goals, assists, men of the match and players of the week.
 *
 * The source is `docs/goal csv/`, six files exported from the league's own
 * spreadsheet. `docs/goal-csv-report.md` is the reading of them that this
 * script implements, decision by decision; what follows is only what the code
 * does, and why where the why is not obvious.
 *
 * **Three passes of falling certainty**, and every row records which one it
 * came from so the difference is never lost:
 *
 *   * **certain** — the source names the match. Gameweeks 1–5, 258 rows.
 *   * **determined** — it does not, but only one arrangement is possible.
 *   * **dealt** — several fit and one was chosen. The player, the club, the
 *     Gameweek and the totals are all true; only *which* of that club's
 *     matches is inferred.
 *
 * **The transfer window.** Eleven players changed club after Gameweek 9, so a
 * row's club is the club they were at **that Gameweek**, not today. Migration
 * 0029 records the spells; this script reads the source's own club names, which
 * carry the same fact.
 *
 * **The three surplus goals.** Blaze Dominion FC's players are credited with
 * more goals than the club scored in Gameweeks 10 and 15, by one and two.
 * Jawadur's instruction was to move them to a Gameweek where the club is short,
 * keeping the same player. They go to Gameweek 17 — four short — and to players
 * who already have a row there, so nothing is invented. Named in full below.
 *
 *   node scripts/import-goal-csv.mjs --dry
 *   node scripts/import-goal-csv.mjs
 */
import { createClient } from "@supabase/supabase-js";
import { loadEnv, requireEnv, assertSafeTarget } from "./lib/env.mjs";
import {
  readMatches,
  readMatchStats,
  readWeekStats,
  readLeaderboard,
  zero,
} from "./lib/goal-csv.mjs";
import { assign } from "./lib/goal-assign.mjs";

loadEnv();
assertSafeTarget({ readOnly: ["--dry"] });
const { NEXT_PUBLIC_SUPABASE_URL, SUPABASE_SECRET_KEY } = requireEnv(
  "NEXT_PUBLIC_SUPABASE_URL",
  "SUPABASE_SECRET_KEY",
);
const db = createClient(NEXT_PUBLIC_SUPABASE_URL, SUPABASE_SECRET_KEY, {
  auth: { autoRefreshToken: false, persistSession: false },
});

const dry = process.argv.includes("--dry");
const key = (s) =>
  String(s ?? "")
    .trim()
    .toLowerCase();

/** The spreadsheet writes one club two ways, and five players differently. */
const TEAM_ALIAS = new Map([
  ["destroyer fc", "the destroyers fc"],
  ["destroyers fc", "the destroyers fc"],
]);
/*
  Every spelling the source uses that is not ours, mapped to ours.

  Two of these used to run the other way. We spelt Yannick Carrasco "Yarnick"
  and Roberto Carlos "Robert"; the league had both right, and
  `fix-player-spelling.mjs` corrected our database on 29 August. What is left is
  the league's spellings that differ from the corrected ones — including
  `Robert Carlos`, which is how its own leaderboards still write him.
*/
const PLAYER_ALIAS = new Map([
  ["andrew robertson", "andy robertson"],
  ["wojciech szszesny", "wojciech szczęsny"],
  ["carlos augesto", "carlos augusto"],
  ["piotr zielinski", "piotr zieliński"],
  ["robert pirès", "robert pires"],
  ["robert carlos", "roberto carlos"],
  ["uli hoeneß", "hoenes"],
  ["frank kessié", "frank kassie"],
]);
const club = (s) => TEAM_ALIAS.get(key(s)) ?? key(s);
const person = (s) => PLAYER_ALIAS.get(key(s)) ?? key(s);

/**
 * The three goals moved out of a Gameweek where the club is over-credited and
 * into one where it is short, keeping the player. See the header.
 */
const MOVES = [
  {
    player: "samuel eto'o",
    club: "blaze dominion fc",
    from: 10,
    to: 17,
    goals: 1,
  },
  {
    player: "samuel eto'o",
    club: "blaze dominion fc",
    from: 15,
    to: 17,
    goals: 1,
  },
  {
    player: "roy makaay",
    club: "blaze dominion fc",
    from: 15,
    to: 17,
    goals: 1,
  },
];

const note = [];
const say = (...parts) => {
  const line = parts.join(" ");
  note.push(line);
  console.log(line);
};
const fail = (message) => {
  console.error(`\n${message}`);
  process.exit(1);
};

// ---------------------------------------------------------------------------
// The database as it is
// ---------------------------------------------------------------------------
const { data: season } = await db
  .from("seasons")
  .select("id")
  .eq("number", 8)
  .maybeSingle();
if (!season) fail("No Season 8.");

const { data: comps } = await db
  .from("competitions")
  .select("id, code")
  .eq("season_id", season.id);
const compIds = (comps ?? []).map((c) => c.id);

const { data: dbMatches } = await db
  .from("matches")
  .select(
    "id, competition_id, status, home_score, away_score, gameweeks(number), home:home_team_id(id, name), away:away_team_id(id, name)",
  )
  .eq("is_two_legged", false)
  .in("competition_id", compIds);
const played = (dbMatches ?? []).filter((m) => m.status === "played");

const { data: dbPlayers } = await db
  .from("players")
  .select("id, name, team_id")
  .not("team_id", "is", null);
const playerByName = new Map((dbPlayers ?? []).map((p) => [key(p.name), p]));

const { data: dbTeams } = await db.from("teams").select("id, name");
const teamByName = new Map((dbTeams ?? []).map((t) => [key(t.name), t]));

const { data: gameweeks } = await db
  .from("gameweeks")
  .select("id, number")
  .eq("season_id", season.id);
const gameweekByNumber = new Map(
  (gameweeks ?? []).map((g) => [g.number, g.id]),
);

say(dry ? "Dry run — nothing is written.\n" : "");

// ---------------------------------------------------------------------------
// 1 · Pair every CSV match with one of ours
// ---------------------------------------------------------------------------
const csvMatches = readMatches();

const byPair = new Map();
for (const m of played) {
  const k = [key(m.home?.name), key(m.away?.name)].sort().join("|");
  const list = byPair.get(k) ?? [];
  list.push(m);
  byPair.set(k, list);
}
const pairKey = (c) => [club(c.home), club(c.away)].sort().join("|");

/*
  Gameweek plus the two clubs is nearly enough. Not quite: a club pair can meet
  twice in one Gameweek, and the cup's two legs are both written in the
  spreadsheet's last week while ours are a week apart. The scoreline settles it.
*/
function fit(c, m) {
  const straight = key(m.home?.name) === club(c.home);
  const ourHome = straight ? c.homeGoals : c.awayGoals;
  const ourAway = straight ? c.awayGoals : c.homeGoals;
  const sameScore = m.home_score === ourHome && m.away_score === ourAway;
  const gap = Math.abs((m.gameweeks?.number ?? -99) - c.week);
  return (sameScore ? 100 : 0) + (gap === 0 ? 10 : gap === 1 ? 5 : 0);
}

const ordered = [...csvMatches].sort(
  (a, b) =>
    (byPair.get(pairKey(a)) ?? []).length -
    (byPair.get(pairKey(b)) ?? []).length,
);
const claimed = new Set();
const ourMatch = new Map(); // csv match id -> our match

for (const c of ordered) {
  const candidates = (byPair.get(pairKey(c)) ?? []).filter(
    (m) => !claimed.has(m.id),
  );
  if (candidates.length === 0) continue;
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
  ourMatch.set(c.id, best);
}

if (ourMatch.size !== csvMatches.length) {
  fail(
    `Only ${ourMatch.size} of ${csvMatches.length} CSV matches could be paired.`,
  );
}
say(`Paired all ${ourMatch.size} CSV matches with ours.`);

// ---------------------------------------------------------------------------
// 2 · Men of the match
// ---------------------------------------------------------------------------
const motmWrites = [];
for (const c of csvMatches) {
  if (!c.motm) continue;
  const player = playerByName.get(person(c.motm));
  if (!player) fail(`Man of the match "${c.motm}" is not a player we know.`);
  motmWrites.push({
    matchId: ourMatch.get(c.id).id,
    playerId: player.id,
    csv: c,
  });
}
say(`Men of the match to write: ${motmWrites.length}`);

// ---------------------------------------------------------------------------
// 3 · Goals and assists
// ---------------------------------------------------------------------------
/*
  Gameweeks 1–5 name their match, so they are taken from `Player_Stats` and need
  no reasoning at all. Everything else comes from `Player_of_Week`, which is one
  row per player per match with the match id left off.
*/
const rows = [];

for (const r of readMatchStats()) {
  const match = ourMatch.get(r.matchId);
  if (!match)
    fail(`Per-match row names ${r.matchId}, which paired with nothing.`);
  rows.push({
    matchId: match.id,
    competitionId: match.competition_id,
    player: person(r.player),
    team: club(r.team),
    goals: zero(r.goals),
    assists: zero(r.assists),
    pass: "certain",
  });
}
say(`Certain rows (the source names the match): ${rows.length}`);

const codeOf = new Map((comps ?? []).map((c) => [c.id, c.code]));
const goalsScoredBy = (m, name) =>
  key(m.home?.name) === name ? (m.home_score ?? 0) : (m.away_score ?? 0);

/*
  Which competition each goal belongs to, then which match — in that order,
  because that is the order the two rules rank in.

  **The Golden Boot comes first.** Each player's VPL and VCL totals are the
  league's published record and are satisfied exactly. Choosing a competition
  for a player's rows is a subset-sum with a known answer, solved per player.

  **Then the match, and then the scoreline is repaired.** Within a competition
  the rows are dealt out by the scoreline and the one-row-per-player-per-match
  key. Where that leaves a match credited with more goals than it was scored,
  the surplus is moved — Jawadur's rule — to **another match of the same
  competition, for the same player**, where the source named fewer scorers than
  the club had goals. Same competition is what makes it safe: the split does not
  move, so the leaderboards stay exact while the match pages come right.

  An earlier attempt made the scoreline the senior rule and left nine players'
  splits wrong. A full constraint search proved the two cannot both hold
  everywhere: the source records the Gameweek a goal was scored in, never the
  match. Moving goals between matches of the same competition is the way out,
  and it is the answer Jawadur gave.
*/
const weekly = readWeekStats().filter((r) => r.week > 5);

// The competitions a club played in each Gameweek, and our matches for each.
const legOf = new Map(); // club|week|CODE -> [our matches]
for (const c of csvMatches) {
  const ours = ourMatch.get(c.id);
  if (!ours) continue;
  const code = codeOf.get(ours.competition_id);
  for (const side of [club(c.home), club(c.away)]) {
    const k = `${side}|${c.week}|${code}`;
    const list = legOf.get(k) ?? [];
    if (!list.some((m) => m.id === ours.id)) list.push(ours);
    legOf.set(k, list);
  }
}
const capacity = new Map();
for (const [k, list] of legOf) {
  const team = k.split("|")[0];
  capacity.set(
    k,
    list.reduce((s, m) => s + goalsScoredBy(m, team), 0),
  );
}

// The three surplus goals move first, so both weeks add up before anything else
// is decided.
const byWeek = new Map();
for (const r of weekly) {
  const k = `${club(r.team)}|${r.week}`;
  const list = byWeek.get(k) ?? [];
  list.push({ ...r, goals: zero(r.goals), assists: zero(r.assists) });
  byWeek.set(k, list);
}
for (const move of MOVES) {
  const from = byWeek.get(`${move.club}|${move.from}`) ?? [];
  const to = byWeek.get(`${move.club}|${move.to}`) ?? [];
  const source = from.find(
    (r) => person(r.player) === move.player && r.goals >= move.goals,
  );
  const target = to.find((r) => person(r.player) === move.player);
  if (!source)
    fail(
      `Cannot take ${move.goals} goal from ${move.player} in GW${move.from}.`,
    );
  if (!target)
    fail(`${move.player} has no row in GW${move.to} to receive the goal.`);
  source.goals -= move.goals;
  target.goals += move.goals;
  say(
    `  moved ${move.goals} goal: ${move.player} GW${move.from} → GW${move.to} ` +
      `(${move.club}, where the club is short)`,
  );
}

/*
  What the league's own sheet failed to count.

  Its published totals are short for seven players. For four we know exactly
  why: the sheet writes the same person two ways — `Uli Hoeneß` and `Hoenes`,
  `Robert Pirès` and `Robert Pires`, `Roberto Carlos` and `Robert Carlos`,
  `Frank Kessié` and `Frank Kassie` — and only ever totalled one of them. For
  Barella, Donadoni and Torres there is no explanation, only a difference of one.

  An earlier version dropped those rows to match what was published. Jawadur's
  instruction on 29 August is that nobody loses a goal or an assist they earned,
  and the evidence is on the rows' side: the weekly file reconciled 209 of 209
  against the per-match file for Gameweeks 1–5, while the published totals are
  now demonstrably wrong four times over.

  So nothing is dropped. The uncounted goals are **held back** while the season
  is solved against the published figures — a problem with a known answer — and
  then placed where their club still has room. Their competition is the one
  thing the source never says: they are weekly rows, and the leaderboard that
  would have settled it is the very thing that missed them. Room is the only
  signal there is, and it is a real one — a match short of a scorer is a match
  that had one nobody wrote down.

  Assists need none of this. Nothing bounds the assists in a match, so they are
  simply kept.
*/
const published = new Map();
for (const [pcode, pfile] of [
  ["VPL", "VFA Season 8 Official Stats - Golden_Boot_VPL.csv"],
  ["VCL", "VFA Season 8 Official Stats - Golden_Boot_VCL.csv"],
]) {
  for (const t of readLeaderboard(pfile, "goals").totals) {
    const cur = published.get(person(t.player)) ?? { VPL: 0, VCL: 0 };
    cur[pcode] += t.value;
    published.set(person(t.player), cur);
  }
}

const creditedTo = new Map();
for (const r of rows) {
  if (r.goals > 0)
    creditedTo.set(r.player, (creditedTo.get(r.player) ?? 0) + r.goals);
}
for (const list of byWeek.values()) {
  for (const r of list) {
    if (r.goals > 0) {
      const n = person(r.player);
      creditedTo.set(n, (creditedTo.get(n) ?? 0) + r.goals);
    }
  }
}

const heldBack = [];
for (const [name, has] of creditedTo) {
  const want = published.get(name);
  if (!want) continue;
  let extra = has - (want.VPL + want.VCL);
  if (extra <= 0) continue;

  // From the latest week first: the earliest rows are the ones the per-match
  // file corroborates, so they are the last to be lifted.
  const mine = [];
  for (const [k, list] of byWeek) {
    for (const r of list) {
      if (person(r.player) === name && r.goals > 0) {
        mine.push({ r, week: Number(k.split("|")[1]), team: k.split("|")[0] });
      }
    }
  }
  mine.sort((a, b) => b.week - a.week);

  for (const { r, week, team } of mine) {
    if (extra <= 0) break;
    const take = Math.min(extra, r.goals);
    r.goals -= take;
    extra -= take;
    heldBack.push({ player: name, team, week, goals: take });
  }

  // Donadoni's is in the per-match file, where the match is named — so it is
  // already placed, and simply stays.
  if (extra > 0)
    heldBack.push({ player: name, team: null, week: null, goals: extra });
}

if (heldBack.length > 0) {
  say(
    `  ${heldBack.length} goals the league's own sheet never counted — held back, ` +
      `to be placed once the rest is solved:`,
  );
  for (const h of heldBack) {
    say(
      `     ${h.player} — ${h.goals} goal${h.goals === 1 ? "" : "s"}` +
        (h.week
          ? ` from GW${h.week}`
          : " (already on a named match, left alone)"),
    );
  }
}

const flat = [];
for (const [k, list] of byWeek) {
  const [team, week] = k.split("|");
  const options = ["VPL", "VCL"].filter((c) =>
    legOf.has(`${team}|${week}|${c}`),
  );
  if (options.length === 0)
    fail(`${team} has rows in GW${week} but played no match.`);
  for (const r of list) {
    flat.push({
      player: person(r.player),
      team,
      week: Number(week),
      goals: r.goals,
      assists: r.assists,
      options,
      code: null,
    });
  }
}

// --- step one: the competition, and the Golden Boot is not negotiable -------
const owes = new Map([...published].map(([n, v]) => [n, { ...v }]));
for (const r of rows) {
  if (r.goals === 0) continue;
  const cur = owes.get(r.player);
  if (cur) cur[codeOf.get(r.competitionId)] -= r.goals;
}

const scorers = new Map();
for (const r of flat) {
  if (r.goals === 0) continue;
  const list = scorers.get(r.player) ?? [];
  list.push(r);
  scorers.set(r.player, list);
}

/** Ways this player's rows reach the VPL total they still owe, best fit first. */
function waysFor(list, target, room) {
  const out = [];
  const pick = new Array(list.length).fill(null);
  const walk = (i, vpl) => {
    if (out.length >= 200) return;
    if (i === list.length) {
      if (vpl === target) out.push([...pick]);
      return;
    }
    for (const code of list[i].options) {
      const next = vpl + (code === "VPL" ? list[i].goals : 0);
      if (next > target) continue;
      pick[i] = code;
      walk(i + 1, next);
      pick[i] = null;
    }
  };
  walk(0, 0);

  // Prefer the arrangement that spills least — the repair below then has less
  // to do, and every goal it does not have to move is one left where the source
  // put it.
  return out.sort((a, b) => spill(list, a, room) - spill(list, b, room));
}
function spill(list, way, room) {
  const need = new Map();
  list.forEach((r, j) => {
    const k = `${r.team}|${r.week}|${way[j]}`;
    need.set(k, (need.get(k) ?? 0) + r.goals);
  });
  let over = 0;
  for (const [k, n] of need) over += Math.max(0, n - (room.get(k) ?? 0));
  return over;
}

const room = new Map(capacity);
let unreachable = 0;

/*
  Least freedom first. A player whose rows can only fall one way should take
  their room before one with a choice does — otherwise the flexible player
  spends it and the forced one has nowhere left. It is the ordering that
  decides whether a club ends the season credited with more goals in a
  competition than it scored.
*/
const inOrder = [...scorers.entries()].sort((a, b) => {
  const ways = (list) =>
    waysFor(list, owes.get(list === a[1] ? a[0] : b[0])?.VPL ?? 0, capacity)
      .length;
  return ways(a[1]) - ways(b[1]);
});

for (const [player, list] of inOrder) {
  const target = owes.get(player)?.VPL ?? 0;
  const ways = waysFor(list, target, room);
  if (ways.length === 0) {
    unreachable += 1;
    list.forEach((r) => (r.code = r.options[0]));
    continue;
  }
  const way = ways[0];
  list.forEach((r, j) => {
    r.code = way[j];
    const k = `${r.team}|${r.week}|${r.code}`;
    room.set(k, (room.get(k) ?? 0) - r.goals);
  });
}
say(
  `Competitions: every one of ${scorers.size - unreachable} scorers matches their ` +
    `Golden Boot exactly` +
    (unreachable > 0 ? `, ${unreachable} could not be reached` : ""),
);

// Assist-only rows carry no goals and cannot break a scoreline.
let turn = 0;
for (const r of flat) {
  if (!r.code) r.code = r.options[turn++ % r.options.length];
}

// --- step two: the match, within that competition ---------------------------
let determined = 0;
let dealt = 0;

const byLeg = new Map();
for (const r of flat) {
  const k = `${r.team}|${r.week}|${r.code}`;
  const list = byLeg.get(k) ?? [];
  list.push(r);
  byLeg.set(k, list);
}

for (const [k, list] of byLeg) {
  const [team] = k.split("|");
  const matches = [...(legOf.get(k) ?? [])].sort((a, b) =>
    a.id.localeCompare(b.id),
  );
  if (matches.length === 0) fail(`no match for ${k}`);

  const targets = matches.map((m) => goalsScoredBy(m, team));
  const { places, certainty, ok } = assign(
    list.map((r) => ({ player: r.player, goals: r.goals })),
    targets,
  );

  list.forEach((r, i) => {
    const match = matches[places[i] >= 0 ? places[i] : 0];
    rows.push({
      matchId: match.id,
      competitionId: match.competition_id,
      player: r.player,
      team,
      goals: r.goals,
      assists: r.assists,
      week: r.week,
      code: r.code,
      pass: ok && certainty[i] === "only" ? "determined" : "dealt",
    });
    if (ok && certainty[i] === "only") determined += 1;
    else dealt += 1;
  });
}

/*
  --- step three: bring every match back inside its own scoreline -------------

  Jawadur's rule, and the reason it works: a goal that will not fit on the match
  it landed on is moved to **another match of the same competition** where the
  source named fewer scorers than the club had goals. The player keeps it and so
  does the competition, so the Golden Boot does not move — only the match does,
  and the match was inferred in the first place.

  A row may be split: three goals on a two-goal match leaves two there and sends
  one elsewhere. Where the player already has a row on the receiving match the
  two are added together, because the database keeps one row per player per
  match.
*/
const scoredIn = new Map();
for (const m of played) {
  for (const side of [m.home, m.away]) {
    if (!side) continue;
    scoredIn.set(`${m.id}|${key(side.name)}`, goalsScoredBy(m, key(side.name)));
  }
}
const creditedIn = new Map();
for (const r of rows) {
  if (r.goals > 0) {
    const k = `${r.matchId}|${r.team}`;
    creditedIn.set(k, (creditedIn.get(k) ?? 0) + r.goals);
  }
}

// Every match a club played in a competition, so a goal can find a home.
const clubMatches = new Map(); // club|CODE -> [{ match, week }]
for (const [k, list] of legOf) {
  const [team, week, code] = k.split("|");
  const at = clubMatches.get(`${team}|${code}`) ?? [];
  for (const m of list) at.push({ match: m, week: Number(week) });
  clubMatches.set(`${team}|${code}`, at);
}

const rowAt = new Map();
for (const r of rows) rowAt.set(`${r.matchId}|${r.player}`, r);

const relocated = [];
for (const r of [...rows].sort((a, b) => b.goals - a.goals)) {
  if (r.goals === 0 || r.pass === "certain" || !r.code) continue;

  let here = `${r.matchId}|${r.team}`;
  let over = (creditedIn.get(here) ?? 0) - (scoredIn.get(here) ?? 0);
  if (over <= 0) continue;

  // Nearest Gameweek first: a goal is likelier to have been scored close to
  // where the source put it than at the other end of the season.
  const elsewhere = (clubMatches.get(`${r.team}|${r.code}`) ?? [])
    .filter((x) => x.match.id !== r.matchId)
    .sort((a, b) => Math.abs(a.week - r.week) - Math.abs(b.week - r.week));

  for (const { match, week } of elsewhere) {
    if (over <= 0 || r.goals === 0) break;
    const there = `${match.id}|${r.team}`;
    const free = (scoredIn.get(there) ?? 0) - (creditedIn.get(there) ?? 0);
    if (free <= 0) continue;

    const take = Math.min(over, r.goals, free);
    r.goals -= take;
    creditedIn.set(here, (creditedIn.get(here) ?? 0) - take);
    creditedIn.set(there, (creditedIn.get(there) ?? 0) + take);
    over -= take;

    const existing = rowAt.get(`${match.id}|${r.player}`);
    if (existing) {
      existing.goals += take;
      existing.pass = "dealt";
    } else {
      const moved = {
        matchId: match.id,
        competitionId: match.competition_id,
        player: r.player,
        team: r.team,
        goals: take,
        assists: 0,
        week,
        code: r.code,
        pass: "dealt",
      };
      rows.push(moved);
      rowAt.set(`${match.id}|${r.player}`, moved);
    }
    relocated.push({
      player: r.player,
      take,
      from: r.week,
      to: week,
      code: r.code,
    });
  }
}

/*
  And when a competition has no room left anywhere.

  Blaze Dominion FC's players are credited by the VPL Golden Boot with 63 goals;
  the club scored 60 in the league all season. Three goals with nowhere to go
  that keeps both the leaderboard and every scoreline — the one place in the
  season where the source cannot be made whole.

  Since one of the two has to give and the leaderboard is the senior rule, the
  surplus is spread thinly rather than left piled on one match: a four-goal win
  showing five scorers reads as a missing note, the same match showing seven
  reads as broken.
*/
const spreadOut = [];
for (let round = 0; round < 12; round++) {
  for (const r of [...rows].sort((a, b) => b.goals - a.goals)) {
    if (r.goals < 1 || r.pass === "certain" || !r.code) continue;
    const here = `${r.matchId}|${r.team}`;
    const overHere = (creditedIn.get(here) ?? 0) - (scoredIn.get(here) ?? 0);
    if (overHere < 2) continue;

    const options = (clubMatches.get(`${r.team}|${r.code}`) ?? [])
      .filter((x) => x.match.id !== r.matchId)
      .map((x) => ({
        ...x,
        over:
          (creditedIn.get(`${x.match.id}|${r.team}`) ?? 0) -
          (scoredIn.get(`${x.match.id}|${r.team}`) ?? 0),
      }))
      .sort(
        (a, b) =>
          a.over - b.over ||
          Math.abs(a.week - r.week) - Math.abs(b.week - r.week),
      );

    const target = options[0];
    if (!target || target.over >= overHere - 1) continue;

    r.goals -= 1;
    creditedIn.set(here, (creditedIn.get(here) ?? 0) - 1);
    creditedIn.set(
      `${target.match.id}|${r.team}`,
      (creditedIn.get(`${target.match.id}|${r.team}`) ?? 0) + 1,
    );

    const existing = rowAt.get(`${target.match.id}|${r.player}`);
    if (existing) existing.goals += 1;
    else {
      const moved = {
        matchId: target.match.id,
        competitionId: target.match.competition_id,
        player: r.player,
        team: r.team,
        goals: 1,
        assists: 0,
        week: target.week,
        code: r.code,
        pass: "dealt",
      };
      rows.push(moved);
      rowAt.set(`${target.match.id}|${r.player}`, moved);
    }
    spreadOut.push({ player: r.player, from: r.week, to: target.week });
  }
}
if (spreadOut.length > 0) {
  say(
    `  ${spreadOut.length} more spread across the same club's other matches, because ` +
      `that competition has no room left at all`,
  );
}

if (relocated.length > 0) {
  say(
    `  ${relocated.length} goals moved to another match of the same competition:`,
  );
  for (const x of relocated) {
    say(
      `     ${x.player} — ${x.take} goal${x.take === 1 ? "" : "s"} from GW${x.from} to ` +
        `GW${x.to} (${x.code}), where the source named fewer scorers than the club had goals`,
    );
  }
}

/*
  And the held-back goals, now that everything else has settled.

  Each goes to a match of its own club where the source named fewer scorers than
  the club had goals — nearest Gameweek to where it came from first, because a
  goal is likelier to have been scored close to where the sheet put it. Either
  competition: the source never said which, and the one place that would have —
  the leaderboard — is the record that missed it.
*/
const placedBack = [];
for (const h of heldBack) {
  if (!h.team || h.goals === 0) continue;

  const homes = [];
  for (const [k, list] of legOf) {
    const [team, week] = k.split("|");
    if (team !== h.team) continue;
    for (const m of list) homes.push({ match: m, week: Number(week) });
  }
  homes.sort((a, b) => Math.abs(a.week - h.week) - Math.abs(b.week - h.week));

  let left = h.goals;
  for (const { match, week } of homes) {
    if (left <= 0) break;
    const there = `${match.id}|${h.team}`;
    const free = (scoredIn.get(there) ?? 0) - (creditedIn.get(there) ?? 0);
    if (free <= 0) continue;

    const take = Math.min(left, free);
    left -= take;
    creditedIn.set(there, (creditedIn.get(there) ?? 0) + take);

    const existing = rowAt.get(`${match.id}|${h.player}`);
    if (existing) existing.goals += take;
    else {
      const added = {
        matchId: match.id,
        competitionId: match.competition_id,
        player: h.player,
        team: h.team,
        goals: take,
        assists: 0,
        week,
        code: codeOf.get(match.competition_id),
        pass: "dealt",
      };
      rows.push(added);
      rowAt.set(`${match.id}|${h.player}`, added);
    }
    placedBack.push({ player: h.player, take, from: h.week, to: week });
  }
  if (left > 0) {
    say(
      `  ${h.player}: ${left} goal could not be placed — no match of theirs has room`,
    );
  }
}
if (placedBack.length > 0) {
  say(
    `  ${placedBack.length} held-back goals placed where the club was short a scorer:`,
  );
  for (const x of placedBack) {
    say(`     ${x.player} — ${x.take} from GW${x.from} to GW${x.to}`);
  }
}

say(`Determined rows (only one arrangement fits): ${determined}`);
say(`Dealt rows (several fit, one chosen): ${dealt}`);

// A row with nothing in it is not a record of anything.
const meaningful = rows.filter((r) => r.goals > 0 || r.assists > 0);

// `player_match_stats` is unique on (match, player); fold any duplicate that
// survived the arrangement rather than letting the insert fail halfway.
const merged = new Map();
for (const r of meaningful) {
  const player = playerByName.get(r.player);
  if (!player) fail(`"${r.player}" is not a player we know.`);
  const team = teamByName.get(r.team);
  if (!team) fail(`"${r.team}" is not a club we know.`);

  const k = `${r.matchId}|${player.id}`;
  const cur = merged.get(k);
  if (cur) {
    cur.goals += r.goals;
    cur.assists += r.assists;
    if (cur.pass !== r.pass) cur.pass = "dealt";
    continue;
  }
  merged.set(k, {
    match_id: r.matchId,
    player_id: player.id,
    team_id: team.id,
    competition_id: r.competitionId,
    goals: r.goals,
    assists: r.assists,
    pass: r.pass,
  });
}
const stats = [...merged.values()];
say(
  `\nplayer_match_stats rows to write: ${stats.length} ` +
    `(${meaningful.length - stats.length} folded into another row for the same player and match)`,
);

// ---------------------------------------------------------------------------
// 4 · Player of the week — highest Gameweek total
// ---------------------------------------------------------------------------
const perWeek = new Map();
for (const r of readWeekStats()) {
  const list = perWeek.get(r.week) ?? [];
  list.push(r);
  perWeek.set(r.week, list);
}

const awards = [];
const ties = [];
for (const week of [...perWeek.keys()].sort((a, b) => a - b)) {
  const totals = new Map();
  for (const r of perWeek.get(week)) {
    const k = person(r.player);
    const cur = totals.get(k) ?? { player: r.player, team: r.team, score: 0 };
    cur.score += zero(r.score);
    totals.set(k, cur);
  }
  const ranked = [...totals.entries()].sort((a, b) => b[1].score - a[1].score);
  const [topKey, top] = ranked[0];
  const tied = ranked.filter(([, v]) => v.score === top.score);
  if (tied.length > 1)
    ties.push({ week, names: tied.map(([, v]) => v.player) });

  const player = playerByName.get(topKey);
  if (!player)
    fail(`Player of the week "${top.player}" is not a player we know.`);
  const gameweekId = gameweekByNumber.get(week);
  if (!gameweekId) fail(`No Gameweek ${week} in Season 8.`);

  awards.push({
    kind: "player_of_the_week",
    gameweek_id: gameweekId,
    player_id: player.id,
    team_id: player.team_id,
    subject_name: player.name,
    week,
    score: top.score,
  });
}
say(`\nPlayers of the week: ${awards.length}`);
for (const a of awards) say(`  GW${a.week}  ${a.subject_name}  (${a.score})`);
if (ties.length > 0) {
  say(
    `\n${ties.length} Gameweeks tie on the total — the first is taken, tell me to change it:`,
  );
  for (const t of ties) say(`  GW${t.week}: ${t.names.join(", ")}`);
}

// ---------------------------------------------------------------------------
// 5 · Write
// ---------------------------------------------------------------------------
if (dry) {
  say("\nNothing written.");
  process.exit(0);
}

say("\nWriting…");

// Statistics first: a man of the match is a fact about a match, and if the
// stats fail we would rather have written nothing.
const chunk = (list, size) =>
  Array.from({ length: Math.ceil(list.length / size) }, (_, i) =>
    list.slice(i * size, i * size + size),
  );

/*
  Clear Season 8's statistics first.

  Upserting on `(match_id, player_id)` is not enough on its own: a re-run can
  place a goal on a *different* match of the same Gameweek, and the row from the
  previous run would survive beside the new one. The season would then read high
  and a match could show more scorers than goals — which is exactly what a
  second run produced before this existed.

  Scoped to this season's competitions, and these rows are only ever written by
  this script.
*/
const { error: clear, count: cleared } = await db
  .from("player_match_stats")
  .delete({ count: "exact" })
  .in("competition_id", compIds);
if (clear) fail(`clearing Season 8 statistics: ${clear.message}`);
say(`  cleared ${cleared ?? 0} statistics rows from a previous run`);

let written = 0;
for (const batch of chunk(
  stats.map((row) => {
    const copy = { ...row };
    delete copy.pass;
    return copy;
  }),
  200,
)) {
  const { error } = await db
    .from("player_match_stats")
    .upsert(batch, { onConflict: "match_id,player_id" });
  if (error) fail(`player_match_stats: ${error.message}`);
  written += batch.length;
}
say(`  ${written} player_match_stats rows`);

let motmDone = 0;
for (const m of motmWrites) {
  const { error } = await db
    .from("matches")
    .update({ motm_player_id: m.playerId })
    .eq("id", m.matchId);
  if (error) fail(`man of the match on ${m.csv.id}: ${error.message}`);
  motmDone += 1;
}
say(`  ${motmDone} men of the match`);

/*
  Replace rather than upsert: the uniqueness here is a **partial** index —
  `(gameweek_id) where gameweek_id is not null` — and PostgREST cannot infer a
  conflict target from one. Clearing the Gameweek first says the same thing
  without relying on inference, and makes a re-run safe.
*/
let awardsDone = 0;
for (const a of awards) {
  const { error: clear } = await db
    .from("player_awards")
    .delete()
    .eq("gameweek_id", a.gameweek_id);
  if (clear) fail(`clearing player of the week GW${a.week}: ${clear.message}`);

  const { error } = await db.from("player_awards").insert({
    kind: a.kind,
    gameweek_id: a.gameweek_id,
    player_id: a.player_id,
    team_id: a.team_id,
    subject_name: a.subject_name,
  });
  if (error) fail(`player of the week GW${a.week}: ${error.message}`);
  awardsDone += 1;
}
say(`  ${awardsDone} players of the week`);

say(
  "\nDone. Run `node scripts/verify-goal-csv.mjs` — nothing is trusted until it passes.",
);

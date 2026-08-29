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
import { loadEnv, requireEnv } from "./lib/env.mjs";
import {
  readMatches,
  readMatchStats,
  readWeekStats,
  readLeaderboard,
  zero,
} from "./lib/goal-csv.mjs";
import { assign } from "./lib/goal-assign.mjs";

loadEnv();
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
const PLAYER_ALIAS = new Map([
  ["andrew robertson", "andy robertson"],
  ["yannick carrasco", "yarnick carrasco"],
  ["wojciech szszesny", "wojciech szczęsny"],
  ["carlos augesto", "carlos augusto"],
  ["piotr zielinski", "piotr zieliński"],
  // Four more the leaderboards did not show, because they only appear in the
  // weekly and per-match rows. Each is the only close name at its club.
  ["robert pirès", "robert pires"],
  ["roberto carlos", "robert carlos"],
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
  Where each row belongs, in two steps.

  The first attempt at this repaired the competition split after the fact, and
  it could not close the gap: a goal in the wrong competition can only be moved
  by a chain of swaps through other players, and a hill-climb walks into a
  corner. The competition is not a detail to fix afterwards — it is the
  constraint with the least freedom, so it is decided first.

    **Step one — which competition.** Each player's goals per competition are
    published in the Golden Boot, and Gameweeks 1–5 are already fixed by the
    per-match file. So for the rest, choosing a competition for each row is a
    subset-sum with a known answer, solved per player. A club's matches in a
    competition can only hold the goals it scored in them, so capacity is
    tracked as the players are placed and the most constrained go first.

    **Step two — which match.** Within one club, one Gameweek and one
    competition, the rows are dealt out by the rules that were always here: the
    goals must add up to the scoreline, and a player may appear once per match.
*/
const weekly = readWeekStats().filter((r) => r.week > 5);

// The competitions a club played in, per Gameweek, and what it scored in each.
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
const capacityOf = (k, team) =>
  (legOf.get(k) ?? []).reduce((s, m) => s + goalsScoredBy(m, team), 0);

// Move the three surplus goals before anything is decided, so both the week
// they leave and the week they join add up.
const byGroup0 = new Map();
for (const r of weekly) {
  const k = `${club(r.team)}|${r.week}`;
  const list = byGroup0.get(k) ?? [];
  list.push({ ...r, goals: zero(r.goals), assists: zero(r.assists) });
  byGroup0.set(k, list);
}
for (const move of MOVES) {
  const from = byGroup0.get(`${move.club}|${move.from}`) ?? [];
  const to = byGroup0.get(`${move.club}|${move.to}`) ?? [];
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
  The leaderboards are the authority on how many goals a player has.

  Five players are credited in the weekly rows with goals their own Golden Boot
  does not count — the source disagreeing with itself, reported in
  `docs/goal-csv-report.md` §5 before any of this was written. Left in, they put
  a club over its own scoreline in one Gameweek and keep the leaderboards out of
  reach everywhere else.

  So the excess is not imported, and every one is named. This is the only place
  the import knowingly leaves a source row out.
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
for (const list of byGroup0.values()) {
  for (const r of list) {
    if (r.goals > 0) {
      const n = person(r.player);
      creditedTo.set(n, (creditedTo.get(n) ?? 0) + r.goals);
    }
  }
}

const trimmed = [];
for (const [name, has] of creditedTo) {
  const want = published.get(name);
  let over = has - ((want?.VPL ?? 0) + (want?.VCL ?? 0));
  if (over <= 0) continue;

  // Latest week first: the earliest rows are the ones the per-match file
  // corroborates, so they are the last to be doubted.
  const mine = [];
  for (const [k, list] of byGroup0) {
    for (const r of list) {
      if (person(r.player) === name && r.goals > 0) {
        mine.push({ r, week: Number(k.split("|")[1]) });
      }
    }
  }
  mine.sort((a, b) => b.week - a.week);

  for (const { r, week } of mine) {
    if (over <= 0) break;
    const take = Math.min(over, r.goals);
    r.goals -= take;
    over -= take;
    trimmed.push({ name, week, take });
  }

  /*
    And, if the excess is still there, from Gameweeks 1–5 — where the source
    names the match, so these are the rows trusted last of all. One player
    reaches this: Roberto Donadoni, whose only goal of the season is in the
    per-match file and on neither leaderboard.
  */
  for (const r of rows) {
    if (over <= 0) break;
    if (r.player !== name || r.goals === 0) continue;
    const take = Math.min(over, r.goals);
    r.goals -= take;
    over -= take;
    trimmed.push({ name, week: null, take });
  }
}
if (trimmed.length > 0) {
  say(
    `  ${trimmed.length} rows trimmed to the Golden Boot the league published:`,
  );
  for (const t of trimmed) {
    say(
      `     ${t.name} — ${t.take} goal${t.take === 1 ? "" : "s"} ` +
        (t.week ? `in GW${t.week}, ` : "in Gameweeks 1–5, ") +
        `which their own leaderboard does not count`,
    );
  }
}

// --- step one: a competition for every row ---------------------------------
const flat = [];
for (const [k, list] of byGroup0) {
  const [team, week] = k.split("|");
  const options = ["VPL", "VCL"].filter((code) =>
    legOf.has(`${team}|${week}|${code}`),
  );
  if (options.length === 0)
    fail(`${team} has rows in GW${week} but no match there.`);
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

/** What each player still owes each competition, after the certain rows. */
const owed = new Map();
for (const [code, file] of [
  ["VPL", "VFA Season 8 Official Stats - Golden_Boot_VPL.csv"],
  ["VCL", "VFA Season 8 Official Stats - Golden_Boot_VCL.csv"],
]) {
  for (const t of readLeaderboard(file, "goals").totals) {
    const cur = owed.get(person(t.player)) ?? { VPL: 0, VCL: 0 };
    cur[code] += t.value;
    owed.set(person(t.player), cur);
  }
}
for (const r of rows) {
  if (r.goals > 0) {
    const cur = owed.get(r.player);
    if (cur) cur[codeOf.get(r.competitionId)] -= r.goals;
  }
}

// How much room each club-Gameweek-competition still has for goals.
const room = new Map();
for (const k of legOf.keys()) {
  room.set(k, capacityOf(k, k.split("|")[0]));
}

/*
  The leaderboards as published, whole. `owed` has already had Gameweeks 1–5
  taken off it, and the repair below compares against every row including
  those — so it needs the untouched figure.
*/
const owed0 = new Map();
for (const [code, file] of [
  ["VPL", "VFA Season 8 Official Stats - Golden_Boot_VPL.csv"],
  ["VCL", "VFA Season 8 Official Stats - Golden_Boot_VCL.csv"],
]) {
  for (const t of readLeaderboard(file, "goals").totals) {
    const cur = owed0.get(person(t.player)) ?? { VPL: 0, VCL: 0 };
    cur[code] += t.value;
    owed0.set(person(t.player), cur);
  }
}

const scorers = new Map();
for (const r of flat.filter((x) => x.goals > 0)) {
  const list = scorers.get(r.player) ?? [];
  list.push(r);
  scorers.set(r.player, list);
}

/** Choose a competition per row so the player's VPL total lands exactly. */
function chooseFor(list, wantVPL, respectRoom) {
  const answer = new Array(list.length).fill(null);
  const walk = (i, vpl) => {
    if (i === list.length) return vpl === wantVPL;
    for (const code of list[i].options) {
      if (code === "VPL" && vpl + list[i].goals > wantVPL) continue;
      if (respectRoom) {
        const k = `${list[i].team}|${list[i].week}|${code}`;
        if ((room.get(k) ?? 0) < list[i].goals) continue;
      }
      answer[i] = code;
      if (walk(i + 1, vpl + (code === "VPL" ? list[i].goals : 0))) return true;
      answer[i] = null;
    }
    return false;
  };
  return walk(0, 0) ? answer : null;
}

// Least room to manoeuvre first: a player with one flexible row has one answer.
const order = [...scorers.entries()].sort(
  (a, b) =>
    a[1].filter((r) => r.options.length > 1).length -
    b[1].filter((r) => r.options.length > 1).length,
);

const unsettled = [];
for (const [player, list] of order) {
  const want = owed.get(player)?.VPL ?? 0;
  /*
    Capacity is never broken to satisfy a leaderboard. A club's matches in a
    competition can only hold the goals it scored in them, and a match page
    showing more scorers than goals is wrong in a way anybody can see — where
    the two rules collide, the scoreline wins and the player is reported.
  */
  let choice = chooseFor(list, want, true);
  if (!choice) {
    unsettled.push(player);
    // The nearest split that does fit: as many VPL goals as the room allows.
    choice = list.map((r) => {
      for (const code of r.options) {
        const k = `${r.team}|${r.week}|${code}`;
        if ((room.get(k) ?? 0) >= r.goals) return code;
      }
      return r.options[0];
    });
  }
  list.forEach((r, i) => {
    r.code = choice[i];
    const k = `${r.team}|${r.week}|${r.code}`;
    room.set(k, (room.get(k) ?? 0) - r.goals);
  });
}

/*
  A repair at the level where the constraint actually lives.

  Step one places each player greedily, in order, and a player placed early can
  take the room a later one needed. So every scoring row is offered the other
  competition once more: legal only if the club played there that Gameweek and
  the room is free, accepted only if it brings the leaderboards closer.

  Capacity is a hard limit throughout — this repair can never put a match over
  its own scoreline, which is the rule that cannot bend.
*/
const spent = new Map();
for (const r of flat) {
  if (!r.code || r.goals === 0) continue;
  const k = `${r.team}|${r.week}|${r.code}`;
  spent.set(k, (spent.get(k) ?? 0) + r.goals);
}
const capOf = new Map();
for (const k of legOf.keys()) capOf.set(k, capacityOf(k, k.split("|")[0]));
const split = () => {
  const now = new Map();
  for (const r of rows) {
    if (r.goals === 0) continue;
    const cur = now.get(r.player) ?? { VPL: 0, VCL: 0 };
    cur[codeOf.get(r.competitionId)] += r.goals;
    now.set(r.player, cur);
  }
  for (const r of flat) {
    if (r.goals === 0 || !r.code) continue;
    const cur = now.get(r.player) ?? { VPL: 0, VCL: 0 };
    cur[r.code] += r.goals;
    now.set(r.player, cur);
  }
  return now;
};
const gap = () => {
  const now = split();
  let total = 0;
  for (const [name, want] of owed0) {
    const has = now.get(name) ?? { VPL: 0, VCL: 0 };
    total += Math.abs(has.VPL - want.VPL) + Math.abs(has.VCL - want.VCL);
  }
  return total;
};

let far = gap();
const started = far;
let flips = 0;
for (let pass = 0; pass < 30 && far > 0; pass++) {
  let better = false;
  for (const r of flat) {
    if (r.goals === 0 || r.options.length < 2) continue;
    const other = r.code === "VPL" ? "VCL" : "VPL";
    if (!r.options.includes(other)) continue;

    const from = `${r.team}|${r.week}|${r.code}`;
    const to = `${r.team}|${r.week}|${other}`;
    if ((spent.get(to) ?? 0) + r.goals > (capOf.get(to) ?? 0)) continue;

    const was = r.code;
    r.code = other;
    const after = gap();
    if (after < far) {
      far = after;
      flips += 1;
      better = true;
      spent.set(from, (spent.get(from) ?? 0) - r.goals);
      spent.set(to, (spent.get(to) ?? 0) + r.goals);
    } else {
      r.code = was;
    }
  }
  if (!better) break;
}
say(`  competition repair: ${flips} rows moved, distance ${started} → ${far}`);

/*
  The scoreline is the rule that cannot bend.

  Step one aims each player's goals at the competition their Golden Boot names,
  and for a handful there is no room: the club's matches in that competition
  that Gameweek did not produce enough goals to hold them. Leaving it would put
  more scorers on a match than it had goals — wrong in a way anybody reading
  the page can see.

  So the overflow moves to the club's other competition that week, smallest
  rows first, before the repair below gets its turn.
*/
const load = new Map();
for (const r of flat) {
  if (r.goals === 0 || !r.code) continue;
  const k = `${r.team}|${r.week}|${r.code}`;
  load.set(k, (load.get(k) ?? 0) + r.goals);
}
let pushedOut = 0;
// Twice round: moving one row frees the room that lets the next one move.
for (let sweep = 0; sweep < 2; sweep++)
  for (const k of [...load.keys()]) {
    const [team, week, code] = k.split("|");
    const other = code === "VPL" ? "VCL" : "VPL";
    const otherKey = `${team}|${week}|${other}`;
    if (!legOf.has(otherKey)) continue;

    const here = flat
      .filter(
        (r) =>
          r.goals > 0 &&
          r.code === code &&
          r.team === team &&
          Number(week) === r.week,
      )
      .sort((a, b) => a.goals - b.goals);

    for (const r of here) {
      if ((load.get(k) ?? 0) <= (capOf.get(k) ?? 0)) break;
      if ((load.get(otherKey) ?? 0) + r.goals > (capOf.get(otherKey) ?? 0))
        continue;
      r.code = other;
      load.set(k, (load.get(k) ?? 0) - r.goals);
      load.set(otherKey, (load.get(otherKey) ?? 0) + r.goals);
      pushedOut += 1;
    }
  }
if (pushedOut > 0) {
  say(
    `  ${pushedOut} rows moved to the club's other competition, where the one their Golden Boot wanted had no room`,
  );
}

// Assist-only rows follow, wherever their club played that week.
for (const r of flat) {
  if (r.code) continue;
  r.code = r.options[0];
}

say(
  `Competitions decided: ${scorers.size} scorers, ${unsettled.length} whose split ` +
    `the scoreline would not allow`,
);
for (const p of unsettled) say(`  unsettled: ${p}`);

// --- step two: a match, within that competition ----------------------------
let determined = 0;
let dealt = 0;
const unreconciled = [];
const spilled = [];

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
  if (matches.length === 0) fail(`no ${k.split("|")[2]} match for ${k}`);

  const targets = matches.map((m) => goalsScoredBy(m, team));
  const { places, certainty, ok } = assign(
    list.map((r) => ({ player: r.player, goals: r.goals })),
    targets,
  );

  if (!ok) {
    const credited = list.reduce((s, r) => s + r.goals, 0);
    const scored = targets.reduce((a, b) => a + b, 0);
    unreconciled.push({ name: team, week: list[0].week, credited, scored });
  }

  list.forEach((r, i) => {
    const match = matches[places[i]] ?? matches[0];
    rows.push({
      matchId: match.id,
      competitionId: match.competition_id,
      player: r.player,
      team,
      goals: r.goals,
      assists: r.assists,
      pass: ok && certainty[i] === "only" ? "determined" : "dealt",
      week: r.week,
    });
    if (ok && certainty[i] === "only") determined += 1;
    else dealt += 1;
  });
}

/*
  The safety net, and the only rule that has no exception: a match may never be
  credited with more goals than it was scored. A page showing more scorers than
  goals is wrong in a way anybody can see; a player's competition split being
  off by one is not.

  Everything above respects it group by group, which is not quite enough — a
  club's two competitions are placed separately and only together do they add
  up. So this last pass looks at every match with the whole season placed, and
  moves any surplus row to another of that club's matches the same Gameweek
  where there is room.
*/
{
  const scoredIn = new Map();
  for (const m of played) {
    for (const side of [m.home, m.away]) {
      if (!side) continue;
      scoredIn.set(
        `${m.id}|${key(side.name)}`,
        goalsScoredBy(m, key(side.name)),
      );
    }
  }
  const creditedIn = new Map();
  for (const r of rows) {
    if (r.goals > 0) {
      const k = `${r.matchId}|${r.team}`;
      creditedIn.set(k, (creditedIn.get(k) ?? 0) + r.goals);
    }
  }
  const taken = new Set(rows.map((r) => `${r.matchId}|${r.player}`));

  for (const r of [...rows].sort((a, b) => b.goals - a.goals)) {
    if (r.goals === 0 || r.pass === "certain" || !r.week) continue;
    const here = `${r.matchId}|${r.team}`;
    if ((creditedIn.get(here) ?? 0) <= (scoredIn.get(here) ?? 0)) continue;

    const options = [
      ...(legOf.get(`${r.team}|${r.week}|VPL`) ?? []),
      ...(legOf.get(`${r.team}|${r.week}|VCL`) ?? []),
    ];
    const target = options.find(
      (m) =>
        m.id !== r.matchId &&
        !taken.has(`${m.id}|${r.player}`) &&
        (creditedIn.get(`${m.id}|${r.team}`) ?? 0) + r.goals <=
          (scoredIn.get(`${m.id}|${r.team}`) ?? 0),
    );
    if (!target) {
      /*
        No match will take the row as it stands — usually because the player
        already has a row there, and the unique key allows one per match. A swap
        with somebody else's row on that match settles it, as long as both
        matches still fit afterwards.
      */
      const swapWith = rows.find((other) => {
        if (other === r || other.team !== r.team || other.week !== r.week)
          return false;
        if (other.matchId === r.matchId || other.player === r.player)
          return false;
        if (taken.has(`${other.matchId}|${r.player}`)) return false;
        if (taken.has(`${r.matchId}|${other.player}`)) return false;
        const afterHere = (creditedIn.get(here) ?? 0) - r.goals + other.goals;
        const there = `${other.matchId}|${r.team}`;
        const afterThere = (creditedIn.get(there) ?? 0) - other.goals + r.goals;
        return (
          afterHere <= (scoredIn.get(here) ?? 0) &&
          afterThere <= (scoredIn.get(there) ?? 0)
        );
      });
      if (!swapWith) continue;

      const there = `${swapWith.matchId}|${r.team}`;
      creditedIn.set(
        here,
        (creditedIn.get(here) ?? 0) - r.goals + swapWith.goals,
      );
      creditedIn.set(
        there,
        (creditedIn.get(there) ?? 0) - swapWith.goals + r.goals,
      );
      taken.delete(`${r.matchId}|${r.player}`);
      taken.delete(`${swapWith.matchId}|${swapWith.player}`);

      const keep = { matchId: r.matchId, competitionId: r.competitionId };
      r.matchId = swapWith.matchId;
      r.competitionId = swapWith.competitionId;
      swapWith.matchId = keep.matchId;
      swapWith.competitionId = keep.competitionId;
      r.pass = "dealt";
      swapWith.pass = "dealt";

      taken.add(`${r.matchId}|${r.player}`);
      taken.add(`${swapWith.matchId}|${swapWith.player}`);
      spilled.push({ player: r.player, week: r.week, goals: r.goals });
      continue;
    }

    creditedIn.set(here, (creditedIn.get(here) ?? 0) - r.goals);
    taken.delete(`${r.matchId}|${r.player}`);
    r.matchId = target.id;
    r.competitionId = target.competition_id;
    r.pass = "dealt";
    creditedIn.set(
      `${target.id}|${r.team}`,
      (creditedIn.get(`${target.id}|${r.team}`) ?? 0) + r.goals,
    );
    taken.add(`${target.id}|${r.player}`);
    spilled.push({ player: r.player, week: r.week, goals: r.goals });
  }
}

if (spilled.length > 0) {
  say(
    `  ${spilled.length} rows moved so no match is credited beyond its score:`,
  );
  for (const x of spilled) say(`     ${x.player} ${x.goals}G in GW${x.week}`);
}
say(`Determined rows (only one arrangement fits): ${determined}`);
say(`Dealt rows (several fit, one chosen): ${dealt}`);

if (unreconciled.length > 0) {
  const short = unreconciled.filter((u) => u.scored > u.credited);
  say(
    `\n${short.length} club-Gameweeks where the source records fewer scorers than goals:`,
  );
  for (const u of short.sort((a, b) => a.week - b.week)) {
    say(
      `  GW${u.week} ${u.name} — ${u.credited} credited, ${u.scored} scored ` +
        `(${u.scored - u.credited} without a name)`,
    );
  }
}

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

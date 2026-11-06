/**
 * The twelve Season 9 squads, from the auction sheet the old site reads.
 *
 * Each club page on vfa-efootball.pro.bd draws its squad in the browser from a
 * published Google Sheet — one tab per club, three columns: Player, Position,
 * Note. Those tabs are the source of truth, so this reads them directly rather
 * than scraping a page that is empty until JavaScript runs.
 *
 * What it does, per name:
 *
 *   - asks `find_players` whether that person is already here;
 *   - **only an exact identity-key match counts as the same person.** Anything
 *     merely similar is reported and left alone, because a script that guesses
 *     is a script that merges two careers by accident — which is the whole
 *     reason players have a search key at all;
 *   - moves a matched player to their new club, closing the membership they
 *     held elsewhere;
 *   - creates the ones nobody has seen before;
 *   - opens a Season 9 membership for every one of them.
 *
 * The eight demo clubs are stocked with real footballers, so most of these
 * names are already in the database under Bayern or Barcelona. Those players
 * are moved, not copied, and `--drop-demo` deletes the demo membership behind
 * them rather than closing it: a closed one would show as a transfer out of a
 * club that never existed.
 *
 * Safe to re-run. A player already in the right club with an open membership
 * is left exactly as they are.
 *
 *   node scripts/season-09-squads.mjs [--dry] [--drop-demo]
 */
import { createClient } from "@supabase/supabase-js";
import { loadEnv, requireEnv, assertSafeTarget } from "./lib/env.mjs";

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
const dropDemo = process.argv.includes("--drop-demo");

const SHEET =
  "https://docs.google.com/spreadsheets/d/e/2PACX-1vTNRLcKodSD9CAu-KbkHOifpeoQ3LLNWEOE4ac5KOyuJNxQGNM83W8WPAg-N97gOfFNV9KmF3FuJAyI/pub?single=true&output=csv&gid=";

/** Our club slug → the sheet tab that holds its squad. */
const TABS = [
  ["astral-warriors", "1594247792"],
  ["beast-era-fc", "409816390"],
  ["blaze-dominion-fc", "2094757150"],
  ["the-hate-central-fc", "1469856693"],
  ["the-destroyers-fc", "811783032"],
  ["dream-fail-team", "2044422590"],
  ["invincible-gunners", "2130635075"],
  ["mystic-spyder", "1096908608"],
  ["nr-elite", "1280111257"],
  ["scarlet-shield-xi", "726712502"],
  ["star-vipers-cf", "215251698"],
  ["wretchedly-terrible-fc", "1818817428"],
];

/** The sheet's vocabulary is not ours. */
const POSITIONS = { GK: "GK", DEF: "DF", MID: "MF", FWD: "FW" };

/**
 * Three people the identity key cannot recognise, and three it should not.
 *
 * The first pass turned up six names that were new but resembled somebody
 * already here. Three are the same footballer under another spelling; the key
 * folds accents, not typos, and it has no idea that Andy is short for Andrew.
 * Each is written down rather than reached by lowering a threshold, because
 * the number that would let these three through also lets the other three
 * through — and those three are not the same person at all:
 *
 *   Joan García (GK)      vs Fran García (DF)     — different footballers
 *   Fernando Torres (FWD) vs Ferran Torres (FW)   — different footballers
 *   Michael Owen (FWD)    vs Michael Olise (MF)   — different footballers
 *
 * The database's spelling wins for the two typos, and the sheet's position
 * wins throughout: it is the more recent statement of where they play.
 */
const ALIASES = {
  "Andrew Robertson": "Andy Robertson", //   the same name, one of them short
  "Carlos Augesto": "Carlos Augusto", //     typo in the sheet
  "Wojciech Szszesny": "Wojciech Szczęsny", //  typo in the sheet
};

/**
 * A CSV reader, because the names have commas in them and `split(",")` would
 * quietly cut "Ferdinand, Rio" in half.
 */
function parseCsv(text) {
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
  row.push(field);
  if (row.some((f) => f !== "")) rows.push(row);
  return rows;
}

// ---------------------------------------------------------------------------

const { data: season } = await db
  .from("seasons")
  .select("id, number")
  .eq("status", "active")
  .maybeSingle();
if (!season) {
  console.error("No active season, so there is nothing to build a squad for.");
  process.exit(1);
}

const { data: currentWeek } = await db
  .from("gameweeks")
  .select("id, number")
  .eq("season_id", season.id)
  .eq("is_current", true)
  .maybeSingle();

const { data: teams } = await db.from("teams").select("id, name, slug");
const bySlug = new Map(teams.map((t) => [t.slug, t]));
const byId = new Map(teams.map((t) => [t.id, t]));

const absent = TABS.map(([slug]) => slug).filter((slug) => !bySlug.has(slug));
if (absent.length > 0) {
  console.error(`No club with slug: ${absent.join(", ")}`);
  process.exit(1);
}

const today = new Date().toISOString().slice(0, 10);

/**
 * Three goes at anything that crosses the network.
 *
 * 338 names is 338 round trips to Supabase and twelve to Google, and a single
 * `ENOTFOUND` halfway through is enough to kill a run — which is exactly what
 * happened on the first one. Retrying is cheaper than working out afterwards
 * which club got as far as which player.
 */
async function attempt(what, tries = 3) {
  for (let go = 1; ; go++) {
    try {
      return await what();
    } catch (problem) {
      if (go >= tries) throw problem;
      await new Promise((wake) => setTimeout(wake, go * 750));
    }
  }
}

console.log(
  `Season ${season.number}, Gameweek ${currentWeek?.number ?? "—"}${dry ? " (dry run — nothing is written)" : ""}\n`,
);

const uncertain = [];
let created = 0;
let moved = 0;
let matched = 0;
let unchanged = 0;
let demoDropped = 0;
let failures = 0;

for (const [slug, gid] of TABS) {
  const team = bySlug.get(slug);

  let rows;
  try {
    rows = await attempt(async () => {
      const response = await fetch(SHEET + gid);
      if (!response.ok) throw new Error(`sheet said ${response.status}`);
      return parseCsv(await response.text()).slice(1);
    });
  } catch (problem) {
    console.log(`${team.name.padEnd(24)} FAILED — ${problem.message}`);
    failures += 1;
    continue;
  }

  const squad = rows
    .map((r) => ({
      name: (r[0] ?? "").trim(),
      position: (r[1] ?? "").trim().toUpperCase(),
    }))
    .filter((p) => p.name);

  const tally = { created: 0, moved: 0, matched: 0, unchanged: 0, unsure: 0 };

  for (const line of squad) {
    const position = POSITIONS[line.position];
    if (!position) {
      uncertain.push(
        `${team.name}: ${line.name} — position "${line.position}" is not one of GK/DEF/MID/FWD`,
      );
      tally.unsure += 1;
      continue;
    }

    const term = ALIASES[line.name] ?? line.name;

    try {
      const { data: found, error } = await attempt(() =>
        db.rpc("find_players", { term, limit_to: 5 }),
      );
      if (error) throw new Error(error.message);

      const hits = found ?? [];
      const exact = hits.filter((p) => p.score >= 1);

      /*
        More than one exact match cannot happen — `search_key` is unique — so
        this is one row or none. Anything below 1 is a resemblance, and a
        resemblance is a question for a person: "Rodri" and "Rodrygo" score
        well against each other and are not the same footballer.
      */
      if (exact.length > 1) {
        uncertain.push(
          `${team.name}: ${line.name} — ${exact.length} exact matches, which should be impossible`,
        );
        tally.unsure += 1;
        continue;
      }

      let playerId = exact[0]?.id ?? null;
      let name = exact[0]?.name ?? term;
      let from = exact[0] ? byId.get(exact[0].team_id) : null;
      let outcome = "created";

      if (!playerId) {
        const near = hits.filter((p) => p.score >= 0.5);
        if (near.length > 0) {
          uncertain.push(
            `${team.name}: ${line.name} — new, but close to ${near
              .slice(0, 3)
              .map((p) => `${p.name} (${p.score.toFixed(2)})`)
              .join(", ")}`,
          );
        }

        if (dry) {
          tally.created += 1;
          created += 1;
          continue;
        }

        const { data: made, error: makeError } = await db
          .from("players")
          .insert({ team_id: team.id, name: term, position })
          .select("id, name")
          .single();
        if (makeError) throw new Error(makeError.message);
        playerId = made.id;
        name = made.name;
        outcome = "created";
      } else if (from?.id === team.id) {
        outcome = "matched";
      } else {
        outcome = "moved";
      }

      if (dry) {
        tally[outcome] += 1;
        if (outcome === "matched") matched += 1;
        else moved += 1;
        continue;
      }

      /*
        Leaving before joining, so the season never shows one player at two
        clubs — and the open-membership index would refuse the second anyway.
      */
      if (from && from.id !== team.id) {
        /*
          The verb comes first and the filters hang off it — `from(x).eq(...)`
          has no `.eq` at all, which is how the first run created 250 players
          and moved none of them.
        */
        const rosters = db.from("roster_memberships");
        const leaving = dropDemo
          ? rosters.delete()
          : rosters.update({ left_on: today, left_gameweek_id: currentWeek?.id ?? null });

        const { error: leaveError } = await leaving
          .eq("season_id", season.id)
          .eq("team_id", from.id)
          .eq("player_id", playerId)
          .is("left_on", null);
        if (leaveError) throw new Error(`leaving ${from.name}: ${leaveError.message}`);
        if (dropDemo) demoDropped += 1;
      }

      const { error: moveError } = await db
        .from("players")
        .update({ team_id: team.id, position })
        .eq("id", playerId);
      if (moveError) throw new Error(moveError.message);

      const { data: open } = await db
        .from("roster_memberships")
        .select("id")
        .eq("season_id", season.id)
        .eq("team_id", team.id)
        .eq("player_id", playerId)
        .is("left_on", null)
        .maybeSingle();

      if (open) {
        // Already in this club with an open membership: a re-run, not a move.
        tally.unchanged += 1;
        unchanged += 1;
        continue;
      }

      const { error: joinError } = await db.from("roster_memberships").insert({
        season_id: season.id,
        team_id: team.id,
        player_id: playerId,
        name,
        position,
        joined_gameweek_id: currentWeek?.id ?? null,
      });
      if (joinError) throw new Error(joinError.message);

      // Counted here, where it is finally true.
      tally[outcome] += 1;
      if (outcome === "created") created += 1;
      else if (outcome === "moved") moved += 1;
      else matched += 1;
    } catch (problem) {
      failures += 1;
      uncertain.push(`${team.name}: ${line.name} — FAILED: ${problem.message}`);
    }
  }

  const parts = [
    `${squad.length} in the sheet`,
    tally.created ? `${tally.created} new` : null,
    tally.moved ? `${tally.moved} moved` : null,
    tally.matched ? `${tally.matched} already here` : null,
    tally.unchanged ? `${tally.unchanged} unchanged` : null,
    tally.unsure ? `${tally.unsure} SKIPPED` : null,
  ].filter(Boolean);
  console.log(`${team.name.padEnd(24)} ${parts.join(", ")}`);
}

if (uncertain.length > 0) {
  console.log(`\n${uncertain.length} worth a look:`);
  for (const note of uncertain) console.log("  ", note);
}

console.log(
  `\n${created} created, ${moved} moved, ${matched + unchanged} already in place` +
    (dropDemo ? `, ${demoDropped} demo memberships deleted` : "") +
    (failures > 0 ? `, ${failures} FAILED.` : "."),
);
process.exit(failures === 0 ? 0 : 1);

#!/usr/bin/env node
/**
 * Brings VFA Seasons 1–7 out of `legacy-data/` and into this database.
 *
 * Reads the **dump**, not the old project — so it still works after that
 * project is deleted, and re-running it cannot depend on a server that may no
 * longer answer. Run `legacy-dump.mjs` first; this refuses to start without it.
 *
 * The plan, the mapping and the reasoning behind every choice here are in
 * docs/archive-import.md §10–11. In short:
 *
 *   seasons      → Season 01…07, completed and locked, no dates (there are none)
 *   teams        → 24 clubs, active
 *   tournaments  → competitions; VPL gets a league stage and a real table,
 *                  the cups get a knockout stage and honestly no table
 *   matches      → played, carrying their original created_at so the archive
 *                  reads in the order it was entered
 *   hall_of_fame → champion and runner-up
 *
 * Nothing is written without `--commit`.
 *
 *   node scripts/legacy-import.mjs                  # dry run, all seasons
 *   node scripts/legacy-import.mjs --season 4       # dry run, one season
 *   node scripts/legacy-import.mjs --commit
 *   node scripts/legacy-import.mjs --undo --season 4 --commit
 */

import { createClient } from "@supabase/supabase-js";
import { readFileSync, existsSync } from "node:fs";
import { loadEnv, requireEnv, assertSafeTarget } from "./lib/env.mjs";
import { slugify } from "./lib/slug.mjs";

loadEnv();
assertSafeTarget({ optIn: ["--commit"] });

const { NEXT_PUBLIC_SUPABASE_URL, SUPABASE_SECRET_KEY } = requireEnv(
  "NEXT_PUBLIC_SUPABASE_URL",
  "SUPABASE_SECRET_KEY",
);

const flag = (name) => process.argv.includes(`--${name}`);
const value = (name, fallback = null) => {
  const at = process.argv.indexOf(`--${name}`);
  return at === -1 ? fallback : process.argv[at + 1];
};

const commit = flag("commit");
const undo = flag("undo");
const onlySeason = value("season") ? Number(value("season")) : null;
const dir = value("dir", "legacy-data");

if (!existsSync(`${dir}/matches.json`)) {
  console.error(
    `\nNo dump at ${dir}/. Run \`npm run legacy:dump\` first — this reads the\n` +
      `files, not the old project, so the import survives that project going away.\n`,
  );
  process.exit(1);
}

const read = (name) => JSON.parse(readFileSync(`${dir}/${name}.json`, "utf8"));

const legacy = {
  seasons: read("seasons"),
  tournaments: read("tournaments"),
  teams: read("teams"),
  matches: read("matches"),
  honours: read("hall_of_fame"),
};

/**
 * The service key, which is what gets past the season lock.
 *
 * A closed season refuses writes — that is the point of closing one — and the
 * trigger exempts the service role. Same door `season-close-check` uses to
 * assert the lock works at all.
 */
const db = createClient(NEXT_PUBLIC_SUPABASE_URL, SUPABASE_SECRET_KEY, {
  auth: { persistSession: false },
});

/** Old tournament names → this project's four codes. */
const CODES = {
  "VFA Premier League": "VPL",
  "VFA Champions League": "VCL",
  "VFA Crown Cup": "VCC",
  "VFA Super Shield": "VSS",
};

/**
 * How each competition is shaped when it comes in.
 *
 * The Champions League is the judgement call. It had a group phase and a
 * knockout phase and nothing records which match was which, so one table over
 * all of them would add group and knockout results together and call it a
 * standings table — wrong in a way nobody could see. A knockout stage produces
 * no table at all, which the engine enforces itself.
 */
const SHAPE = {
  VPL: { format: "round_robin", stage: { name: "League Stage", type: "league" } },
  VCL: { format: "swiss_ko", stage: { name: "Champions League", type: "knockout" } },
  VCC: { format: "knockout", stage: { name: "Crown Cup", type: "knockout" } },
  VSS: { format: "knockout", stage: { name: "Super Shield", type: "knockout" } },
};

const NAMES = {
  VPL: "VFA Premier League",
  VCL: "VFA Champions League",
  VCC: "VFA Crown Cup",
  VSS: "VFA Super Shield",
};

/** "Season 6" → 6. */
const seasonNumber = (name) => Number(String(name).replace(/\D+/g, ""));

/** 6 → "Season 06", to sit beside the existing "Season 09". */
const seasonName = (n) => `Season ${String(n).padStart(2, "0")}`;
const seasonSlug = (n) => `season-${String(n).padStart(2, "0")}`;

/**
 * A three-letter code for a club, unique across the import.
 *
 * `short_name` is required and the old project has none, so it is derived the
 * way football does it: the club's own word, not its suffix. "Manchester City"
 * is MCI and "FC Barcelona" is BAR, so "The Destroyers FC" should be DES
 * rather than TDF.
 *
 * These are guesses and meant to be edited — the admin panel can change any of
 * them in a moment, and none of them is used as a key.
 */
const NOISE = new Set(["fc", "cf", "sc", "ac", "the", "team", "club"]);

function shortName(name, taken) {
  const words = name
    .replace(/[^A-Za-z0-9 ]/g, " ")
    .trim()
    .split(/\s+/)
    .filter(Boolean);

  // The first word that is the club's name rather than a football suffix.
  const significant = words.filter((w) => !NOISE.has(w.toLowerCase()));
  const head = significant[0] ?? words[0] ?? "CLB";

  const candidates = [
    head.slice(0, 3),
    // Then the initials of the significant words — "VAR Team" is already VAR,
    // but "Star Vipers CF" can fall back to SVI if STA is taken.
    significant.length > 1
      ? head[0] + (significant[1].slice(0, 2) ?? "")
      : null,
    // A one-word club whose first three letters are taken: drop the vowels,
    // which is how Chaos becomes CHS. This has to come before the initials,
    // or a single-word club takes "C" and gets padded to CXX.
    head[0] + head.slice(1).replace(/[aeiou]/gi, "").slice(0, 2),
    head.slice(0, 2) + (significant[1]?.[0] ?? ""),
    significant.map((w) => w[0]).join(""),
  ].filter((candidate) => candidate && candidate.length >= 2);

  for (const candidate of candidates) {
    const code = candidate.toUpperCase().padEnd(3, "X").slice(0, 3);
    if (!taken.has(code)) {
      taken.add(code);
      return code;
    }
  }

  // Everything obvious is taken; number it rather than invent something worse.
  const base = head.slice(0, 2).toUpperCase();
  for (let i = 2; i < 10; i++) {
    const code = `${base}${i}`;
    if (!taken.has(code)) {
      taken.add(code);
      return code;
    }
  }
  throw new Error(`could not find a short name for ${name}`);
}

const plan = [];
const note = (line) => plan.push(line);

/** Every write goes through here, so a dry run is genuinely dry. */
async function write(label, run) {
  note(label);
  if (!commit) return null;
  const { data, error } = await run();
  if (error) throw new Error(`${label} — ${error.message}`);
  return data;
}

// ── what is already here ────────────────────────────────────────────────────

const [{ data: existingTeams }, { data: existingSeasons }] = await Promise.all([
  db.from("teams").select("id, name, slug"),
  db.from("seasons").select("id, number, name"),
]);

const teamByName = new Map((existingTeams ?? []).map((t) => [t.name.toLowerCase(), t]));
const seasonByNumber = new Map((existingSeasons ?? []).map((s) => [s.number, s]));

const wanted = legacy.seasons
  .map((s) => ({ ...s, number: seasonNumber(s.name) }))
  .filter((s) => (onlySeason ? s.number === onlySeason : true))
  .sort((a, b) => a.number - b.number);

if (wanted.length === 0) {
  console.error(`No season ${onlySeason} in the dump.`);
  process.exit(1);
}

console.log(
  `\n${undo ? "UNDO" : "IMPORT"} — ${commit ? "COMMITTING" : "dry run, nothing will be written"}`,
);
console.log(`Seasons: ${wanted.map((s) => s.number).join(", ")}\n`);

// ── undo ────────────────────────────────────────────────────────────────────

if (undo) {
  if (!onlySeason) {
    console.error("--undo needs --season N. Removing everything at once is not offered.");
    process.exit(1);
  }
  const season = seasonByNumber.get(onlySeason);
  if (!season) {
    console.log(`Season ${onlySeason} is not in this database. Nothing to undo.`);
    process.exit(0);
  }

  // Competitions cascade to stages, matches, standings and awards, so the
  // season row is the only thing that has to be named.
  await write(`delete season ${season.name} and everything under it`, () =>
    db.from("seasons").delete().eq("id", season.id),
  );

  console.log(plan.join("\n"));
  console.log(
    commit
      ? `\nRemoved. Clubs are left alone — they are shared, and may be in other seasons.`
      : `\nDry run. Add --commit to remove it.`,
  );
  process.exit(0);
}

// ── clubs ───────────────────────────────────────────────────────────────────

const takenShort = new Set((existingTeams ?? []).map((t) => t.short_name).filter(Boolean));
const teamIdByLegacy = new Map();
let clubsCreated = 0;

for (const club of legacy.teams) {
  const existing = teamByName.get(club.name.toLowerCase());
  if (existing) {
    teamIdByLegacy.set(club.id, existing.id);
    continue;
  }

  const row = {
    name: club.name,
    short_name: shortName(club.name, takenShort),
    slug: slugify(club.name),
    status: "active",
  };

  const created = await write(`club  + ${club.name} (${row.short_name})`, () =>
    db.from("teams").insert(row).select("id").single(),
  );
  clubsCreated++;
  if (created) teamIdByLegacy.set(club.id, created.id);
}

// ── seasons ─────────────────────────────────────────────────────────────────

for (const season of wanted) {
  const number = season.number;
  const matches = legacy.matches.filter((m) => m.season_id === season.id);
  const honours = legacy.honours.filter((h) => h.season_id === season.id);

  if (seasonByNumber.has(number)) {
    note(`season  = ${seasonName(number)} already here — skipped`);
    continue;
  }

  note(`\nseason  + ${seasonName(number)}  (${matches.length} matches, ${honours.length} honours)`);

  const seasonRow = await write(`  season row, completed and locked`, () =>
    db
      .from("seasons")
      .insert({
        number,
        name: seasonName(number),
        slug: seasonSlug(number),
        status: "completed",
        closed_at: new Date().toISOString(),
        // No dates: the only timestamps in the old project are when rows were
        // typed into it, not when the season was played.
        started_on: null,
        ended_on: null,
      })
      .select("id")
      .single(),
  );

  // Every tournament with a match or a title that season.
  const tournamentIds = new Set([
    ...matches.map((m) => m.tournament_id),
    ...honours.map((h) => h.tournament_id),
  ]);

  for (const tournamentId of tournamentIds) {
    const tournament = legacy.tournaments.find((t) => t.id === tournamentId);
    const code = CODES[tournament?.name ?? ""];
    if (!code) {
      note(`  ! unknown tournament "${tournament?.name}" — skipped`);
      continue;
    }

    const shape = SHAPE[code];
    const theseMatches = matches.filter((m) => m.tournament_id === tournamentId);

    note(
      `  competition + ${code} — ${theseMatches.length} matches, ` +
        `${shape.stage.type} stage${shape.stage.type === "league" ? " (table)" : " (no table)"}`,
    );

    const competition = await write(`    competition row`, () =>
      db
        .from("competitions")
        .insert({
          season_id: seasonRow?.id,
          code,
          name: NAMES[code],
          slug: slugify(NAMES[code]),
          format: shape.format,
          status: "completed",
        })
        .select("id")
        .single(),
    );

    const stage = await write(`    stage "${shape.stage.name}"`, () =>
      db
        .from("stages")
        .insert({
          competition_id: competition?.id,
          name: shape.stage.name,
          type: shape.stage.type,
          order: 1,
        })
        .select("id")
        .single(),
    );

    // Participants: whoever actually played in it.
    const played = new Set();
    for (const m of theseMatches) {
      played.add(m.home_team_id);
      played.add(m.away_team_id);
    }
    if (played.size > 0) {
      note(`    ${played.size} participating clubs`);
      await write(`    competition_teams`, () =>
        db.from("competition_teams").insert(
          [...played].map((legacyTeamId) => ({
            competition_id: competition?.id,
            team_id: teamIdByLegacy.get(legacyTeamId),
          })),
        ),
      );
    }

    if (theseMatches.length > 0) {
      note(`    ${theseMatches.length} matches`);
      // In old id order, and carrying created_at — the display order falls
      // through to write order, so this reproduces the original sequence.
      const ordered = [...theseMatches].sort((a, b) => a.id - b.id);
      await write(`    match rows`, () =>
        db.from("matches").insert(
          ordered.map((m) => ({
            competition_id: competition?.id,
            stage_id: stage?.id,
            home_team_id: teamIdByLegacy.get(m.home_team_id),
            away_team_id: teamIdByLegacy.get(m.away_team_id),
            home_score: m.home_goals,
            away_score: m.away_goals,
            status: "played",
            created_at: m.created_at,
          })),
        ),
      );
    }

    // Honours, with the club's name as text — the way a season close writes it.
    for (const honour of honours.filter((h) => h.tournament_id === tournamentId)) {
      for (const [kind, legacyTeamId] of [
        ["champion", honour.champion_id],
        ["runner_up", honour.runner_up_id],
      ]) {
        if (!legacyTeamId) continue;
        const club = legacy.teams.find((t) => t.id === legacyTeamId);
        note(`    ${kind.padEnd(9)} ${club?.name ?? "?"}`);
        await write(`    award row`, () =>
          db.from("season_awards").insert({
            season_id: seasonRow?.id,
            competition_id: competition?.id,
            kind,
            team_id: teamIdByLegacy.get(legacyTeamId),
            subject_name: club?.name ?? "Unknown club",
          }),
        );
      }
    }
  }
}

console.log(plan.join("\n"));

console.log(
  `\n${clubsCreated} clubs, ${wanted.length} seasons.\n` +
    (commit
      ? `Written. Check /seasons and /honours.`
      : `Dry run — nothing was written. Add --commit to do it.`),
);

/*
  The cache does not know this happened.

  Every public read is cached and tagged, and the tags are expired by the admin
  actions. Writing straight to the database — which is the only way past the
  season lock — goes around all of that, so the site keeps serving what it
  cached before the import. It is not a stale row; it is a stale page.

  The honest fix is to say so rather than to leave someone refreshing and
  wondering. Restarting the server clears it in development, and in production
  the tags expire on their own within the hour.
*/
if (commit) {
  console.log(
    `\nOne more thing: the public pages are cached and this wrote around them.\n` +
      `  · in development — restart the dev server\n` +
      `  · in production  — the tags expire within the hour on their own,\n` +
      `                     or touch any season in the admin panel to expire them now`,
  );
}

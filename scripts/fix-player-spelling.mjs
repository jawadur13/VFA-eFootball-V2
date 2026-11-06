/**
 * Two names we spell wrong.
 *
 * Both surfaced while reading Season 8's goal data, where the league's own
 * sheet writes them the other way — and in both cases the league is right:
 *
 *   Yarnick Carrasco  →  Yannick Carrasco
 *   Robert Carlos     →  Roberto Carlos
 *
 * `players.name` and the copy `roster_memberships` keeps of it, which is a
 * snapshot of the squad as it was and would otherwise carry the old spelling
 * into the archive for ever.
 *
 * `players.search_key` is generated from the name and is unique across the
 * table, so a rename can collide with a real namesake. Checked before writing
 * rather than discovered by a failed statement.
 *
 *   node scripts/fix-player-spelling.mjs --dry
 *   node scripts/fix-player-spelling.mjs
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

const FIXES = [
  { from: "Yarnick Carrasco", to: "Yannick Carrasco" },
  { from: "Robert Carlos", to: "Roberto Carlos" },
];

/** The same shape `players.search_key` is generated with. */
const searchKey = (name) =>
  name
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]/g, "");

const { data: players, error } = await db
  .from("players")
  .select("id, name, teams(name)");
if (error) {
  console.error(error.message);
  process.exit(1);
}
const keys = new Map(players.map((p) => [searchKey(p.name), p]));

let done = 0;
let problems = 0;

for (const fix of FIXES) {
  const player = players.find((p) => p.name === fix.from);
  if (!player) {
    const already = players.find((p) => p.name === fix.to);
    console.log(
      already
        ? `  ok     ${fix.to} — already spelt this way`
        : `  SKIP   no player called "${fix.from}"`,
    );
    if (!already) problems += 1;
    continue;
  }

  const clash = keys.get(searchKey(fix.to));
  if (clash && clash.id !== player.id) {
    console.log(
      `  SKIP   ${fix.to} would collide with ${clash.name} — left alone`,
    );
    problems += 1;
    continue;
  }

  if (dry) {
    console.log(
      `  would  ${fix.from} → ${fix.to}  [${player.teams?.name ?? "no club"}]`,
    );
    done += 1;
    continue;
  }

  const { error: nameError } = await db
    .from("players")
    .update({ name: fix.to })
    .eq("id", player.id);
  if (nameError) {
    console.log(`  FAIL   ${fix.from}: ${nameError.message}`);
    problems += 1;
    continue;
  }

  // The squad snapshot keeps its own copy of the name.
  const { error: rosterError } = await db
    .from("roster_memberships")
    .update({ name: fix.to })
    .eq("player_id", player.id);
  if (rosterError) {
    console.log(`  FAIL   ${fix.from} roster: ${rosterError.message}`);
    problems += 1;
    continue;
  }

  console.log(
    `  FIXED  ${fix.from} → ${fix.to}  [${player.teams?.name ?? "no club"}]`,
  );
  done += 1;
}

console.log(
  `\n${done} ${dry ? "would change" : "changed"}, ${problems} left alone.`,
);
process.exit(problems > 0 ? 1 : 0);

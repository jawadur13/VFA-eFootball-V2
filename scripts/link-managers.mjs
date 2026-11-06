/**
 * Put each Season 8 manager back on their club.
 *
 * Found on 29 August: seven of the twelve managers were attached to no club at
 * all. `season-09-managers.mjs` creates the account *and* sets
 * `teams.manager_id`, and `manager-logins.secret.txt` shows it issued
 * credentials for all twelve — so the accounts were made and seven of the links
 * were not. **I do not know why**, and the audit log cannot say: scripts write
 * with the service key, which does not pass through `writeAudit`.
 *
 * What it cost: `/teams` showed "no manager" for seven clubs, and a manager's
 * own page said "Not currently managing a club".
 *
 * The mapping is not invented. It is the table in `docs/season-08-clubs.md`,
 * which came off the old site's Season 8 page, and the five links that *did*
 * survive all agree with it. Matching is on the exact club slug and the exact
 * manager name — anything this cannot resolve is reported and skipped rather
 * than guessed, because attaching the wrong person to a club hands them its
 * squad.
 *
 *   node scripts/link-managers.mjs --dry
 *   node scripts/link-managers.mjs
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

/** `docs/season-08-clubs.md`, club slug to manager name. */
const ROSTER = [
  ["astral-warriors", "Shahriyar Saikot"],
  ["beast-era-fc", "Md Mainul Hasan"],
  ["blaze-dominion-fc", "HM Sanaullah"],
  ["the-hate-central-fc", "Tashil Tazim"],
  ["the-destroyers-fc", "Shahidul Islam Munna"],
  ["dream-fail-team", "Joy Antar Das"],
  ["invincible-gunners", "Mahabubur Rahman Akash"],
  ["mystic-spyder", "Mohammed Asif Khan"],
  ["nr-elite", "RI F AT"],
  ["scarlet-shield-xi", "Shahriar Ayon"],
  ["star-vipers-cf", "Sheikh Sajid"],
  ["wretchedly-terrible-fc", "Jawadur Rafid"],
];

const { data: teams, error: teamError } = await db
  .from("teams")
  .select("id, name, slug, manager_id");
if (teamError) {
  console.error(teamError.message);
  process.exit(1);
}

const { data: managers, error: managerError } = await db
  .from("managers")
  .select("id, name");
if (managerError) {
  console.error(managerError.message);
  process.exit(1);
}

const bySlug = new Map(teams.map((t) => [t.slug, t]));
const byName = new Map(managers.map((m) => [m.name.toLowerCase(), m]));

let linked = 0;
let already = 0;
let problems = 0;

console.log(dry ? "Dry run — nothing is written.\n" : "");

for (const [slug, name] of ROSTER) {
  const team = bySlug.get(slug);
  const manager = byName.get(name.toLowerCase());

  if (!team) {
    console.log(`  SKIP   ${slug} — no club with that slug`);
    problems += 1;
    continue;
  }
  if (!manager) {
    console.log(`  SKIP   ${team.name} — no manager called "${name}"`);
    problems += 1;
    continue;
  }

  if (team.manager_id === manager.id) {
    already += 1;
    console.log(`  ok     ${team.name.padEnd(24)} ${name}`);
    continue;
  }

  if (team.manager_id) {
    /*
      Someone else is on this club. That is a disagreement between the record
      and the database, not a link to overwrite — say so and leave it.
    */
    const holder = managers.find((m) => m.id === team.manager_id);
    console.log(
      `  SKIP   ${team.name} already has ${holder?.name ?? "someone"}, not ${name}`,
    );
    problems += 1;
    continue;
  }

  if (dry) {
    console.log(`  would  ${team.name.padEnd(24)} ${name}`);
    linked += 1;
    continue;
  }

  // `teams.manager_id` is unique, so a manager holding another club has to
  // let go of it first. None do today; this is here so a re-run is safe.
  const { error: release } = await db
    .from("teams")
    .update({ manager_id: null })
    .eq("manager_id", manager.id);
  if (release) {
    console.log(`  FAIL   ${team.name} — release: ${release.message}`);
    problems += 1;
    continue;
  }

  const { error: attach } = await db
    .from("teams")
    .update({ manager_id: manager.id })
    .eq("id", team.id);
  if (attach) {
    console.log(`  FAIL   ${team.name} — attach: ${attach.message}`);
    problems += 1;
    continue;
  }

  linked += 1;
  console.log(`  LINKED ${team.name.padEnd(24)} ${name}`);
}

console.log(
  `\n${already} already right, ${linked} ${dry ? "would be linked" : "linked"}, ${problems} left alone.`,
);
process.exit(problems > 0 ? 1 : 0);

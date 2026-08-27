/**
 * The twelve Season 9 managers, and their logins.
 *
 * Names read off the old site's Season 8 page. A manager in this system cannot
 * exist without an account — `managers.profile_id` is `not null` and reaches
 * `auth.users` — so each one gets a real login. Jawadur asked for placeholder
 * addresses built from the club name and for the passwords to be generated
 * here and handed over afterwards.
 *
 * The domain is `.invalid`, which RFC 2606 reserves precisely so that it can
 * never be delegated: these addresses are guaranteed to reach nobody, by
 * design. That is the point of a placeholder, and it is also the catch —
 * **nobody can reset their own password from one**, so the list this script
 * prints is the only copy. Replace them with real addresses before the
 * managers start signing in.
 *
 * Safe to re-run. A club that already has a manager is left alone, and an
 * email that already has an account is reused rather than duplicated, so a
 * half-finished run can simply be run again.
 *
 *   node scripts/season-09-managers.mjs [--dry]
 *
 * Passwords are written to `manager-logins.secret.txt` in the project root,
 * which is gitignored. Move it somewhere safe and delete it.
 */
import { randomInt } from "node:crypto";
import { writeFileSync } from "node:fs";
import { createClient } from "@supabase/supabase-js";
import { loadEnv, requireEnv } from "./lib/env.mjs";

loadEnv();
const { NEXT_PUBLIC_SUPABASE_URL, SUPABASE_SECRET_KEY } = requireEnv(
  "NEXT_PUBLIC_SUPABASE_URL",
  "SUPABASE_SECRET_KEY",
);

const db = createClient(NEXT_PUBLIC_SUPABASE_URL, SUPABASE_SECRET_KEY, {
  auth: { autoRefreshToken: false, persistSession: false },
});

const DOMAIN = "vfa.invalid";
const dry = process.argv.includes("--dry");

/**
 * Club slug → the manager who runs it, from the Season 8 page.
 *
 * Two of these clubs were renamed by migration 0019, so the slugs here are the
 * new ones: `beast-era-fc` and `scarlet-shield-xi`.
 */
const MANAGERS = [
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

  /*
    Manchester City is one of Season 09's eight placeholder clubs. Jawadur was
    attached to it by the demo data and belongs on Wretchedly Terrible FC, so
    he moves and this stands in behind him.

    Named "Demo Manager" rather than given a plausible one: it appears on a
    public page, and an invented person with a real-looking name is the sort of
    thing that gets mistaken for a record later. It goes when the rest of the
    demo data goes (docs/next.md §1.2).
  */
  ["manchester-city", "Demo Manager"],
];

/**
 * A password worth typing once.
 *
 * No 0/O and no 1/l/I, because these get read off a screen and typed into a
 * phone. 14 characters from a 58-character alphabet is far more than this
 * needs to be, and costs nothing.
 */
const ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789";
const password = () =>
  Array.from({ length: 14 }, () => ALPHABET[randomInt(ALPHABET.length)]).join("");

// ---------------------------------------------------------------------------

const slugs = MANAGERS.map(([slug]) => slug);

const { data: teams, error: teamsError } = await db
  .from("teams")
  .select("id, name, slug, manager_id")
  .in("slug", slugs);
if (teamsError) {
  console.error(teamsError.message);
  process.exit(1);
}

const missing = slugs.filter((slug) => !teams.some((t) => t.slug === slug));
if (missing.length > 0) {
  console.error(`No club with slug: ${missing.join(", ")}`);
  console.error("Has migration 0019 been applied?");
  process.exit(1);
}

const { data: existingManagers } = await db
  .from("managers")
  .select("id, name, profile_id");
const byName = new Map((existingManagers ?? []).map((m) => [m.name.toLowerCase(), m]));

// One page is plenty for a league of this size, and duplicating an account
// because a lookup was skipped is the one thing this script must not do.
const { data: userPage } = await db.auth.admin.listUsers({ page: 1, perPage: 1000 });
const byEmail = new Map(
  (userPage?.users ?? []).map((u) => [(u.email ?? "").toLowerCase(), u.id]),
);

console.log(
  `${MANAGERS.length} managers${dry ? " (dry run — nothing is written)" : ""}\n`,
);

const credentials = [];
let created = 0;
let moved = 0;
let untouched = 0;
let failures = 0;

for (const [slug, name] of MANAGERS) {
  const team = teams.find((t) => t.slug === slug);
  const email = `${slug}@${DOMAIN}`;
  const label = `${name.padEnd(24)} ${team.name.padEnd(24)}`;

  try {
    const already = byName.get(name.toLowerCase());

    /*
      Someone with this name is already a manager. That is Jawadur, and the
      only thing he needs is his club changed — creating a second row for one
      person is exactly the duplicate the player identity work exists to
      prevent, and it would be worse here because a manager carries a login.
    */
    if (already) {
      if (team.manager_id === already.id) {
        console.log(`${label} already in charge`);
        untouched += 1;
        continue;
      }

      /*
        The club they are leaving is one of the clubs in this list — Jawadur is
        on Manchester City, which is next but one — so `teams` has to be kept
        in step as we go. Without this, the club he vacates still looks taken
        when its own turn comes round and its manager is silently skipped.
      */
      const vacated = teams.find((t) => t.manager_id === already.id);
      if (vacated) vacated.manager_id = null;
      team.manager_id = already.id;

      if (dry) {
        console.log(
          `${label} would move here${vacated ? `, leaving ${vacated.name}` : ""}`,
        );
        moved += 1;
        continue;
      }

      // `teams.manager_id` is unique, so release the old club before claiming
      // the new one — otherwise the second update collides with the first.
      const { error: detach } = await db
        .from("teams")
        .update({ manager_id: null })
        .eq("manager_id", already.id);
      if (detach) throw new Error(`release: ${detach.message}`);

      const { error: attach } = await db
        .from("teams")
        .update({ manager_id: already.id })
        .eq("id", team.id);
      if (attach) throw new Error(`attach: ${attach.message}`);

      console.log(`${label} moved${vacated ? `, leaving ${vacated.name}` : ""}`);
      moved += 1;
      continue;
    }

    if (team.manager_id) {
      console.log(`${label} club already has a different manager — skipped`);
      untouched += 1;
      continue;
    }

    if (dry) {
      console.log(`${label} ${email}`);
      created += 1;
      continue;
    }

    const secret = password();
    let userId = byEmail.get(email);

    if (!userId) {
      const { data: account, error: authError } = await db.auth.admin.createUser({
        email,
        password: secret,
        email_confirm: true,
      });
      if (authError || !account.user) {
        throw new Error(`login: ${authError?.message ?? "no user returned"}`);
      }
      userId = account.user.id;
    } else {
      // Left over from a half-finished run. Reset it so the printed password
      // is the one that actually works.
      const { error: reset } = await db.auth.admin.updateUserById(userId, {
        password: secret,
      });
      if (reset) throw new Error(`password: ${reset.message}`);
    }

    const { error: profileError } = await db
      .from("profiles")
      .upsert({ id: userId, role: "manager", display_name: name });
    if (profileError) throw new Error(`profile: ${profileError.message}`);

    const { data: manager, error: managerError } = await db
      .from("managers")
      .upsert({ profile_id: userId, name }, { onConflict: "profile_id" })
      .select("id")
      .single();
    if (managerError || !manager) {
      throw new Error(`manager: ${managerError?.message ?? "no row returned"}`);
    }

    const { error: linkError } = await db
      .from("teams")
      .update({ manager_id: manager.id })
      .eq("id", team.id);
    if (linkError) throw new Error(`attach: ${linkError.message}`);

    credentials.push({ name, club: team.name, email, password: secret });
    console.log(`${label} ${email}`);
    created += 1;
  } catch (problem) {
    failures += 1;
    console.log(`${label} FAILED — ${problem.message}`);
  }
}

if (credentials.length > 0) {
  const width = Math.max(...credentials.map((c) => c.name.length));
  const lines = [
    "VFA manager logins",
    "",
    "Placeholder addresses on a reserved domain that can never receive mail, so",
    "nobody can reset their own password from one. This file is the only copy.",
    "Move it somewhere safe and delete it.",
    "",
    ...credentials.map(
      (c) =>
        `${c.name.padEnd(width)}  ${c.club}\n${" ".repeat(width)}  ${c.email}\n${" ".repeat(width)}  ${c.password}\n`,
    ),
  ];
  writeFileSync("manager-logins.secret.txt", lines.join("\n"), "utf8");
  console.log("\nPasswords written to manager-logins.secret.txt (gitignored).");
}

console.log(
  `\n${created} created, ${moved} moved, ${untouched} left alone` +
    (failures > 0 ? `, ${failures} FAILED` : "."),
);
process.exit(failures === 0 ? 0 : 1);

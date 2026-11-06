/**
 * The twelve Season 9 managers, and their logins.
 *
 * Names read off the old site's Season 8 page. A manager in this system cannot
 * exist without an account — `managers.profile_id` is `not null` and reaches
 * `auth.users` — so each one gets a real login, at `<club-slug>@<domain>`.
 *
 * Run it and every manager in the list below ends in a known state: the right
 * address, a fresh password, and their club attached. That is deliberate — it
 * is the only way to hand over a complete list, since an existing password
 * cannot be read back, only replaced. So **every run invalidates the passwords
 * from the run before it**, and the list it writes is the only copy of the new
 * ones.
 *
 * The domain is not defaulted. These are real credentials on a real domain,
 * and getting it wrong means creating accounts whose password-reset mail
 * arrives at someone else's mail server.
 *
 *   node scripts/season-09-managers.mjs --domain vfa-efootball.pro.bd [--dry]
 *
 * Passwords are written to `manager-logins.secret.txt` in the project root,
 * which is gitignored. Move it somewhere safe and delete it.
 */
import { randomInt } from "node:crypto";
import { writeFileSync } from "node:fs";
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
// `indexOf` returns -1 when the flag is absent, and argv[0] is the node binary
// — which has a dot in it and would sail through the check below.
const flag = process.argv.indexOf("--domain");
const DOMAIN = flag === -1 ? "" : process.argv[flag + 1];

if (!DOMAIN || DOMAIN.startsWith("--") || !DOMAIN.includes(".")) {
  console.error("Which domain? e.g. --domain vfa-efootball.pro.bd");
  console.error("Not defaulted on purpose: the wrong one sends password resets");
  console.error("to a mail server somebody else controls.");
  process.exit(1);
}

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
 * phone. 14 characters from a 57-character alphabet is far more than this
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

const absent = slugs.filter((slug) => !teams.some((t) => t.slug === slug));
if (absent.length > 0) {
  console.error(`No club with slug: ${absent.join(", ")}`);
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
const emailOf = new Map(
  (userPage?.users ?? []).map((u) => [u.id, (u.email ?? "").toLowerCase()]),
);
const idOf = new Map(
  (userPage?.users ?? []).map((u) => [(u.email ?? "").toLowerCase(), u.id]),
);

console.log(
  `${MANAGERS.length} managers at @${DOMAIN}${dry ? " (dry run — nothing is written)" : ""}\n`,
);

const credentials = [];
let failures = 0;

for (const [slug, name] of MANAGERS) {
  const team = teams.find((t) => t.slug === slug);
  const email = `${slug}@${DOMAIN}`.toLowerCase();
  const label = `${name.padEnd(24)} ${team.name.padEnd(24)}`;
  const notes = [];

  try {
    /*
      Everyone goes down the same path, whether or not they are already here.
      An existing manager keeps their id and their history and has their
      address, password and club brought into line — which is what Jawadur
      needs, and creating a second row for one person is exactly the duplicate
      the player identity work exists to prevent.
    */
    let manager = byName.get(name.toLowerCase());
    let userId = manager?.profile_id ?? idOf.get(email);
    const secret = password();

    if (!userId) notes.push("new login");
    else if (emailOf.get(userId) !== email) {
      notes.push(`was ${emailOf.get(userId) || "unknown"}`);
    }

    if (dry) {
      const vacated = teams.find((t) => t.manager_id === manager?.id && t.id !== team.id);
      if (vacated) {
        vacated.manager_id = null;
        notes.push(`leaves ${vacated.name}`);
      }
      if (manager) team.manager_id = manager.id;
      console.log(`${label} ${email.padEnd(38)} ${notes.join(", ")}`);
      credentials.push({ name, club: team.name, email, password: "(dry run)" });
      continue;
    }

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
      // `email_confirm` again because changing an address otherwise leaves the
      // account waiting on a confirmation link that will never be clicked.
      const { error: reset } = await db.auth.admin.updateUserById(userId, {
        email,
        password: secret,
        email_confirm: true,
      });
      if (reset) throw new Error(`login: ${reset.message}`);
    }
    emailOf.set(userId, email);
    idOf.set(email, userId);

    const { error: profileError } = await db
      .from("profiles")
      .upsert({ id: userId, role: "manager", display_name: name });
    if (profileError) throw new Error(`profile: ${profileError.message}`);

    if (!manager) {
      const { data: row, error: managerError } = await db
        .from("managers")
        .upsert({ profile_id: userId, name }, { onConflict: "profile_id" })
        .select("id, name, profile_id")
        .single();
      if (managerError || !row) {
        throw new Error(`manager: ${managerError?.message ?? "no row returned"}`);
      }
      manager = row;
      byName.set(name.toLowerCase(), row);
    }

    if (team.manager_id !== manager.id) {
      /*
        `teams.manager_id` is unique, so the club they are leaving has to be
        released before the new one is claimed. That club may be later in this
        very list — Jawadur is on Manchester City, which is last — so `teams`
        is kept in step as we go, or its own turn would find it still taken.
      */
      const vacated = teams.find((t) => t.manager_id === manager.id);
      if (vacated) {
        const { error: detach } = await db
          .from("teams")
          .update({ manager_id: null })
          .eq("manager_id", manager.id);
        if (detach) throw new Error(`release: ${detach.message}`);
        vacated.manager_id = null;
        notes.push(`left ${vacated.name}`);
      }

      const { error: attach } = await db
        .from("teams")
        .update({ manager_id: manager.id })
        .eq("id", team.id);
      if (attach) throw new Error(`attach: ${attach.message}`);
      team.manager_id = manager.id;
    }

    credentials.push({ name, club: team.name, email, password: secret });
    console.log(`${label} ${email.padEnd(38)} ${notes.join(", ")}`);
  } catch (problem) {
    failures += 1;
    console.log(`${label} FAILED — ${problem.message}`);
  }
}

if (!dry && credentials.length > 0) {
  const width = Math.max(...credentials.map((c) => c.name.length));
  const pad = " ".repeat(width);
  writeFileSync(
    "manager-logins.secret.txt",
    [
      `VFA manager logins — @${DOMAIN}`,
      "",
      "Every run of scripts/season-09-managers.mjs issues new passwords, so this",
      "file replaces any earlier one and is the only copy of what is in it.",
      "Move it somewhere safe and delete it.",
      "",
      ...credentials.map(
        (c) =>
          `${c.name.padEnd(width)}  ${c.club}\n${pad}  ${c.email}\n${pad}  ${c.password}\n`,
      ),
    ].join("\n"),
    "utf8",
  );
  console.log("\nWritten to manager-logins.secret.txt (gitignored).");
}

console.log(
  failures > 0
    ? `\n${credentials.length} done, ${failures} FAILED.`
    : dry
      ? `\nAll ${credentials.length} would go through. Re-run without --dry.`
      : `\nAll ${credentials.length} are in place.`,
);
process.exit(failures === 0 ? 0 : 1);

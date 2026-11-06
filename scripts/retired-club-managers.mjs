/**
 * The managers of the clubs that stopped playing, and their logins.
 *
 * Names supplied by the association in `docs/inactive-club-managers.md`.
 * Seventeen clubs have retired and not one had a manager on record; the twelve
 * still playing all did.
 *
 * A manager in this system cannot exist without an account — `managers.profile_id`
 * is `not null` and reaches `auth.users` — so each gets a real login at
 * `<club-slug>@<domain>`, the same shape the active managers already use. That
 * was the association's choice between three ways of recording an archive-only
 * manager, and it is the one that keeps these people identical to everybody
 * else on `/managers` rather than a second-class kind of record.
 *
 * **One shared password**, at the association's instruction, printed once to
 * `retired-manager-logins.secret.txt`. That is weaker than a password each and
 * it is a deliberate trade: nobody is being handed these accounts, no
 * invitation is sent, and the clubs behind them have not played in years. Pass
 * `--password` on a re-run to keep the one already issued; without it every run
 * issues a new one and invalidates the last.
 *
 * The manager rows are created **retired**, matching their clubs. `/managers`
 * lists them with everybody else and marks them as retired; they stay out of
 * the pickers that offer a manager for a club that is still playing.
 *
 * The domain is not defaulted. These are real credentials on a real domain, and
 * getting it wrong means creating accounts whose password-reset mail arrives at
 * someone else's mail server.
 *
 *   node scripts/retired-club-managers.mjs --domain vfa.com --dry
 *   node scripts/retired-club-managers.mjs --domain vfa.com
 *   node scripts/retired-club-managers.mjs --domain vfa.com --password=<the one already issued>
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
  console.error("Which domain? e.g. --domain vfa.com");
  console.error("Not defaulted on purpose: the wrong one sends password resets");
  console.error("to a mail server somebody else controls.");
  process.exit(1);
}

/**
 * Club slug → the manager who ran it.
 *
 * Chatgaiya FC is deliberately absent. The association names Tashil Tazim, who
 * manages The Hate Central FC today — and `teams.manager_id` is unique, so
 * attaching him here would detach him from the club he actually runs. It needs
 * a decision, not a guess, and the other sixteen do not have to wait for it.
 */
const MANAGERS = [
  ["apex-aces", "Shawn Abdullah"],
  ["athletico-madrid", "Natiqul Karim Naeem"],
  ["chaos-fc", "Tahsin"],
  ["dragonstone-fc", "Ainun Ferdaus Nibir"],
  ["dynasty-3176", "Minhazul Alvi"],
  ["fc-narsingdi-blasters", "Towhidul Islam"],
  ["ginger-fc", "Sazzadul Islam"],
  ["lieutenant-fc", "Mahmud Hasan Buiyan"],
  ["lords-fc", "Saidur Seyam"],
  ["matriskx-fc", "Muhammad Rayen"],
  ["playmaker-fc", "Hasibul Islam"],
  ["reybon-xi", "Taif Tanjil Srabon"],
  ["tatakae-fc", "Afzal Hossain Miraz"],
  ["urban-warriors", "Samhan Hossain"],
  ["vampire-fc", "Almas"],
  ["var-team", "Ahmed Reja"],
];

/**
 * A password worth typing once.
 *
 * No 0/O and no 1/l/I, because these get read off a screen and typed into a
 * phone. 14 characters from a 57-character alphabet is far more than this
 * needs to be, and costs nothing.
 */
const ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789";
const generated = () =>
  Array.from({ length: 14 }, () => ALPHABET[randomInt(ALPHABET.length)]).join("");

const given = process.argv.find((a) => a.startsWith("--password="))?.slice(11);
const PASSWORD = given || generated();

// ---------------------------------------------------------------------------

const slugs = MANAGERS.map(([slug]) => slug);

const { data: teams, error: teamsError } = await db
  .from("teams")
  .select("id, name, slug, status, manager_id")
  .in("slug", slugs);
if (teamsError) {
  console.error(teamsError.message);
  process.exit(1);
}

const absent = slugs.filter((slug) => !teams.some((t) => t.slug === slug));
if (absent.length > 0) {
  console.error(`No club with slug: ${absent.join(", ")}`);
  process.exit(1);
}

const { data: existingManagers } = await db.from("managers").select("id, name, profile_id");
const byName = new Map((existingManagers ?? []).map((m) => [m.name.toLowerCase(), m]));

// Every club that currently has a manager, so a name that is already running
// somewhere can be refused rather than quietly moved.
const { data: allTeams } = await db
  .from("teams")
  .select("id, name, manager_id")
  .not("manager_id", "is", null);
const clubOfManager = new Map((allTeams ?? []).map((t) => [t.manager_id, t]));

// One page is plenty for a league of this size, and duplicating an account
// because a lookup was skipped is the one thing this script must not do.
const { data: userPage } = await db.auth.admin.listUsers({ page: 1, perPage: 1000 });
const emailOf = new Map((userPage?.users ?? []).map((u) => [u.id, (u.email ?? "").toLowerCase()]));
const idOf = new Map((userPage?.users ?? []).map((u) => [(u.email ?? "").toLowerCase(), u.id]));

console.log(
  `${MANAGERS.length} retired-club managers at @${DOMAIN}` +
    `${dry ? " (dry run — nothing is written)" : ""}\n`,
);

const credentials = [];
let failures = 0;

for (const [slug, name] of MANAGERS) {
  const team = teams.find((t) => t.slug === slug);
  const email = `${slug}@${DOMAIN}`.toLowerCase();
  const label = `${name.padEnd(22)} ${team.name.padEnd(24)}`;
  const notes = [];

  try {
    let manager = byName.get(name.toLowerCase());

    /*
      A name that already runs a club is not this club's manager arriving — it
      is the same person named twice, and attaching them here would release the
      club they actually run, because `teams.manager_id` is unique. Refuse and
      say so; it is a decision for the association, not for this script.
    */
    const elsewhere = manager && clubOfManager.get(manager.id);
    if (elsewhere && elsewhere.id !== team.id) {
      throw new Error(`already manages ${elsewhere.name} — needs a decision`);
    }

    let userId = manager?.profile_id ?? idOf.get(email);
    if (!userId) notes.push("new login");
    else if (emailOf.get(userId) !== email) notes.push(`was ${emailOf.get(userId) || "unknown"}`);
    if (team.manager_id) notes.push("re-linked");

    if (dry) {
      console.log(`${label} ${email.padEnd(34)} ${notes.join(", ")}`);
      credentials.push({ name, club: team.name, email });
      continue;
    }

    if (!userId) {
      const { data: account, error: authError } = await db.auth.admin.createUser({
        email,
        password: PASSWORD,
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
        password: PASSWORD,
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
        // Retired, like the club. They still appear on /managers, marked.
        .upsert({ profile_id: userId, name, status: "retired" }, { onConflict: "profile_id" })
        .select("id, name, profile_id")
        .single();
      if (managerError || !row) {
        throw new Error(`manager: ${managerError?.message ?? "no row returned"}`);
      }
      manager = row;
      byName.set(name.toLowerCase(), row);
    }

    if (team.manager_id !== manager.id) {
      const { error: attach } = await db
        .from("teams")
        .update({ manager_id: manager.id })
        .eq("id", team.id);
      if (attach) throw new Error(`attach: ${attach.message}`);
      team.manager_id = manager.id;
      clubOfManager.set(manager.id, team);
    }

    credentials.push({ name, club: team.name, email });
    console.log(`${label} ${email.padEnd(34)} ${notes.join(", ")}`);
  } catch (problem) {
    failures += 1;
    console.log(`${label} FAILED — ${problem.message}`);
  }
}

if (!dry && credentials.length > 0) {
  const width = Math.max(...credentials.map((c) => c.name.length));
  writeFileSync(
    "retired-manager-logins.secret.txt",
    [
      `VFA retired-club manager logins — @${DOMAIN}`,
      "",
      `Password, the same for all of them:   ${PASSWORD}`,
      "",
      "Every run without --password issues a new one and invalidates this file.",
      "Move it somewhere safe and delete it.",
      "",
      ...credentials.map((c) => `${c.name.padEnd(width)}  ${c.email}   (${c.club})`),
      "",
    ].join("\n"),
    "utf8",
  );
  console.log(`\nPassword: ${PASSWORD}`);
  console.log("Written to retired-manager-logins.secret.txt (gitignored).");
}

console.log(
  failures > 0
    ? `\n${credentials.length} done, ${failures} FAILED.`
    : dry
      ? `\nAll ${credentials.length} would go through. Re-run without --dry.`
      : `\nAll ${credentials.length} are in place.`,
);
process.exitCode = failures === 0 ? 0 : 1;

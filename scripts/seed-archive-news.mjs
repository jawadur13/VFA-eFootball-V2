/**
 * News for the seasons that are already over.
 *
 * `/news` sits in the top navigation and was empty. Eight seasons of football
 * happened before it existed, and the database remembers all of it — champions,
 * runners-up, the biggest win anyone has managed, the clubs that stopped
 * playing. This turns that into something a reader can move through.
 *
 * **Every sentence is checked against the database.** Nothing is invented,
 * nothing is rounded up, and where the record is missing the article says so
 * rather than filling the gap — Season 2's results did not survive, and there
 * is a piece about that instead of a piece pretending otherwise.
 *
 * **What cannot be written.** No goalscorer was recorded before Season 8, so
 * there is not one player story in the archive: who scored, who was best, who
 * carried a club — none of it exists. Every piece here is about clubs and
 * results. Seasons 3 and 7 also hold far fewer matches than the seasons around
 * them (27 and 62 against Season 6's 209), so nothing here claims to describe
 * a whole season of theirs.
 *
 * **The dates are reconstructed.** Only Season 8 has real ones — 2 June to 4
 * September 2026, from its Gameweeks. The rest are laid out backwards at four
 * and a half months a season with a short break between, so the archive reads
 * in order and an older piece looks its age. They are plausible, not historical,
 * and `SEASON_DAYS` below is the whole of the assumption.
 *
 * Everything is written as a **draft**. Nothing appears on the site until it is
 * published from `/admin/news`.
 *
 *   node scripts/seed-archive-news.mjs --dry
 *   node scripts/seed-archive-news.mjs
 */
import { createClient } from "@supabase/supabase-js";
import { loadEnv, requireEnv } from "./lib/env.mjs";
import { drawCover } from "./lib/news-cover.mjs";

loadEnv();
const { NEXT_PUBLIC_SUPABASE_URL, SUPABASE_SECRET_KEY } = requireEnv(
  "NEXT_PUBLIC_SUPABASE_URL",
  "SUPABASE_SECRET_KEY",
);
const db = createClient(NEXT_PUBLIC_SUPABASE_URL, SUPABASE_SECRET_KEY, {
  auth: { autoRefreshToken: false, persistSession: false },
});

const dry = process.argv.includes("--dry");

// --- the calendar ------------------------------------------------------------
/** Season 8's real first Gameweek, from the database. Everything counts back. */
const SEASON_8_START = "2026-06-02";
/** Four and a half months of football, then a short break. */
const SEASON_DAYS = 135;
const BREAK_DAYS = 10;

const day = 86400000;
const iso = (d) => new Date(d).toISOString().slice(0, 10);

const window = new Map();
{
  let end = new Date(SEASON_8_START).getTime() - BREAK_DAYS * day;
  window.set(8, { start: SEASON_8_START, end: "2026-09-04" });
  for (let n = 7; n >= 1; n--) {
    const start = end - SEASON_DAYS * day;
    window.set(n, { start: iso(start), end: iso(end) });
    end = start - BREAK_DAYS * day;
  }
}

/** A date `part` of the way through a season — 0 is the first day, 1 the last. */
function during(season, part) {
  const w = window.get(season);
  const from = new Date(w.start).getTime();
  const to = new Date(w.end).getTime();
  return iso(from + (to - from) * part);
}

// --- the articles ------------------------------------------------------------
/*
  `at` is how far through its season the piece is dated. An opener sits at the
  start, a title at the end, a record where it happened.

  `badge` picks the competition logo. `crests` names clubs whose badge is drawn
  on the cover — only the twelve still playing have one, so the older clubs
  appear by name alone.
*/
/*
  `at` is how far through its season the piece is dated. An opener sits at the
  start, a title at the end, a record where it happened.

  `badge` picks the competition logo. `crests` names clubs whose badge is drawn
  on the cover — only the twelve still playing have one, so the retired clubs
  appear by name alone.

  Every number below was read out of the database before it was written down.
*/
const ARTICLES = [
  // ---------------------------------------------------------------- Season 1
  {
    season: 1,
    at: 0.04,
    badge: "VPL",
    title: "The first VFA Premier League gets under way",
    excerpt: "Nine clubs, one competition, and the beginning of everything.",
    body: `The VFA Premier League begins today with nine clubs and a single trophy to play for. There is no cup yet, no second competition — one league, played out over the season, and whoever finishes top of it is the first champion this association will have.

Forty matches are scheduled. By the end of them the league will know something it does not know now: who is any good.`,
  },
  {
    season: 1,
    at: 0.55,
    badge: "VPL",
    crests: ["Wretchedly Terrible FC"],
    title: "Wretchedly Terrible FC put twelve past Matriskx FC",
    excerpt: "12–0. Nothing in eight seasons has come close since.",
    body: `Wretchedly Terrible FC beat Matriskx FC **12–0** this week, in what is comfortably the heaviest defeat the league has seen.

It is worth saying plainly how far ahead of everything else this is. Across eight seasons and 778 matches, no other result has been won by more than ten goals. It is the biggest win in VFA history, and nobody has been near it since.`,
  },
  {
    season: 1,
    at: 0.98,
    badge: "VPL",
    title: "FC Narsingdi Blasters are the first VFA champions",
    excerpt: "Chatgaiya FC finish second in the association's first season.",
    body: `**FC Narsingdi Blasters** are champions of the first VFA Premier League. **Chatgaiya FC** finish as runners-up.

Forty matches, 139 goals, nine clubs — a small season by what came later, and the one every other season is measured from. The Blasters' name goes on the honours board first.`,
  },

  // ---------------------------------------------------------------- Season 2
  {
    season: 2,
    at: 0.04,
    badge: "VPL",
    title: "Season 2 begins with a title to defend",
    excerpt: "The Premier League returns for a second season.",
    body: `The Premier League is back for a second season. FC Narsingdi Blasters carry the number one beside their name; everyone else has a year of knowing what this league asks of them.`,
  },
  {
    season: 2,
    at: 0.97,
    badge: "VPL",
    crests: ["Wretchedly Terrible FC", "Blaze Dominion FC"],
    title: "Wretchedly Terrible FC take the title",
    excerpt: "Blaze Dominion FC are runners-up — the first of six times.",
    body: `**Wretchedly Terrible FC** are champions of Season 2. **Blaze Dominion FC** finish second.

It is the only league title Wretchedly Terrible FC have won. For Blaze Dominion it is the first of what becomes a long and painful habit: six runner-up finishes across the seasons that follow, and one trophy to go with them.`,
  },
  {
    season: 2,
    at: 1,
    badge: "VFA",
    title: "A note on Season 2: the results did not survive",
    excerpt: "We know who won it. We do not have a single scoreline.",
    body: `Season 2 has a champion and a runner-up on the honours board and **not one match on record**.

Most seasons in the archive can be read through: the fixtures, the scores, the tables they produced. Season 2 cannot. Whatever the results were kept in did not reach us, and rather than reconstruct them from memory the season is left as it is — a title, a runner-up, and an honest gap.

It happens once more. The Season 3 league is missing in the same way, though the cup that ran alongside it survives in full.

If a record of either turns up, it goes in.`,
  },

  // ---------------------------------------------------------------- Season 3
  {
    season: 3,
    at: 0.04,
    badge: "VCL",
    title: "A second competition: the Champions League arrives",
    excerpt: "Eight clubs, and from this season there is more than one thing to win.",
    body: `The VFA Champions League is played for the first time this season, alongside the Premier League. Eight clubs are entered.

Until now a season had one winner. From here it has more than one, and a club's year can be judged on two counts rather than one.`,
  },
  {
    season: 3,
    at: 0.98,
    badge: "VPL",
    title: "Ginger FC win both trophies",
    excerpt: "The first double in VFA history — the league and the cup in one season.",
    body: `**Ginger FC** have won the Premier League and the Champions League in the same season. **Blaze Dominion FC** finish second in the league; **Lords FC** are runners-up in the cup.

It is the first double anybody has managed, and both of Ginger FC's trophies come from this one season.

The cup is documented in full — twenty-seven matches, all of them on record. The league is not: like Season 2, it comes down to us as a champion and a runner-up with no scorelines behind them.`,
  },

  // ---------------------------------------------------------------- Season 4
  {
    season: 4,
    at: 0.04,
    badge: "VSS",
    title: "Three trophies this season as the Super Shield joins",
    excerpt: "The widest calendar the association has ever had.",
    body: `Season 4 is the widest the calendar has been. Alongside the Premier League and the Champions League — nine clubs in each — the **VFA Super Shield** is contested for the first time.

It has not been played since.`,
  },
  {
    season: 4,
    at: 0.4,
    badge: "VSS",
    crests: ["Astral Warriors", "Blaze Dominion FC"],
    title: "The Super Shield is the shortest competition in VFA history",
    excerpt: "Four clubs, three matches, and it has never been played again.",
    body: `The Super Shield takes **four clubs** — Astral Warriors, Athletico Madrid, Blaze Dominion FC and Wretchedly Terrible FC — and settles itself in **three matches**.

Nothing else in the archive is that small. Season 3's Champions League needed twenty-seven; Season 6's league needed a hundred and fifty-six. The Shield is decided in an afternoon's worth of football, and then never appears on a calendar again.`,
  },
  {
    season: 4,
    at: 0.97,
    badge: "VPL",
    crests: ["Astral Warriors"],
    title: "Astral Warriors win the league and the Super Shield",
    excerpt: "Two of the three trophies, and Athletico Madrid second in both.",
    body: `**Astral Warriors** finish Season 4 with the Premier League and the Super Shield. **Athletico Madrid** are runners-up in both.

It is their first season in the association and it ends with two trophies. A third follows in Season 6, and no other club has managed three.`,
  },
  {
    season: 4,
    at: 0.99,
    badge: "VCL",
    title: "Athletico Madrid take the Champions League",
    excerpt: "Beaten twice by Astral Warriors, and champions in the one that was theirs.",
    body: `**Athletico Madrid** are Champions League winners. **Blaze Dominion FC** finish as runners-up — their third second place in three seasons.

Athletico Madrid end their first season having lost two finals to Astral Warriors and won the one that was theirs.`,
  },

  // ---------------------------------------------------------------- Season 5
  {
    season: 5,
    at: 0.04,
    badge: "VPL",
    title: "Twelve clubs enter Season 5",
    excerpt: "The biggest field yet, and 167 matches to get through.",
    body: `Twelve clubs are entered this season, three more than last. The Super Shield is not played, so it is the Premier League and the Champions League again — but with a wider field, and 167 matches by the time both are settled.`,
  },
  {
    season: 5,
    at: 0.6,
    badge: "VPL",
    crests: ["Wretchedly Terrible FC"],
    title: "Wretchedly Terrible FC 10–1 Lords FC",
    excerpt: "Eleven goals — the most in a match since the league's first season.",
    body: `Wretchedly Terrible FC beat Lords FC **10–1** this week. Eleven goals in a match, and a nine-goal margin.

Wretchedly Terrible FC have now been involved in two of the heaviest wins on record, four seasons apart. The rest of their form does not suggest it: across the archive they have won 50 of 141 and lost 66, which is a losing record with two of the association's great hidings inside it.`,
  },
  {
    season: 5,
    at: 0.97,
    badge: "VPL",
    title: "Apex Aces are champions",
    excerpt: "Athletico Madrid second in the league, and champions again in the cup.",
    body: `**Apex Aces** win the Premier League, with **Athletico Madrid** second.

It is the only trophy Apex Aces win. Athletico Madrid, second here, take the Champions League for the second season running.`,
  },
  {
    season: 5,
    at: 0.99,
    badge: "VCL",
    title: "Athletico Madrid go back to back in the Champions League",
    excerpt: "A second cup in two seasons, with Apex Aces beaten this time.",
    body: `**Athletico Madrid** have won the Champions League for the second season in a row, with **Apex Aces** runners-up.

Two cups, two seasons. Nobody else has retained a VFA trophy.`,
  },
  {
    season: 5,
    at: 1,
    badge: "VFA",
    title: "Apex Aces and Athletico Madrid arrived together and leave together",
    excerpt: "Two seasons each, three trophies between them, and neither enters again.",
    body: `Apex Aces and Athletico Madrid both entered the association in Season 4 and both leave it after Season 5.

Between them they take three trophies in two years — Athletico Madrid's two Champions Leagues and Apex Aces' league title — and in the two competitions of this season they finish second to each other, one apiece.

Neither is entered for Season 6.`,
  },

  // ---------------------------------------------------------------- Season 6
  {
    season: 6,
    at: 0.04,
    badge: "VPL",
    title: "Thirteen clubs and the busiest season on record",
    excerpt: "209 matches — more than any season before or since.",
    body: `Thirteen clubs enter Season 6, and between them they will play **209 matches** — more than any other season in VFA history, and more than the first three seasons put together.

829 goals follow, which is also a record.`,
  },
  {
    season: 6,
    at: 0.5,
    badge: "VPL",
    crests: ["Astral Warriors"],
    title: "Fourteen goals: Astral Warriors 10–4 Reybon'$ XI",
    excerpt: "The highest-scoring match in the association's history.",
    body: `Astral Warriors beat Reybon'$ XI **10–4**. Fourteen goals in one match — more than any other fixture in the archive.

The only thing that comes close is Wretchedly Terrible FC's 12–0 in Season 1, and that was a hiding rather than a game. This was a match both clubs kept playing.`,
  },
  {
    season: 6,
    at: 0.85,
    badge: "VPL",
    title: "Lieutenant FC: one season, and one of the best records in VFA history",
    excerpt: "23 wins in 33, a runner-up medal, and never seen again.",
    body: `Lieutenant FC enter for Season 6 and win **23 of their 33 matches** — a 70% return that only Athletico Madrid has bettered in the whole archive.

They finish second in the Premier League. They are not entered for Season 7, or any season after it.

One season is all there is of them, and it is very nearly a title.`,
  },
  {
    season: 6,
    at: 0.97,
    badge: "VPL",
    crests: ["Blaze Dominion FC"],
    title: "Blaze Dominion FC are champions at last",
    excerpt: "After three runner-up finishes, the league is finally theirs.",
    body: `**Blaze Dominion FC** have won the Premier League. **Lieutenant FC** finish second.

Blaze Dominion arrive here having finished second in Seasons 2, 3 and 4. It is their first trophy — and, through to the present day, their only one.`,
  },
  {
    season: 6,
    at: 0.99,
    badge: "VCL",
    crests: ["Astral Warriors", "Blaze Dominion FC"],
    title: "Astral Warriors win a third trophy",
    excerpt: "The Champions League goes to the most decorated club in VFA history.",
    body: `**Astral Warriors** are Champions League winners, with **Blaze Dominion FC** runners-up.

It is Astral Warriors' third trophy — the league and the Super Shield in Season 4, and now this. No other club has won three. For Blaze Dominion it is a fourth second place, in the same season they finally won something.`,
  },

  // ---------------------------------------------------------------- Season 7
  {
    season: 7,
    at: 0.04,
    badge: "VPL",
    title: "Seven clubs enter Season 7",
    excerpt: "The smallest field since the association's third season.",
    body: `Seven clubs are entered this season, down from thirteen. The Premier League and the Champions League are both played, over 62 matches between them.

It is the quietest season since Season 3, and the archive holds fewer matches for it than for the seasons on either side.`,
  },
  {
    season: 7,
    at: 0.98,
    badge: "VCL",
    crests: ["Blaze Dominion FC"],
    title: "VAR Team win both trophies",
    excerpt: "A clean double — and Blaze Dominion FC beaten in both finals.",
    body: `**VAR Team** have won the Premier League and the Champions League. **Blaze Dominion FC** are runners-up in both.

It is the second double in VFA history, after Ginger FC in Season 3. For Blaze Dominion it is the fifth and sixth time they have finished second — two of them in a single season, to the same club.`,
  },
  {
    season: 7,
    at: 1,
    badge: "VFA",
    title: "VAR Team won the double and did not come back",
    excerpt: "Champions of both competitions, and not entered the following season.",
    body: `VAR Team finish Season 7 as champions of the Premier League and the Champions League. They are not entered for Season 8.

Three seasons, 77 matches, 25 of them won — a 32% record, which is the strangest thing about this. By the numbers they were not a good side. They were a good side in the weeks that decided everything, twice over, and then they were gone.

They are the only club to leave the association holding all of it.`,
  },

  // ------------------------------------------------------- the archive itself
  {
    season: 8,
    at: 0.02,
    badge: "VFA",
    title: "Eight seasons in: 778 matches and 3,059 goals",
    excerpt: "The archive, counted — and it comes to just under four goals a game.",
    body: `With Season 8 under way, the record now runs to **778 matches** and **3,059 goals** — an average of **3.93 a game** across eight seasons.

It has not been evenly spread. Season 1 produced 40 matches; Season 6 produced 209. Twenty-nine clubs have played at one time or another, and twelve of them are in the league today.`,
  },
  {
    season: 8,
    at: 0.05,
    badge: "VFA",
    crests: ["Blaze Dominion FC", "Wretchedly Terrible FC"],
    title: "Of the nine clubs that started it, three are still playing",
    excerpt: "Blaze Dominion, Wretchedly Terrible and The Destroyers have seen all of it.",
    body: `Season 1 was played by nine clubs: Blaze Dominion FC, Chatgaiya FC, FC Narsingdi Blasters, Ginger FC, Lords FC, Matriskx FC, Playmaker FC, The Destroyers FC and Wretchedly Terrible FC.

Three of them are in Season 8 — **Blaze Dominion FC**, **Wretchedly Terrible FC** and **The Destroyers FC**. The other six have retired, two of them as champions.

Matriskx FC played that one season and no other.`,
  },
  {
    season: 8,
    at: 0.08,
    badge: "VFA",
    crests: ["Blaze Dominion FC"],
    title: "Blaze Dominion FC: six times a runner-up, once a champion",
    excerpt: "154 matches, more than any club has played, and one trophy to show for it.",
    body: `No club in VFA history has finished second as often as **Blaze Dominion FC**. Six times — Seasons 2, 3, 4, 6, and twice in Season 7, when they lost both finals to VAR Team.

They have won once, the Premier League in Season 6.

The rest of their record is not the record of a nearly-club at all. **154 matches**, more than anyone. **348 goals**, more than anyone. A 59% win rate that only four clubs have bettered, and three of those played fewer than sixty matches in total. They have simply kept meeting somebody better on the day it counted.`,
  },
  {
    season: 8,
    at: 0.11,
    badge: "VFA",
    crests: ["Astral Warriors"],
    title: "Astral Warriors, the most decorated club in VFA history",
    excerpt: "Three trophies, no runner-up finishes, and still playing.",
    body: `**Astral Warriors** have won three trophies: the Premier League and the Super Shield in Season 4, and the Champions League in Season 6. Nobody else has won three.

They have never finished second in anything.

Four clubs have played more than a hundred matches in the VFA. Astral Warriors have the best record of them — 82 wins from 137, and 339 goals.`,
  },
  {
    season: 8,
    at: 0.14,
    badge: "VFA",
    title: "The best win rate in VFA history belongs to a club that stopped playing",
    excerpt: "Athletico Madrid won 39 of 53. Nobody has matched it.",
    body: `**Athletico Madrid** played 53 matches across Seasons 4 and 5 and won 39 of them — **74%**, the highest of any club to have played more than twenty.

They won the Champions League twice, back to back, and finished second three times. They have not entered since Season 5.

The best any current club can show against it is NR Elite's 70%, from a single season.`,
  },
  {
    season: 8,
    at: 0.17,
    badge: "VFA",
    title: "Seventeen of the twenty-nine clubs no longer play",
    excerpt: "They are still in the archive, and every result they earned is still counted.",
    body: `Twenty-nine clubs have played in the VFA. Twelve are in Season 8. The other **seventeen** have retired.

Five of them won something: Ginger FC, Athletico Madrid, Apex Aces, FC Narsingdi Blasters and VAR Team. Between them they hold **eight of the association's trophies** — more than half of everything ever handed out.

None of them has been deleted. A club that stops playing is marked retired, keeps every result it earned, and stays on the honours board, because it happened.`,
  },
  {
    season: 8,
    at: 0.2,
    badge: "VFA",
    crests: ["The Destroyers FC"],
    title: "The Destroyers FC have played 89 matches and won 14",
    excerpt: "The hardest road in the association — and they are still turning up.",
    body: `**The Destroyers FC** have played 89 matches across the archive and won **14** of them. A 16% return, the lowest of any club to have played more than fifty, with 92 goals scored and 271 conceded.

They played in Season 1. They are playing in Season 8.

Five clubs that have won trophies are no longer here. The Destroyers FC are.`,
  },
  {
    season: 8,
    at: 0.23,
    badge: "VFA",
    title: "Ginger FC: two seasons, two trophies, and gone",
    excerpt: "They won the first double in VFA history and never entered again.",
    body: `Ginger FC played Season 1 and Season 3. In the second of them they won the Premier League and the Champions League — the first double anyone had managed.

They were not entered for Season 4, or any season since.

Two seasons on record, two trophies in the cabinet, and one of the shortest careers on the honours board.`,
  },
  {
    season: 8,
    at: 0.26,
    badge: "VFA",
    title: "Season 8 is the first season with goalscorers on record",
    excerpt: "Seven seasons of results, and not one name attached to a goal.",
    body: `Every result from Seasons 1 to 7 is in the archive. Not one goalscorer is.

We know that 2,239 goals were scored before this season. We do not know who scored a single one of them — no Golden Boot, no assists, no man of the match, nothing that would let you say who the best player of Season 5 was.

Season 8 is the first with any of it: **841 goal and assist records**, 150 men of the match, and a player of the week for every Gameweek played. From here, the archive remembers people as well as clubs.`,
  },
];

// --- write -------------------------------------------------------------------
const slugOf = (title) =>
  title
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 60);

const { data: teams } = await db.from("teams").select("name, logo_url");
const crestOf = new Map((teams ?? []).map((t) => [t.name, t.logo_url]));

async function crestBuffer(name) {
  const url = crestOf.get(name);
  if (!url) return null;
  const res = await fetch(url);
  if (!res.ok) return null;
  return Buffer.from(await res.arrayBuffer());
}

const { data: existing } = await db.from("news").select("slug");
const already = new Set((existing ?? []).map((n) => n.slug));

let written = 0;
let skipped = 0;

for (const a of ARTICLES) {
  const slug = slugOf(a.title);
  const publishedAt = `${during(a.season, a.at)}T12:00:00.000Z`;

  if (already.has(slug)) {
    console.log(`  skip   ${slug} — already there`);
    skipped += 1;
    continue;
  }

  if (dry) {
    console.log(`  would  ${publishedAt.slice(0, 10)}  [${a.badge}]  ${a.title}`);
    written += 1;
    continue;
  }

  const crests = [];
  for (const name of a.crests ?? []) {
    const buffer = await crestBuffer(name);
    if (buffer) crests.push(buffer);
  }

  const cover = await drawCover({
    kicker: a.season === 8 ? "VFA Archive" : `Season 0${a.season}`,
    headline: a.title,
    badge: a.badge,
    crests,
  });

  const path = `news/${slug}.jpg`;
  const { error: upload } = await db.storage
    .from("media")
    .upload(path, cover, { contentType: "image/jpeg", upsert: true });
  if (upload) {
    console.log(`  FAIL   ${slug} cover: ${upload.message}`);
    continue;
  }
  const {
    data: { publicUrl },
  } = db.storage.from("media").getPublicUrl(path);

  const { error } = await db.from("news").insert({
    title: a.title,
    slug,
    excerpt: a.excerpt,
    body: a.body,
    cover_url: publicUrl,
    // Draft, every one. Nothing reaches the site until it is published by hand.
    status: "draft",
    published_at: publishedAt,
  });
  if (error) {
    console.log(`  FAIL   ${slug}: ${error.message}`);
    continue;
  }

  console.log(`  wrote  ${publishedAt.slice(0, 10)}  [${a.badge}]  ${a.title}`);
  written += 1;
}

console.log("");
console.log("Season windows used:");
for (const n of [...window.keys()].sort((a, b) => a - b)) {
  const w = window.get(n);
  console.log(`  Season 0${n}  ${w.start} → ${w.end}${n === 8 ? "  (real)" : ""}`);
}
console.log("");
console.log(`${written} ${dry ? "would be written" : "written"}, ${skipped} already there.`);

/**
 * News for the seasons that are already over.
 *
 * `/news` sits in the top navigation and was empty. Eight seasons of football
 * happened before it existed, and the database remembers all of it — champions,
 * runners-up, the biggest win anyone has managed, the clubs that stopped
 * playing. This turns that into something a reader can move through.
 *
 * **Every sentence is checked against the database, as at the date it carries.**
 * That second half is the hard part, and the thing this file got wrong first
 * time. A Season 1 report cannot say "778 matches across eight seasons",
 * because in Season 1 there had been forty. It cannot call a club's first title
 * their only one, or a competition's first staging its last. Every figure below
 * was recomputed with the later seasons excluded, and where a fact only becomes
 * true later, the piece that states it is dated later — which is why three
 * pieces sit in the season *after* the one they are about. A club has not
 * "failed to come back" until the next season's entries are in.
 *
 * The archive pieces at the end are the one deliberate exception, and they are
 * scoped rather than fudged: dated at the start of Season 8 and counting
 * **Seasons 1 to 7 only** — 603 matches, 2,239 goals — so they stay true as
 * Season 8's own results come in.
 *
 * **What cannot be written.** No goalscorer was recorded before Season 8, so
 * there is not one player story in the archive: who scored, who was best, who
 * carried a club — none of it exists. Season 2 and the Season 3 league have no
 * results at all. Where the record is missing the piece says so rather than
 * filling the gap.
 *
 * **The dates are reconstructed.** Only Season 8 has real ones — 2 June to 4
 * September 2026, from its Gameweeks. The rest are laid out backwards at four
 * and a half months a season with a short break between, so the archive reads
 * in order and an older piece looks its age. They are plausible, not historical,
 * and `SEASON_DAYS` below is the whole of the assumption.
 *
 * New articles are written as **drafts**. `--update` rewrites articles that are
 * already there and deliberately does not touch whether they are published.
 *
 *   node scripts/seed-archive-news.mjs --dry
 *   node scripts/seed-archive-news.mjs
 *   node scripts/seed-archive-news.mjs --update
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
const update = process.argv.includes("--update");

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
  on the cover — only the twelve still playing have one, so the retired clubs
  appear by name alone. `wasSlug` lets `--update` find a piece that has since
  been retitled.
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
    excerpt: "12–0, in a league that has not seen anything like it.",
    body: `Wretchedly Terrible FC beat Matriskx FC **12–0** this week — the heaviest defeat this league has seen.

There is not a great deal to report beyond the number. Matriskx FC are still looking for their first win of the season. Wretchedly Terrible FC take the points and a scoreline that is going to be difficult for anyone to beat.`,
  },
  {
    season: 1,
    at: 0.98,
    badge: "VPL",
    title: "FC Narsingdi Blasters are the first VFA champions",
    excerpt: "Chatgaiya FC won eight of their ten and still finished second.",
    body: `**FC Narsingdi Blasters** are champions of the first VFA Premier League. **Chatgaiya FC** finish as runners-up.

Chatgaiya FC will wonder how. They won eight of their ten matches, scored twenty-five and conceded seven, and it was not enough. The Blasters won five and drew three, and it is their name that goes on the honours board first.

Forty matches, 139 goals, nine clubs. That is the whole of the association's record so far, and every season after this one gets measured against it.`,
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
    excerpt: "Blaze Dominion FC finish second.",
    body: `**Wretchedly Terrible FC** are champions of Season 2. **Blaze Dominion FC** finish second.

Wretchedly Terrible FC won three of their ten in the first season and finished nowhere, though they did leave it holding the league's heaviest result — the 12–0 against Matriskx FC. A year on they have the trophy as well.

For Blaze Dominion, second place is the closest they have yet come to anything.`,
  },
  {
    season: 2,
    at: 1,
    badge: "VFA",
    title: "A note on Season 2: the results did not survive",
    excerpt: "We know who won it. We do not have a single scoreline.",
    body: `Season 2 has a champion and a runner-up on the honours board and **not one match on record**.

Season 1 can be read straight through — every fixture, every score, the forty matches and the 139 goals. Season 2 cannot. Whatever the results were kept in did not reach us, and rather than reconstruct them from memory the season is left as it is: a title, a runner-up, and an honest gap.

If a record of it turns up, it goes in.`,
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

It is the first double anybody has managed. Ginger FC played the first season too and came away from it with nothing; they leave this one with everything.

One caution about the record. The cup is documented in full — twenty-seven matches, every score. The league is not: like Season 2, it comes down to us as a champion and a runner-up with no scorelines behind them.`,
  },

  // ---------------------------------------------------------------- Season 4
  {
    season: 4,
    at: 0.04,
    badge: "VSS",
    title: "Three trophies this season as the Super Shield joins",
    excerpt: "The widest calendar the association has ever had.",
    body: `Season 4 is the widest the calendar has been. Alongside the Premier League and the Champions League — nine clubs in each — the **VFA Super Shield** is contested for the first time.

Three trophies in a season, where the first season had one.`,
  },
  {
    season: 4,
    at: 0.4,
    badge: "VSS",
    crests: ["Astral Warriors", "Blaze Dominion FC"],
    title: "The Super Shield is the shortest competition the VFA has run",
    excerpt: "Four clubs, three matches, and it is over.",
    wasSlug: "the-super-shield-is-the-shortest-competition-in-vfa-history",
    body: `The Super Shield takes **four clubs** — Astral Warriors, Athletico Madrid, Blaze Dominion FC and Wretchedly Terrible FC — and settles itself in **three matches**.

Nothing else the association has run is that small. Season 1's league needed forty matches; Season 3's Champions League needed twenty-seven. The Shield is decided in an afternoon's worth of football.`,
  },
  {
    season: 4,
    at: 0.97,
    badge: "VPL",
    crests: ["Astral Warriors"],
    title: "Astral Warriors win the league and the Super Shield",
    excerpt: "Two of the three trophies, and Athletico Madrid second in both.",
    body: `**Astral Warriors** finish Season 4 with the Premier League and the Super Shield. **Athletico Madrid** are runners-up in both.

It is Astral Warriors' first season in the association and it ends with two trophies. Only Ginger FC, last season, have won two in a year before.`,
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

Wretchedly Terrible FC have now been involved in both of the heaviest results the association has recorded, four seasons apart: this, and the 12–0 against Matriskx FC in Season 1. Nothing else on record has been won by more than nine.

Their own form does not especially suggest it. They scored more goals than anyone in the first season and still finished it with more defeats than wins, and they have won nothing since the Season 2 title.`,
  },
  {
    season: 5,
    at: 0.97,
    badge: "VPL",
    title: "Apex Aces are champions",
    excerpt: "Athletico Madrid finish second again.",
    body: `**Apex Aces** win the Premier League, with **Athletico Madrid** second.

It is Apex Aces' first trophy, in their second season. Athletico Madrid have now finished second three times in two years, counting last season's league and Super Shield.`,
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

  // ---------------------------------------------------------------- Season 6
  {
    season: 6,
    at: 0.02,
    badge: "VFA",
    title: "Apex Aces and Athletico Madrid arrived together and leave together",
    excerpt: "Two seasons each, three trophies between them, and neither has entered again.",
    body: `Apex Aces and Athletico Madrid both entered the association in Season 4. Neither is in the field for Season 6.

Between them they took three trophies in two years — Athletico Madrid's two Champions Leagues and Apex Aces' league title — and last season they finished second to each other, one apiece.

Athletico Madrid leave with the best record anybody has managed: 39 wins from 53 matches.`,
  },
  {
    season: 6,
    at: 0.05,
    badge: "VPL",
    title: "Thirteen clubs and the busiest season the VFA has scheduled",
    excerpt: "209 matches — more than any season before it.",
    wasSlug: "thirteen-clubs-and-the-busiest-season-on-record",
    body: `Thirteen clubs enter Season 6, and between them they are down to play **209 matches** — more than any season the association has run, and more than the first three seasons put together.

The season before this one managed 167 with twelve clubs. Season 1 managed forty with nine.`,
  },
  {
    season: 6,
    at: 0.5,
    badge: "VPL",
    crests: ["Astral Warriors"],
    title: "Fourteen goals: Astral Warriors 10–4 Reybon'$ XI",
    excerpt: "The highest-scoring match in the association's history.",
    body: `Astral Warriors beat Reybon'$ XI **10–4**. Fourteen goals in one match — more than any other fixture on record.

The only thing that comes close is Wretchedly Terrible FC's 12–0 in Season 1, and that was a hiding rather than a game. This was a match both clubs kept playing.`,
  },
  {
    season: 6,
    at: 0.97,
    badge: "VPL",
    crests: ["Blaze Dominion FC"],
    title: "Blaze Dominion FC are champions at last",
    excerpt: "After three runner-up finishes, the league is finally theirs.",
    body: `**Blaze Dominion FC** have won the Premier League. **Lieutenant FC** finish second.

Blaze Dominion arrive here having finished second in Seasons 2, 3 and 4. It is their first trophy, at the fourth time of asking.

They win it in the highest-scoring season the association has had: **829 goals** in 209 matches, both of them records.`,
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

It is the quietest season since Season 3, when eight clubs played twenty-seven.`,
  },
  {
    season: 7,
    at: 0.06,
    badge: "VFA",
    title: "Lieutenant FC: one season, and one of the best records in VFA history",
    excerpt: "23 wins in 33, a runner-up medal, and not entered again.",
    body: `Lieutenant FC entered for Season 6 and won **23 of their 33 matches** — a 70% return that only Athletico Madrid has bettered.

They finished second in the Premier League. They are not in the field for Season 7.

One season is all there is of them, and it was very nearly a title.`,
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

  // ------------------------------------------------------- the archive itself
  // Dated at the start of Season 8 and counting Seasons 1-7 only, so nothing
  // here goes stale as Season 8's own results come in.
  {
    season: 8,
    at: 0.015,
    badge: "VFA",
    title: "VAR Team won the double and did not come back",
    excerpt: "Champions of both competitions, and not entered the following season.",
    body: `VAR Team finished Season 7 as champions of the Premier League and the Champions League. They are not in the field for Season 8.

Three seasons, 77 matches, 25 of them won — a 32% record, which is the strangest thing about this. By the numbers they were not a good side. They were a good side in the weeks that decided everything, twice over, and then they were gone.

They are the only club to leave the association holding all of it.`,
  },
  {
    season: 8,
    at: 0.04,
    badge: "VFA",
    title: "Seven seasons on record: 603 matches and 2,239 goals",
    excerpt: "The completed archive, counted — and it comes to 3.71 goals a game.",
    wasSlug: "eight-seasons-in-778-matches-and-3-059-goals",
    body: `Season 8 has begun, which makes seven seasons complete and countable. The record stands at **603 matches** and **2,239 goals** — an average of **3.71 a game**.

It has not been evenly spread. Season 1 produced 40 matches; Season 6 produced 209, and 829 goals with them. Season 2 produced none that survive.

Twenty-four clubs have played at least one match across those seven seasons. Twelve are entered for Season 8, five of them for the first time.`,
  },
  {
    season: 8,
    at: 0.07,
    badge: "VFA",
    crests: ["Blaze Dominion FC", "Wretchedly Terrible FC"],
    title: "Of the nine clubs that started it, three are still playing",
    excerpt: "Blaze Dominion, Wretchedly Terrible and The Destroyers are back for Season 8.",
    body: `Season 1 was played by nine clubs: Blaze Dominion FC, Chatgaiya FC, FC Narsingdi Blasters, Ginger FC, Lords FC, Matriskx FC, Playmaker FC, The Destroyers FC and Wretchedly Terrible FC.

Three of them are entered for Season 8 — **Blaze Dominion FC**, **Wretchedly Terrible FC** and **The Destroyers FC**. The other six have retired, two of them as champions.

Matriskx FC played that one season and no other. They lost all eight of their matches, scored once, and conceded thirty-three.`,
  },
  {
    season: 8,
    at: 0.1,
    badge: "VFA",
    crests: ["Blaze Dominion FC"],
    title: "Blaze Dominion FC: six times a runner-up, once a champion",
    excerpt: "123 matches, more than any club has played, and one trophy to show for it.",
    body: `No club has finished second as often as **Blaze Dominion FC**. Six times in seven seasons — 2, 3, 4, 6, and twice in Season 7, when they lost both finals to VAR Team.

They have won once, the Premier League in Season 6.

The rest of their record is not the record of a nearly-club at all. **123 matches**, more than anyone has played. **257 goals**, second only to Astral Warriors. A 58% win rate that five clubs have bettered — and four of those five played fewer than sixty matches in total. Blaze Dominion have simply kept turning up, and kept meeting somebody better on the day it counted.`,
  },
  {
    season: 8,
    at: 0.13,
    badge: "VFA",
    crests: ["Astral Warriors"],
    title: "Astral Warriors, the most decorated club in VFA history",
    excerpt: "Three trophies, no runner-up finishes, and still playing.",
    body: `**Astral Warriors** have won three trophies: the Premier League and the Super Shield in Season 4, and the Champions League in Season 6. Nobody else has won three.

They have never finished second in anything.

Four clubs have played more than a hundred matches in the VFA, and Astral Warriors have the best record of them — 64 wins from 108. Their 272 goals are more than any club has scored.`,
  },
  {
    season: 8,
    at: 0.16,
    badge: "VFA",
    title: "The two best records in the archive belong to clubs that stopped playing",
    excerpt: "Athletico Madrid won 39 of 53. Lieutenant FC won 23 of 33. Neither is here.",
    wasSlug: "the-best-win-rate-in-vfa-history-belongs-to-a-club-that-stop",
    body: `**Athletico Madrid** played 53 matches across Seasons 4 and 5 and won 39 of them — **74%**, the best record in the archive. They took the Champions League twice, back to back, finished second three times, and have not entered since Season 5.

Behind them is **Lieutenant FC**, who played one season, won 23 of 33 — **70%** — finished second in the league, and never entered again.

The best of any club still playing is Astral Warriors, at 59%.`,
  },
  {
    season: 8,
    at: 0.19,
    badge: "VFA",
    title: "Seventeen of the twenty-nine clubs no longer play",
    excerpt: "They are still in the archive, and every result they earned is still counted.",
    body: `Twenty-nine clubs have played in the VFA. Twelve are entered for Season 8. The other **seventeen** have retired.

Five of them won something: Ginger FC, Athletico Madrid, Apex Aces, FC Narsingdi Blasters and VAR Team. Between them they hold **eight of the thirteen trophies** the association has handed out.

None of them has been deleted. A club that stops playing is marked retired, keeps every result it earned, and stays on the honours board, because it happened.`,
  },
  {
    season: 8,
    at: 0.22,
    badge: "VFA",
    crests: ["The Destroyers FC"],
    title: "The Destroyers FC have played 62 matches and won 13",
    excerpt: "The hardest road in the association — and they are back again.",
    wasSlug: "the-destroyers-fc-have-played-89-matches-and-won-14",
    body: `**The Destroyers FC** have played 62 matches across the archive and won **13** of them. A 21% return, the lowest of any club to have played more than fifty, with 68 goals scored and 150 conceded.

They were there in Season 1. They missed Seasons 6 and 7. They are entered for Season 8.

Five clubs that have won trophies are no longer here. The Destroyers FC are.`,
  },
  {
    season: 8,
    at: 0.25,
    badge: "VFA",
    title: "Ginger FC: two seasons, two trophies, and gone",
    excerpt: "They won the first double in VFA history and never entered again.",
    body: `Ginger FC played Season 1 and Season 3. In the second of them they won the Premier League and the Champions League — the first double anyone had managed.

They were not entered for Season 4, or any season since.

Two seasons on record, two trophies in the cabinet, and one of the shortest careers on the honours board.`,
  },
  {
    season: 8,
    at: 0.28,
    badge: "VFA",
    title: "Season 8 is the first season with goalscorers on record",
    excerpt: "Seven seasons of results, and not one name attached to a goal.",
    body: `Every result from Seasons 1 to 7 is in the archive. Not one goalscorer is.

We know that 2,239 goals were scored across those seven seasons. We do not know who scored a single one of them — no Golden Boot, no assists, no man of the match, nothing that would let you say who the best player of Season 5 was.

Season 8 is the first with any of it. Goals, assists, a man of the match in every fixture and a player of the week in every Gameweek are all being kept as the season goes. From here, the archive remembers people as well as clubs.`,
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

/** Draw the cover, put it in the public bucket, hand back its URL. */
async function coverUrl(article, slug) {
  const crests = [];
  for (const name of article.crests ?? []) {
    const buffer = await crestBuffer(name);
    if (buffer) crests.push(buffer);
  }
  const image = await drawCover({
    kicker: article.season === 8 ? "VFA Archive" : `Season 0${article.season}`,
    headline: article.title,
    badge: article.badge,
    crests,
  });
  const path = `news/${slug}.jpg`;
  const { error } = await db.storage
    .from("media")
    .upload(path, image, { contentType: "image/jpeg", upsert: true });
  if (error) throw new Error(`cover: ${error.message}`);
  return db.storage.from("media").getPublicUrl(path).data.publicUrl;
}

const { data: existing } = await db.from("news").select("id, slug, status");
const bySlug = new Map((existing ?? []).map((n) => [n.slug, n]));

let written = 0;
let revised = 0;
let skipped = 0;

for (const a of ARTICLES) {
  const slug = slugOf(a.title);
  const publishedAt = `${during(a.season, a.at)}T12:00:00.000Z`;
  // A retitled piece is the same piece: find it by the slug it used to have.
  const row = bySlug.get(slug) ?? (a.wasSlug ? bySlug.get(a.wasSlug) : undefined);

  if (row && !update) {
    console.log(`  skip     ${slug} — already there (--update to rewrite)`);
    skipped += 1;
    continue;
  }

  if (dry) {
    console.log(
      `  ${row ? "revise" : "write "}   ${publishedAt.slice(0, 10)}  [${a.badge}]  ${a.title}`,
    );
    if (row) revised += 1;
    else written += 1;
    continue;
  }

  const fields = {
    title: a.title,
    slug,
    excerpt: a.excerpt,
    body: a.body,
    cover_url: await coverUrl(a, slug),
    published_at: publishedAt,
  };

  if (row) {
    // `status` is deliberately absent: whether a piece is published is the
    // admin's decision, not this script's.
    const { error } = await db.from("news").update(fields).eq("id", row.id);
    if (error) {
      console.log(`  FAIL     ${slug}: ${error.message}`);
      continue;
    }
    console.log(
      `  revised  ${publishedAt.slice(0, 10)}  [${a.badge}]  ${a.title}  (${row.status})`,
    );
    revised += 1;
    continue;
  }

  const { error } = await db.from("news").insert({ ...fields, status: "draft" });
  if (error) {
    console.log(`  FAIL     ${slug}: ${error.message}`);
    continue;
  }
  console.log(`  wrote    ${publishedAt.slice(0, 10)}  [${a.badge}]  ${a.title}`);
  written += 1;
}

console.log("");
console.log("Season windows used:");
for (const n of [...window.keys()].sort((a, b) => a - b)) {
  const w = window.get(n);
  console.log(`  Season 0${n}  ${w.start} → ${w.end}${n === 8 ? "  (real)" : ""}`);
}
console.log("");
console.log(
  `${written} ${dry ? "would be written" : "written"}, ` +
    `${revised} ${dry ? "would be revised" : "revised"}, ${skipped} left alone.`,
);

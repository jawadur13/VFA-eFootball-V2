/**
 * The archive news: what each piece says, and when it is dated.
 *
 * Shared, because two things need it and they must not drift apart.
 * `seed-archive-news.mjs` writes these into the database;
 * `check-archive-news.mjs` reads the database back and checks it still says
 * this. That second job is the reason this file exists as its own module: an
 * article's date was silently reset to today by a round trip through the admin
 * dialog, and a gate that only knew what was in the database had no way to
 * notice, because it had nothing to compare against.
 *
 * **Every sentence here is checked against the database, as at the date it
 * carries.** That second half is the hard part, and the thing this file got
 * wrong first time. A Season 1 report cannot say "778 matches across eight
 * seasons", because in Season 1 there had been forty. It cannot call a club's
 * first title their only one, or a competition's first staging its last. Every
 * figure was recomputed with the later seasons excluded, and where a fact only
 * becomes true later, the piece that states it is dated later — which is why
 * three pieces sit in the season *after* the one they are about. A club has
 * not "failed to come back" until the next season's entries are in.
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
 * in order and an older piece looks its age. They are plausible, not
 * historical, and `SEASON_DAYS` is the whole of the assumption.
 */

import { slugify } from "./slug.mjs";

// --- the calendar ------------------------------------------------------------
/** Season 8's real first Gameweek, from the database. Everything counts back. */
const SEASON_8_START = "2026-06-02";
/** Four and a half months of football, then a short break. */
const SEASON_DAYS = 135;
const BREAK_DAYS = 10;

const day = 86400000;
const iso = (d) => new Date(d).toISOString().slice(0, 10);

export const window = new Map();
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
export function during(season, part) {
  const w = window.get(season);
  const from = new Date(w.start).getTime();
  const to = new Date(w.end).getTime();
  return iso(from + (to - from) * part);
}

// --- the articles ------------------------------------------------------------
/*
  `at` is how far through its season the piece is dated. An opener sits at the
  start, a title at the end, a record where it happened.

  `badge` picks the competition logo. `crests` names the clubs whose badge is
  drawn on the cover — at most two, subject first, and the retired clubs have
  one now too.
*/
export const ARTICLES = [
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
    crests: ["Wretchedly Terrible FC", "Matriskx FC"],
    title: "Wretchedly Terrible FC put twelve past Matriskx FC",
    excerpt: "12–0, in a league that has not seen anything like it.",
    body: `Wretchedly Terrible FC beat Matriskx FC **12–0** this week — the heaviest defeat this league has seen.

There is not a great deal to report beyond the number. Matriskx FC are still looking for their first win of the season. Wretchedly Terrible FC take the points and a scoreline that is going to be difficult for anyone to beat.`,
  },
  {
    season: 1,
    at: 0.98,
    badge: "VPL",
    crests: ["FC Narsingdi Blasters", "Chatgaiya FC"],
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
    crests: ["Ginger FC"],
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
    body: `The Super Shield takes **four clubs** — Astral Warriors, Athletico Madrid, Blaze Dominion FC and Wretchedly Terrible FC — and settles itself in **three matches**.

Nothing else the association has run is that small. Season 1's league needed forty matches; Season 3's Champions League needed twenty-seven. The Shield is decided in an afternoon's worth of football.`,
  },
  {
    season: 4,
    at: 0.97,
    badge: "VPL",
    crests: ["Astral Warriors", "Athletico Madrid"],
    title: "Astral Warriors win the league and the Super Shield",
    excerpt: "Two of the three trophies, and Athletico Madrid second in both.",
    body: `**Astral Warriors** finish Season 4 with the Premier League and the Super Shield. **Athletico Madrid** are runners-up in both.

It is Astral Warriors' first season in the association and it ends with two trophies. Only Ginger FC, last season, have won two in a year before.`,
  },
  {
    season: 4,
    at: 0.99,
    badge: "VCL",
    crests: ["Athletico Madrid", "Blaze Dominion FC"],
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
    crests: ["Wretchedly Terrible FC", "Lords FC"],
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
    crests: ["Apex Aces", "Athletico Madrid"],
    title: "Apex Aces are champions",
    excerpt: "Athletico Madrid finish second again.",
    body: `**Apex Aces** win the Premier League, with **Athletico Madrid** second.

It is Apex Aces' first trophy, in their second season. Athletico Madrid have now finished second three times in two years, counting last season's league and Super Shield.`,
  },
  {
    season: 5,
    at: 0.99,
    badge: "VCL",
    crests: ["Athletico Madrid", "Apex Aces"],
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
    crests: ["Apex Aces", "Athletico Madrid"],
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
    body: `Thirteen clubs enter Season 6, and between them they are down to play **209 matches** — more than any season the association has run, and more than the first three seasons put together.

The season before this one managed 167 with twelve clubs. Season 1 managed forty with nine.`,
  },
  {
    season: 6,
    at: 0.5,
    badge: "VPL",
    crests: ["Astral Warriors", "Reybon'$ XI"],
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
    crests: ["Lieutenant FC"],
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
    crests: ["VAR Team", "Blaze Dominion FC"],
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
    crests: ["VAR Team"],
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
    crests: ["Athletico Madrid", "Lieutenant FC"],
    title: "The two best records in the archive belong to clubs that stopped playing",
    excerpt: "Athletico Madrid won 39 of 53. Lieutenant FC won 23 of 33. Neither is here.",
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
    body: `**The Destroyers FC** have played 62 matches across the archive and won **13** of them. A 21% return, the lowest of any club to have played more than fifty, with 68 goals scored and 150 conceded.

They were there in Season 1. They missed Seasons 6 and 7. They are entered for Season 8.

Five clubs that have won trophies are no longer here. The Destroyers FC are.`,
  },
  {
    season: 8,
    at: 0.25,
    badge: "VFA",
    crests: ["Ginger FC"],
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
  // ------------------------------------------------------------- Season 8
  // Match reports and season pieces, dated to the Gameweek they happened in.
  // Season 8 has real Gameweeks, so these use `on` rather than `at`.
  //
  // Nothing here goes past Gameweek 17. Gameweeks 18 and 19 have not been
  // played, and the Champions League final is one of the fixtures waiting in
  // them, so neither is written about.
  {
    season: 8,
    on: "2026-06-03",
    kicker: "Season 08 · Gameweek 1",
    badge: "VPL",
    title: "Season 8 begins, and this time the goals have names on them",
    excerpt: "Twelve clubs, two competitions, nineteen Gameweeks.",
    body: `Season 8 is under way. Twelve clubs are entered in both the Premier League and the Champions League, over nineteen Gameweeks running to the fourth of September.

The Premier League is a straight twenty-two rounds — 132 matches, everyone against everyone. The Champions League is new in shape: a **Swiss league phase** of six rounds, and a knockout drawn from it, rather than the groups of previous seasons.

One other thing is new, and it appears on no fixture list. From this season the association records **who scored**. Seven seasons of results sit in the archive with not one goalscorer attached to them; from today every goal, every assist and a man of the match in every fixture goes on the record. In September there will be a Golden Boot with a name on it, for the first time.

Victor Osimhen of NR Elite takes the first player of the week.`,
  },
  {
    season: 8,
    on: "2026-06-09",
    kicker: "Season 08 · Gameweek 2",
    badge: "VPL",
    crests: ["Mystic Spyder", "The Destroyers FC"],
    title: "Ibrahimović scores five as Mystic Spyder win 7–0",
    excerpt: "The Destroyers FC concede seven at home in Gameweek 2.",
    body: `Mystic Spyder beat The Destroyers FC **7–0**, and five of the goals were Zlatan Ibrahimović's.

It is the heaviest result of the season so far, and the first time anyone has scored five in a match under the new records. Ibrahimović takes the man of the match and the player of the week with it.

The Destroyers FC have now lost all three of their matches. They have scored once and conceded thirteen.`,
  },
  {
    season: 8,
    on: "2026-06-14",
    kicker: "Season 08 · Gameweek 3",
    badge: "VPL",
    crests: ["Mystic Spyder", "NR Elite"],
    title: "Mystic Spyder 6–0 NR Elite, and a four for Lamine Yamal",
    excerpt: "NR Elite are taken apart in Gameweek 3.",
    body: `Mystic Spyder beat NR Elite **6–0**, with four of them from **Lamine Yamal** — his first man of the match, and the player of the week.

It is the second time in a fortnight Mystic Spyder have put six or more past somebody. They have scored **twenty-three** goals in three Gameweeks; NR Elite, on fourteen, are the next best, and nobody else has reached thirteen.

Elsewhere in the round, Ronaldinho Gaúcho also scored four, for Scarlet Shield XI against Star Vipers CF.`,
  },
  {
    season: 8,
    on: "2026-06-19",
    kicker: "Season 08 · Gameweek 4",
    badge: "VPL",
    crests: ["Star Vipers CF", "The Destroyers FC"],
    title: "Ten for Star Vipers, six for Torres — and four more the same week",
    excerpt: "Fernando Torres scores ten goals in a single Gameweek.",
    body: `Star Vipers CF beat The Destroyers FC **10–0**, the biggest win of the season so far, and **Fernando Torres** scored six of them.

Days later he scored four more, in the Champions League, in a 5–2 win at Scarlet Shield XI. **Ten goals in one Gameweek** — not something the association has ever been able to say about anybody, because until this season it did not know.

Torres takes the man of the match in both, and the player of the week.

The Destroyers FC have played seven across the two competitions and lost seven. They have scored three and conceded thirty-five.`,
  },
  {
    season: 8,
    on: "2026-06-25",
    kicker: "Season 08 · Gameweek 5",
    badge: "VPL",
    crests: ["Mystic Spyder", "Star Vipers CF"],
    title: "Mystic Spyder lead with thirty goals in six",
    excerpt: "Five wins and a draw, and the best attack in the league by some way.",
    body: `Mystic Spyder lead the Premier League after six rounds: five wins, a draw, sixteen points and **thirty goals**. Star Vipers CF are a point behind them with twenty-four.

Nobody else has reached twenty. Blaze Dominion FC are third on thirteen points having scored nine, which is a different way of going about it and, so far, an effective one — they have conceded five.

At the other end, The Destroyers FC have lost all six of their league matches, scored one and conceded twenty-seven.

Ibrahimović takes his second player of the week and is on sixteen goals for the season. In the same round Lamine Yamal scored five in a 9–1 win over Wretchedly Terrible FC.`,
  },
  {
    season: 8,
    on: "2026-06-29",
    kicker: "Season 08 · Gameweek 6",
    badge: "VPL",
    crests: ["Astral Warriors", "Scarlet Shield XI"],
    title: "Astral Warriors 7–3 Scarlet Shield XI",
    excerpt: "Ten goals, four of them from Adriano.",
    body: `Astral Warriors beat Scarlet Shield XI **7–3** in a match that produced ten goals, four from **Adriano**, who takes the man of the match.

Gameweek 6 produced sixty-three goals across twelve matches — the most in any Gameweek so far this season.

Eden Hazard of NR Elite takes the player of the week.`,
  },
  {
    season: 8,
    on: "2026-07-09",
    kicker: "Season 08 · Gameweek 8",
    badge: "VCL",
    crests: ["Mystic Spyder", "The Hate Central FC"],
    title: "Ibrahimović scores six in a 9–0 Champions League win",
    excerpt: "Mystic Spyder end the league phase as they began it.",
    body: `Mystic Spyder beat The Hate Central FC **9–0** in the Champions League, and **Zlatan Ibrahimović** scored six — equalling Fernando Torres's six in Gameweek 4 as the most anyone has managed in a match this season.

He is on twenty-nine goals, five ahead of Torres, and has taken the man of the match six times.

Gameweek 8 was the heaviest of the season by a distance: **seventy-five goals** in twelve matches, twelve more than any other.`,
  },
  {
    season: 8,
    on: "2026-07-11",
    kicker: "Season 08 · Gameweek 8",
    badge: "VPL",
    crests: ["NR Elite"],
    title: "Three in a row: Eden Hazard keeps the player of the week",
    excerpt: "Gameweeks 6, 7 and 8, and nobody has done it twice running.",
    body: `**Eden Hazard** has been player of the week for the third Gameweek running — 6, 7 and 8.

Only Ibrahimović has won it more than once besides him, and not consecutively.

Hazard has done it mostly by passing. He leads the assists with seventeen, one ahead of Lamine Yamal and Tomáš Rosický, and has eighteen goals of his own on top.

NR Elite are seventh, which is the odd part.`,
  },
  {
    season: 8,
    on: "2026-07-14",
    kicker: "Season 08 · Gameweek 9",
    badge: "VPL",
    crests: ["Blaze Dominion FC", "The Destroyers FC"],
    title: "Jan Koller scores six as Blaze Dominion win 11–1",
    excerpt: "The leaders stretch clear, and The Destroyers lose an eleventh from eleven.",
    body: `Blaze Dominion FC beat The Destroyers FC **11–1**, with six goals from **Jan Koller**, and lead the Premier League by three.

Blaze went top a Gameweek ago and have eight wins and two draws from eleven. Twenty-six points, and the meanest defence in the league at ten conceded — Mystic Spyder, in second, have let in sixteen and Star Vipers seventeen.

Koller takes the player of the week. It is his first of the season and, on this evidence, unlikely to be argued with.

The Destroyers FC have now played eleven league matches and lost eleven. They have scored seven and conceded fifty-six.`,
  },
  // A transfer-window piece belongs here, dated 2026-07-17, and was written and
  // then withdrawn: `roster_memberships` holds eleven moves and there were more
  // that have not reached the database yet, so an article counting them was
  // counting the ones we happen to know about. It goes back in once the rest
  // arrive — until then, nothing here states how many players moved.
  {
    season: 8,
    on: "2026-07-29",
    kicker: "Season 08 · Champions League",
    badge: "VCL",
    crests: ["The Hate Central FC", "Astral Warriors"],
    title: "The Hate Central FC knock out Astral Warriors",
    excerpt: "Beaten at home, and then 3–0 away at the most decorated club in the VFA.",
    body: `The Hate Central FC have put **Astral Warriors** out of the Champions League, 5–3 on aggregate.

It did not look like it after the first leg, which Astral won **3–2** away. The second leg finished **3–0** to The Hate Central, at Astral Warriors' place.

Astral Warriors have won more than any club in VFA history — three trophies, and no runner-up finish anywhere. The Hate Central FC are tenth in the Premier League with two wins from fifteen.

In the other playoff, Dream Fail Team beat Wretchedly Terrible FC 7–3 and then 3–0, which was rather more what the table suggested.`,
  },
  {
    season: 8,
    on: "2026-08-03",
    kicker: "Season 08 · Gameweek 13",
    badge: "VPL",
    crests: ["Blaze Dominion FC", "Astral Warriors"],
    title: "Blaze Dominion beat Astral 6–2 and go seven clear",
    excerpt: "Roy Makaay scores four; the leaders have lost once in sixteen.",
    body: `Blaze Dominion FC beat Astral Warriors **6–2**, with four goals from **Roy Makaay**, and lead the Premier League by seven points.

Blaze have played sixteen and lost one. Thirty-nine points, forty-seven scored, seventeen conceded — the fewest in the league by a distance, in a season where NR Elite in second have already let in thirty-seven.

Makaay takes the player of the week.

Behind them it is congested: NR Elite on thirty-two, Astral Warriors thirty-one, Dream Fail Team thirty, Mystic Spyder twenty-nine, Star Vipers CF and Invincible Gunners twenty-seven.`,
  },
  {
    season: 8,
    on: "2026-08-04",
    kicker: "Season 08 · Golden Boot",
    badge: "VPL",
    crests: ["Star Vipers CF", "Mystic Spyder"],
    title: "Torres goes past Ibrahimović at the top of the scoring charts",
    excerpt: "39 to 37, after trailing by five a month ago.",
    body: `**Fernando Torres** leads the association's scoring for the first time this season, on **39 goals** to Zlatan Ibrahimović's 37.

At the end of Gameweek 9 it was Ibrahimović 33, Torres 28. Four Gameweeks later it is the other way round.

Victor Osimhen of NR Elite is third on 31 and Ruud Gullit fourth on 26; nobody else has passed twenty-five. Between them the top three have scored 107 goals — about a sixth of everything scored in the season so far.

Six Gameweeks remain.`,
  },
  {
    season: 8,
    on: "2026-08-08",
    kicker: "Season 08 · Gameweek 14",
    badge: "VPL",
    crests: ["Star Vipers CF"],
    title: "Messi takes the player of the week, three weeks after the move",
    excerpt: "Signed from a club that had lost every match; now at one in the top five.",
    body: `**Lionel Messi** is player of the week, his first since joining Star Vipers CF in the window.

He arrived from The Destroyers FC, who at the time of the transfer had played eleven league matches and lost eleven. Star Vipers are fifth and have scored sixty-one, more than anyone above them.

Gameweek 14 produced twenty-nine goals in eight matches — the fewest of any Gameweek since the opening one.`,
  },
  {
    season: 8,
    on: "2026-08-13",
    kicker: "Season 08 · Gameweek 15",
    badge: "VPL",
    crests: ["The Destroyers FC", "The Hate Central FC"],
    title: "At the twenty-fifth attempt, The Destroyers FC win a match",
    excerpt: "3–0, and a clean sheet, after twenty-three defeats and a draw.",
    body: `**The Destroyers FC have won a football match.** 3–0, against The Hate Central FC, in their twenty-fifth game of the season.

The twenty-four before it read: twenty-three defeats and one draw — a 2–2 at Beast Era FC in Gameweek 12 that ended a run of twenty straight losses. They had conceded **117 goals**. They had been beaten 10–0, 11–1 and 10–1 in the space of seven Gameweeks, lost Messi, Mbappé and Rice in the transfer window, and taken one point all season.

This was 3–0, and a clean sheet, which they had not managed once.

They are still bottom and it does not change the season. It is the best afternoon anybody at that club has had in a very long time.`,
  },
  {
    season: 8,
    on: "2026-08-18",
    kicker: "Season 08 · Champions League",
    badge: "VCL",
    crests: ["Blaze Dominion FC", "Dream Fail Team"],
    title: "Both Champions League semi-finals are one goal apart",
    excerpt: "Blaze Dominion 2–1 NR Elite; Dream Fail Team 3–2 Mystic Spyder.",
    body: `Neither semi-final first leg settled anything.

**Blaze Dominion FC 2–1 NR Elite.** **Dream Fail Team 3–2 Mystic Spyder.** A single goal in each, and both second legs away.

Blaze Dominion lead the Premier League and have the best defence in it. NR Elite have scored more than anybody. Dream Fail Team and Mystic Spyder are level on points in the table.

The second legs are in Gameweek 17.`,
  },
  {
    season: 8,
    on: "2026-08-23",
    kicker: "Season 08 · Champions League",
    badge: "VCL",
    crests: ["Dream Fail Team", "NR Elite"],
    title: "Both semi-finals go to a decider",
    excerpt: "6–6 and 2–2 on aggregate, and neither could be separated over two legs.",
    body: `Both Champions League semi-finals finished level, and both needed a decider.

**Mystic Spyder 4–3 Dream Fail Team**, which made it **6–6** across the two legs after Dream Fail Team had won the first 3–2. **NR Elite 1–0 Blaze Dominion FC**, which made it **2–2** after Blaze won the first 2–1.

Dream Fail Team and NR Elite go through.

Two ties, four legs, sixteen goals, and neither settled in the two matches it was given. Blaze Dominion FC, who lead the Premier League and have conceded fewer than anyone in it, are out having scored two across the tie.`,
  },
  {
    season: 8,
    on: "2026-08-24",
    kicker: "Season 08 · Gameweek 17",
    badge: "VPL",
    crests: ["Blaze Dominion FC", "Scarlet Shield XI"],
    title: "Twelve goals: Blaze Dominion 7–5 Scarlet Shield XI",
    excerpt: "The highest-scoring match of the season, and four for Samuel Eto'o.",
    body: `Blaze Dominion FC beat Scarlet Shield XI **7–5**. Twelve goals, the most in any match this season, four of them from **Samuel Eto'o**, who takes the man of the match.

It is an unusual way for these two to meet. Blaze Dominion have conceded twenty-nine all season, fewer than anybody in the league — and five of those came in this one afternoon.

In eight seasons of VFA football only one match has ever produced more than twelve goals.`,
  },
  {
    season: 8,
    on: "2026-08-25",
    kicker: "Season 08 · Gameweek 17",
    badge: "VPL",
    crests: ["Blaze Dominion FC", "Astral Warriors"],
    title: "One point covers the top three",
    excerpt: "Blaze Dominion and Astral Warriors on 46, NR Elite on 45.",
    body: `The Premier League after Gameweek 17:

| | Club | P | GD | Pts |
|---|---|---|---|---|
| 1 | Blaze Dominion FC | 20 | +31 | 46 |
| 2 | Astral Warriors | 21 | +20 | 46 |
| 3 | NR Elite | 21 | +36 | 45 |
| 4 | Star Vipers CF | 21 | +36 | 39 |

Blaze Dominion have led since Gameweek 8 and were seven clear four Gameweeks ago. They have taken ten points from their last five and are still top, with a match in hand on both of the clubs beside them.

All three have won fourteen. NR Elite have the best goal difference of them and have scored seventy-seven, seventeen more than anyone else in the league. Astral Warriors have the worst of the three and are level on points regardless.

Star Vipers CF, seven back in fourth, can no longer reach them.`,
  },
  {
    season: 8,
    on: "2026-08-25",
    kicker: "Season 08 · Playmaker",
    badge: "VFA",
    crests: ["NR Elite", "Astral Warriors"],
    title: "Hazard has made more goals than all but four players have scored",
    excerpt: "29 assists, and the only man near the top of both lists.",
    body: `**Eden Hazard** leads the association for assists with **29** — four clear of Tomáš Rosický of Astral Warriors on 25, and six clear of Diego Maradona on 23.

Only four players this season have scored more goals than Hazard has made. He has twenty-eight of his own on top of that, which puts him fifth on the scoring lists as well, and he is the only player anywhere near the top of both.

Behind Maradona come Fernando Torres on 22 and Victor Osimhen on 20, who are first and third for goals. Rosický, second on this list, has scored four all season.

None of it was counted a year ago.`,
  },
  {
    season: 8,
    on: "2026-08-30",
    kicker: "Season 08 · Gameweek 18",
    badge: "VPL",
    crests: ["Blaze Dominion FC", "NR Elite"],
    title: "Blaze Dominion are champions by a point",
    excerpt: "49 to NR Elite's 48, and a second Premier League title.",
    body: `Blaze Dominion FC have won the Premier League, finishing on **49** points, one ahead of NR Elite.

| | Club | P | GD | Pts |
|---|---|---|---|---|
| 1 | Blaze Dominion FC | 22 | +34 | 49 |
| 2 | NR Elite | 22 | +38 | 48 |
| 3 | Astral Warriors | 22 | +19 | 46 |
| 4 | Dream Fail Team | 22 | +17 | 42 |

Blaze went into the final Gameweek level on points with Astral Warriors and one ahead of NR Elite, with a match in hand. They won **5–1** away at The Destroyers FC, with **Roy Makaay** man of the match, and lost **2–1** at Dream Fail Team. The first result was enough.

NR Elite won **3–1** at Star Vipers CF, with two from **Andy Cole** and two assists for **Eden Hazard**. They finish with the most goals in the league, 80, and the best goal difference, and are second by one point. Astral Warriors lost **2–1** to Invincible Gunners and finish third.

It is Blaze Dominion's second league title, after Season 6, and comes a season after they finished runners-up.`,
  },
  {
    season: 8,
    on: "2026-08-31",
    kicker: "Season 08 · Gameweek 18",
    badge: "VPL",
    crests: ["The Destroyers FC"],
    title: "The Destroyers FC finish on five points",
    excerpt: "One win, two draws, and a hundred goals conceded.",
    body: `The Destroyers FC end the season bottom of the Premier League with **5** points from 22 matches: one win, two draws and nineteen defeats.

They conceded **100** goals, an average of more than four a match, and scored 22. Their only win, 3–0 with a clean sheet, came at the twenty-fifth attempt.

Above them, The Hate Central FC finish on 10, Beast Era FC on 15 and Wretchedly Terrible FC on 16. Wretchedly Terrible won 3–0 at Beast Era FC on the final day.`,
  },
  {
    season: 8,
    on: "2026-09-04",
    kicker: "Season 08 · Champions League final",
    badge: "VCL",
    crests: ["NR Elite", "Dream Fail Team"],
    title: "NR Elite win the Champions League",
    excerpt: "5–0 against Dream Fail Team, and their first trophy.",
    body: `NR Elite beat Dream Fail Team **5–0** in the final. **Eden Hazard** is man of the match. The scorers were not recorded.

They got there the long way. NR Elite were unbeaten in the league phase and topped it on 16 points. Their semi-final with Blaze Dominion FC finished 2–2 over two legs and went to a decider, which NR Elite won **6–4**: Hazard scored three and set up three more. Dream Fail Team reached the final through a 3–1 decider against Mystic Spyder, with two from **Ruud Gullit**.

It is NR Elite's first honour in the VFA record. It is the sixth Champions League, and they are its fifth different winner.

Blaze Dominion FC beat Mystic Spyder 2–1 for third place, with **Jan Koller** man of the match. NR Elite also finish second in the league, by one point.`,
  },
  {
    season: 8,
    on: "2026-09-04",
    kicker: "Season 08 · Review",
    badge: "VFA",
    crests: ["Star Vipers CF", "NR Elite"],
    title: "Season 8 in numbers",
    excerpt: "Torres wins the Golden Boot; Hazard tops the assists.",
    body: `**184** matches, **853** goals, **4.64** a match.

- **Golden Boot, Premier League:** Fernando Torres (Star Vipers CF), **36**, ahead of Victor Osimhen on 30.
- **Top scorer, Champions League:** Zlatan Ibrahimović (Mystic Spyder), **20**.
- **All competitions:** Torres **45**, Ibrahimović 43, Osimhen 39.
- **Assists:** Eden Hazard (NR Elite), **31**, ahead of Tomáš Rosický on 25.
- **Most man-of-the-match awards:** Torres, **12**.

These are the figures as recorded. Scorers were not entered for eight of the season's last nine matches, so the totals may still change.`,
  },
  // --- Season 8 club reviews: one per club, all dated the season's last day.
  // Player figures count only what a player did for that club; several moved
  // mid-season. Each piece says how much of its own scoring went unrecorded.
  {
    season: 8,
    on: "2026-09-04",
    kicker: "Season 08 · Club review",
    badge: "VFA",
    crests: ["Blaze Dominion FC"],
    title: "Blaze Dominion FC: a title, a third place and 99 goals",
    excerpt: "Fourteen league matches unbeaten, and Eto'o in both columns.",
    body: `| | P | W | D | L | GF | GA | Pts | Pos |
|---|---|---|---|---|---|---|---|---|
| Premier League | 22 | 15 | 4 | 3 | 66 | 32 | 49 | **1st** |
| Champions League, league phase | 6 | 3 | 1 | 2 | 18 | 13 | 10 | 4th |
| All competitions | 34 | 22 | 5 | 7 | 99 | 55 | | |

**Champions.** Blaze Dominion FC won the Premier League by one point, their second title after Season 6. They went fourteen league matches without defeat, and lost one of eleven at home, where they scored 41.

No club scored more in a match all season than their **11–1** against The Destroyers FC in Gameweek 9.

**In the Champions League** they beat The Hate Central FC 7–1 on aggregate in the quarter-final, drew 2–2 with NR Elite over the semi-final's two legs and lost the decider 6–4. They beat Mystic Spyder 2–1 for third place.

**Samuel Eto'o** scored 22 and made 16, and was man of the match nine times. Jan Koller scored 16, Roy Makaay 11 and Francesco Totti 10. Koller and Makaay were each a Player of the Week.

Scorers were not recorded in 7 of their 34 matches, so the player figures are as recorded.`,
  },
  {
    season: 8,
    on: "2026-09-04",
    kicker: "Season 08 · Club review",
    badge: "VFA",
    crests: ["NR Elite"],
    title: "NR Elite: a trophy, and a point short of a double",
    excerpt: "113 goals, the most of any club, and six Players of the Week.",
    body: `| | P | W | D | L | GF | GA | Pts | Pos |
|---|---|---|---|---|---|---|---|---|
| Premier League | 22 | 15 | 3 | 4 | 80 | 42 | 48 | **2nd** |
| Champions League, league phase | 6 | 5 | 1 | 0 | 20 | 9 | 16 | **1st** |
| All competitions | 32 | 23 | 4 | 5 | 113 | 57 | | |

**Champions League winners**, beating Dream Fail Team 5–0 in the final after topping the league phase unbeaten. Their semi-final with Blaze Dominion FC finished 2–2 over two legs, and they won the decider 6–4.

**Second in the league**, one point behind Blaze Dominion, with the most goals, 80, and the best goal difference, +38. They had a run of seven straight league wins and eleven without defeat. The heaviest defeat came early: 6–0 at Mystic Spyder in Gameweek 3.

Their **113 goals** in all competitions are the most of any club.

**Victor Osimhen** scored 39 and made 20. **Eden Hazard** scored 28 and made 31, more assists than anyone, and was man of the match nine times. Ousmane Dembélé scored 12. NR Elite had six Players of the Week, more than any other club: Hazard three times, Osimhen twice and Dembélé once.

Scorers were not recorded in 4 of their 32 matches.`,
  },
  {
    season: 8,
    on: "2026-09-04",
    kicker: "Season 08 · Club review",
    badge: "VFA",
    crests: ["Astral Warriors"],
    title: "Astral Warriors: third, and unbeaten at home",
    excerpt: "Nine wins and two draws at home, and Rosický's 25 assists.",
    body: `| | P | W | D | L | GF | GA | Pts | Pos |
|---|---|---|---|---|---|---|---|---|
| Premier League | 22 | 14 | 4 | 4 | 53 | 34 | 46 | **3rd** |
| Champions League, league phase | 6 | 3 | 1 | 2 | 12 | 9 | 10 | 6th |
| All competitions | 30 | 18 | 5 | 7 | 68 | 48 | | |

**Unbeaten at home.** Astral Warriors won nine and drew two of their eleven league matches at home, scoring 29 and conceding 12. Away they won five and lost four.

They were level on points at the top going into the final Gameweek, and a 2–1 defeat at Invincible Gunners left them third. Their best result was **7–3** against Scarlet Shield XI; the heaviest defeat was 6–2 at Blaze Dominion FC.

**In the Champions League** they went out in the quarter-final playoff to The Hate Central FC, 5–3 on aggregate: a 3–2 win away, then a 3–0 defeat at home.

**Adriano** scored 19 and **Diego Forlán** 18, and they were man of the match five times each. **Tomáš Rosický** made 25 assists, the second-most of any player.

Scorers were not recorded in 3 of their 30 matches.`,
  },
  {
    season: 8,
    on: "2026-09-04",
    kicker: "Season 08 · Club review",
    badge: "VFA",
    crests: ["Dream Fail Team"],
    title: "Dream Fail Team: fourth, finalists, and 101 goals",
    excerpt: "Thirty-six matches, more than anyone, and 36 goals for Gullit.",
    body: `| | P | W | D | L | GF | GA | Pts | Pos |
|---|---|---|---|---|---|---|---|---|
| Premier League | 22 | 13 | 3 | 6 | 61 | 44 | 42 | **4th** |
| Champions League, league phase | 6 | 3 | 1 | 2 | 18 | 14 | 10 | 5th |
| All competitions | 36 | 21 | 4 | 11 | 101 | 75 | | |

**Champions League finalists.** Dream Fail Team played thirty-six matches, more than any other club, and the Champions League is why. They beat Wretchedly Terrible FC 10–3 on aggregate in the playoff and Star Vipers CF 3–2 over the quarter-final, drew 6–6 with Mystic Spyder over the semi-final's two legs and won the decider 3–1. The final was lost 5–0 to NR Elite.

**Fourth in the league**, and strong at the end: four wins from their last five, the last of them 2–1 against the champions, Blaze Dominion FC. Their biggest win was **10–1** against The Destroyers FC; the heaviest defeat was 6–0 at home to NR Elite.

**Ruud Gullit** scored 36 and made 16. Lautaro Martínez scored 22 and was man of the match seven times. **Diego Maradona** scored 18 and made 23. Maradona and Gullit were each a Player of the Week.

Scorers were not recorded in 5 of their 36 matches.`,
  },
  {
    season: 8,
    on: "2026-09-04",
    kicker: "Season 08 · Club review",
    badge: "VFA",
    crests: ["Invincible Gunners"],
    title: "Invincible Gunners: fifth, and better away than at home",
    excerpt: "Two defeats in eleven away from home, and seventeen for Pelé.",
    body: `| | P | W | D | L | GF | GA | Pts | Pos |
|---|---|---|---|---|---|---|---|---|
| Premier League | 22 | 12 | 4 | 6 | 42 | 34 | 40 | **5th** |
| Champions League, league phase | 6 | 2 | 0 | 4 | 10 | 13 | 6 | 9th |
| All competitions | 28 | 14 | 4 | 10 | 52 | 47 | | |

**Better on the road.** Invincible Gunners took 21 points away from home, winning six, drawing three and losing two, and 19 at home, where they lost four. They kept five league clean sheets.

They had a run of five straight league wins, and beat Astral Warriors 2–1 on the final day. The biggest win was **4–0** against The Destroyers FC; the heaviest defeat was 4–0 at home to Scarlet Shield XI.

**In the Champions League** six points left them ninth in the league phase, out before the knockout rounds.

**Pelé** scored 17 and made 9. Eric Cantona and Cristiano Ronaldo scored eight each, and Cantona was man of the match five times.

Scorers were not recorded in 3 of their 28 matches.`,
  },
  {
    season: 8,
    on: "2026-09-04",
    kicker: "Season 08 · Club review",
    badge: "VFA",
    crests: ["Star Vipers CF"],
    title: "Star Vipers CF: Torres, and not a single draw",
    excerpt: "Thirty matches, nineteen wins, eleven defeats, and 45 for Torres.",
    body: `| | P | W | D | L | GF | GA | Pts | Pos |
|---|---|---|---|---|---|---|---|---|
| Premier League | 22 | 13 | 0 | 9 | 72 | 38 | 39 | **6th** |
| Champions League, league phase | 6 | 5 | 0 | 1 | 16 | 6 | 15 | 3rd |
| All competitions | 30 | 19 | 0 | 11 | 90 | 47 | | |

**No draws.** Star Vipers CF played thirty matches and drew none of them, in any competition. They won eight of eleven league matches away and five of eleven at home, and scored in every league match they played.

Their goal difference of +34 is the joint second-best in the league, but nine defeats left them sixth. The biggest win was **10–0** against The Destroyers FC; the heaviest defeat, 5–3 at Wretchedly Terrible FC.

**In the Champions League** they were third in the league phase and went out in the quarter-final to Dream Fail Team, 3–2 on aggregate.

**Fernando Torres** scored 45, more than anyone in the association, won the Premier League's Golden Boot with 36, made 23 more and was man of the match twelve times, also the most of anyone. He was Player of the Week twice, and Lionel Messi once after arriving mid-season.

Scorers were not recorded in 1 of their 30 matches.`,
  },
  {
    season: 8,
    on: "2026-09-04",
    kicker: "Season 08 · Club review",
    badge: "VFA",
    crests: ["Mystic Spyder"],
    title: "Mystic Spyder: the best defence, seventh in the table",
    excerpt: "Thirty conceded, the fewest in the league, and 43 for Ibrahimović.",
    body: `| | P | W | D | L | GF | GA | Pts | Pos |
|---|---|---|---|---|---|---|---|---|
| Premier League | 22 | 11 | 4 | 7 | 62 | 30 | 36 | **7th** |
| Champions League, league phase | 6 | 5 | 0 | 1 | 30 | 7 | 15 | 2nd |
| All competitions | 32 | 17 | 4 | 11 | 100 | 48 | | |

**The meanest defence.** Mystic Spyder conceded 30 league goals, fewer than anyone, and had the league's fourth-best goal difference, +32. They were never beaten by more than two goals in any competition. Seven defeats and a one-point deduction — a player named in the lineup who was not in the squad — left them seventh on 36.

Their biggest wins were **9–0** against The Hate Central FC in the Champions League and **9–1** against Wretchedly Terrible FC in the league.

**In the Champions League** they were second in the league phase, drew 6–6 with Dream Fail Team over the semi-final's two legs, lost the decider 3–1 and lost the third-place match 2–1 to Blaze Dominion FC.

**Zlatan Ibrahimović** scored 43, second only to Torres, and 20 in the Champions League, more than anyone there; he was man of the match ten times and Player of the Week twice. **Lamine Yamal** scored 20 and made 19; Serhou Guirassy scored 19.

Scorers were not recorded in 3 of their 32 matches.`,
  },
  {
    season: 8,
    on: "2026-09-04",
    kicker: "Season 08 · Club review",
    badge: "VFA",
    crests: ["Scarlet Shield XI"],
    title: "Scarlet Shield XI: 63 scored, 58 conceded",
    excerpt: "Eighth, the most open games in the league, and 21 for David Villa.",
    body: `| | P | W | D | L | GF | GA | Pts | Pos |
|---|---|---|---|---|---|---|---|---|
| Premier League | 22 | 8 | 5 | 9 | 63 | 58 | 28 | **8th** |
| Champions League, league phase | 6 | 1 | 1 | 4 | 14 | 24 | 4 | 11th |
| All competitions | 28 | 9 | 6 | 13 | 77 | 82 | | |

**Goals at both ends.** Scarlet Shield XI scored 63 league goals and conceded 58, the fourth-most of each in the league. They were the other half of the season's twelve-goal match, a 7–5 defeat at Blaze Dominion FC.

They were better away from home, with five wins in eleven, than at home, with three. The biggest win was **8–1** at Wretchedly Terrible FC; the heaviest defeat, 8–2 at Star Vipers CF. A one-point deduction, for a Smart Assist video that was not in order, left them on 28.

**In the Champions League** four points left them eleventh in the league phase.

**David Villa** scored 21, and Luis Suárez 9.

Scorers were not recorded in 9 of their 28 matches, more than for any other club, so their player figures are the least complete.`,
  },
  {
    season: 8,
    on: "2026-09-04",
    kicker: "Season 08 · Club review",
    badge: "VFA",
    crests: ["Wretchedly Terrible FC"],
    title: "Wretchedly Terrible FC: ninth, and a playoff",
    excerpt: "Sixteen points, a Champions League playoff, and Del Piero's 14.",
    body: `| | P | W | D | L | GF | GA | Pts | Pos |
|---|---|---|---|---|---|---|---|---|
| Premier League | 22 | 4 | 4 | 14 | 42 | 80 | 16 | **9th** |
| Champions League, league phase | 6 | 2 | 0 | 4 | 14 | 15 | 6 | 8th |
| All competitions | 30 | 6 | 4 | 20 | 59 | 105 | | |

**Ninth.** Wretchedly Terrible FC, the Season 2 champions, won four league matches, the same number home and away, and conceded 80, the second-most in the league. Their best run was five league matches without defeat; their heaviest defeat, 9–1 at Mystic Spyder.

They finished with a 3–0 win at Beast Era FC on the final day.

**In the Champions League** eighth place in the league phase took them into the quarter-final playoff, where Dream Fail Team beat them 10–3 on aggregate. Their biggest win of the season came in that competition, **5–0** against The Destroyers FC.

**Alessandro Del Piero** scored 14 and made 11. Pierre-Emerick Aubameyang scored 9 and George Best 8; Best was Player of the Week once.

Scorers were not recorded in 3 of their 30 matches.`,
  },
  {
    season: 8,
    on: "2026-09-04",
    kicker: "Season 08 · Club review",
    badge: "VFA",
    crests: ["Beast Era FC"],
    title: "Beast Era FC: every win came away from home",
    excerpt: "No home win in eleven, four away, and eleven for El-Hadji Diouf.",
    body: `| | P | W | D | L | GF | GA | Pts | Pos |
|---|---|---|---|---|---|---|---|---|
| Premier League | 22 | 4 | 3 | 15 | 24 | 51 | 15 | **10th** |
| Champions League, league phase | 6 | 1 | 1 | 4 | 12 | 20 | 4 | 10th |
| All competitions | 28 | 5 | 4 | 19 | 36 | 71 | | |

**Nothing at home.** Beast Era FC did not win a league match at home: two draws and nine defeats in eleven. All four of their league wins came away, and thirteen of their fifteen points.

They failed to score in seven league matches and went eleven without a win. The biggest win was **3–0** at The Hate Central FC; the heaviest defeat, 6–2 at home to NR Elite. Their most open match was a 4–4 draw with Scarlet Shield XI in the Champions League, where they finished tenth in the league phase.

**El-Hadji Diouf** scored 11 and Dimitar Berbatov 5. Berbatov and Omar Marmoush made five assists each.

Scorers were not recorded in 3 of their 28 matches.`,
  },
  {
    season: 8,
    on: "2026-09-04",
    kicker: "Season 08 · Club review",
    badge: "VFA",
    crests: ["The Hate Central FC"],
    title: "The Hate Central FC: eleventh, and Champions League quarter-finalists",
    excerpt: "The fewest goals in the league, and Astral Warriors knocked out.",
    body: `| | P | W | D | L | GF | GA | Pts | Pos |
|---|---|---|---|---|---|---|---|---|
| Premier League | 22 | 2 | 4 | 16 | 21 | 65 | 10 | **11th** |
| Champions League, league phase | 6 | 3 | 0 | 3 | 6 | 17 | 9 | 7th |
| All competitions | 32 | 6 | 4 | 22 | 33 | 92 | | |

**Two seasons in one.** In the league The Hate Central FC won two matches, scored 21 goals, the fewest of any club, and failed to score in eleven of their twenty-two. They lost their last five.

In the Champions League they won three of six in the league phase and finished seventh, then knocked out **Astral Warriors**, who finished third in the league: 5–3 on aggregate, after winning the second leg 3–0 away. Blaze Dominion FC ended it in the quarter-final, 7–1 over two legs. The heaviest defeat was 9–0 at Mystic Spyder.

**Erling Haaland** and **Kylian Mbappé** scored six each, and Haaland was man of the match three times.

Scorers were not recorded in 3 of their 32 matches.`,
  },
  {
    season: 8,
    on: "2026-09-04",
    kicker: "Season 08 · Club review",
    badge: "VFA",
    crests: ["The Destroyers FC"],
    title: "The Destroyers FC: one win in twenty-eight",
    excerpt: "Fourteen league defeats in a row, and 126 conceded in all.",
    body: `| | P | W | D | L | GF | GA | Pts | Pos |
|---|---|---|---|---|---|---|---|---|
| Premier League | 22 | 1 | 2 | 19 | 22 | 100 | 5 | **12th** |
| Champions League, league phase | 6 | 0 | 0 | 6 | 3 | 26 | 0 | 12th |
| All competitions | 28 | 1 | 2 | 25 | 25 | 126 | | |

**One win.** The Destroyers FC won one match all season, **3–0** against The Hate Central FC in Gameweek 15, their only clean sheet. They lost fourteen league matches in a row and went seventeen without a win.

They did not win away from home, where they conceded 61 in eleven league matches. The heaviest defeat was 11–1 at Blaze Dominion FC. In the Champions League they lost all six, scoring three.

**Julián Álvarez** scored 4. Lionel Messi scored 3 before moving to Star Vipers CF.

Scorers were not recorded in 5 of their 28 matches.`,
  },
];

/**
 * The slug an article gets, and the one the gate looks it up by.
 *
 * The project's rule, not one of our own. This file used to slug its own way \u2014
 * truncating at sixty characters and turning `10\u20131` into `10-1` \u2014 and the admin
 * dialog recomputes a slug on every save, so the first article somebody edited
 * came back with a different URL and the seeder no longer recognised it as the
 * same piece. One rule, and `scripts/lib/slug.mjs` is it.
 */
export const slugOf = slugify;

/**
 * The moment an article is dated, as stored.
 *
 * `on` wins where it is given. The older seasons have no calendar of their own,
 * so their pieces are placed by `at` — a fraction of the way through a
 * reconstructed window. Season 8 has real Gameweeks, so its pieces name the day
 * they happened instead of being spread evenly across a guess.
 */
export const publishedAtOf = (article) =>
  article.on
    ? `${article.on}T12:00:00.000Z`
    : `${during(article.season, article.at)}T12:00:00.000Z`;

/** The small line above the headline on the cover. */
export const kickerOf = (article) =>
  article.kicker ?? (article.season === 8 ? "VFA Archive" : `Season 0${article.season}`);

# Suggestions — what could make this a top-tier football site

> **Closed record — every box below was answered in August 2026, and what was
> approved is built.** Kept because the answers are the reasoning behind a
> great deal of what the site does and does not do. For open work, see
> [next.md](./next.md).
>
> **How it was used.** Every suggestion ends with an answer box. Jawadur wrote
> in them — Bangla or English — and only what was approved got built.
>
> **কীভাবে ব্যবহার করবেন।** প্রতিটা প্রস্তাবের নিচে উত্তরের ঘর আছে। বাংলা বা ইংরেজি —
> যেটা সহজ। শুধু `হ্যাঁ` / `না` / `পরে` লিখলেও চলবে। আপনার উত্তর পড়ে কেবল
> অনুমোদিত জিনিসগুলোই বানাব, আপনার দেওয়া ক্রমে।
>
> The document is in English because every other file in `docs/` is, and this
> one will sit beside them.

---

## 0 · Where the project actually stands

I read the schema, all 42 routes, the public data layer, the audit docs and the
asset folder before writing this. The short version: **the engine is finished
and the shop window is not.** Standings, tie-breaks, aggregates, the permission
boundary, the rulebook CMS, the audit trail — all built, all tested. What is
thin is everything a visitor sees and everything that makes a site feel like a
product rather than an admin tool with a public face.

That is a good position to be in. The expensive half is done.

Three things I noticed that are worth saying before the list:

1. **`docs/audit/03-defects-and-risks.md` is stale.** It still lists B1, B4, B9
   and P3 as open; B1 and B9 are fixed, B4 was resolved by deleting the column,
   and P3 is wrong — the logos are 16–20KB webp now, not 1.3MB PNGs. Someone
   reading that file today would be misled about the state of the project.
   _Suggested: one pass to mark what is fixed, delete what no longer applies._

2. ~~**`players.rating` (1–120) exists in the database and nothing reads or
   writes it.**~~ **Wrong — I made a mistake here.** The column was dropped in
   migration `0007_drop_player_rating.sql` and is gone from the live database
   and the generated types. I read `0001_schema.sql` and did not check the
   twelve migrations after it. Nothing to do; the answer below is already the
   state of things.

3. **`public/logos/VFA_banner.webp` is a wide hero lockup that no page uses.**
   It was made for something. See §A1.

> **Your answer / আপনার উত্তর: audit doc update korte paro, player rating dorkar nei, delete kore daw, banner ta homepage a use korte paro**

---

## A · The homepage

Today it is: a brand band → the current Gameweek → four competition tiles →
latest news → the VPL top of the table. That is a competent structure. It is
not yet a front page anyone would open twice a day.

### A1 · Give the top of the page a picture

Right now the first screen is a navy gradient band with a 56px logo. Every
league site you would call "top" opens with an **image** — a match, a
celebration, the champion lifting something.

Two options, and I lean to the second:

- **Cheap:** use `VFA_banner.webp`, which already exists and is unused, as a
  background behind the hero band, dimmed under a gradient so the text stays
  readable.
- **Better:** make the hero the **featured story** — the newest published
  article with a cover image, full-bleed, headline over it, with the season
  badge and Gameweek deadline as a strip underneath. When there is no article
  with a cover, it falls back to the band we have now.

The second costs nothing extra to run (news is already fetched and cached) and
turns the home page into something that changes when the league does.

**Effort:** small. **Needs from you:** nothing, unless you want a specific
photo.

> **Your answer / আপনার উত্তর: banner ta use koro, r try koro home page k koto sundor kore tola jay**
> <!-- -->

### A2 · A live countdown to the Gameweek deadline

The deadline is already on screen as a date. A counter that reads
**"Deadline in 2 days 4 hours"** is the single cheapest thing that makes a site
feel alive, and it is the number managers actually care about.

It has to be a client component that ticks, and it must render the plain date
on the server first so it is correct before JavaScript loads and does not shift
the layout when it hydrates.

**Effort:** small.

> **Your answer / আপনার উত্তর: ha eta dekhaw, r sathe try koro timer style a deadline ta dekhate parle valo hobe, jemon din na dekhiye hour min sec evabe ebong timer coundown cholte thakbe**
> <!-- -->

### A3 · Top scorers on the front page

`getLeaderboard()` already exists, is already cached, and is not on the
homepage. Three or five rows — crest, player, goals — under the heading "Golden
Boot race", linking to `/stats`.

This is the highest value-per-line item in the whole document. The data is
built; it is simply not shown where people look.

**Effort:** tiny.

> **Your answer / আপনার উত্তর: ha eta dekhaw, but full list na top 5 ta dekhaw, and ektu attractve kore banate hobe, r club er crest use korish**
> <!-- -->

### A4 · Form and streaks — "who is hot"

`getFormGuides()` exists too. A strip of the three clubs on the best run and
the three on the worst, as W/D/L pills, is the kind of thing that gets people
arguing — which is what a league site is for.

**Effort:** small.

> **Your answer / আপনার উত্তর: ha eta dekhaw, r top 3 ta dekhaw, ektu attractve kore banate hobe, r eta tournament wise alada na dekhiye combined ekta dekhaw, r club er crest use korish**
> <!-- -->

### A5 · The champion's shelf

When a season closes, honours are recorded. The homepage never mentions them. A
single quiet row — "Season 08 champions: _club_" with the trophy gold used
exactly once — gives the site a memory.

**Effort:** tiny.

> **Your answer / আপনার উত্তর: last season er ekta stats card dekhale val hoy, but akhon to ager season gulo add nei so akhon data nei, system kore rakhte paro. pore ami data dile dekhabe**
> <!-- -->

### A6 · Section order

If you take A1–A5, my suggested order is:

1. Featured story (hero)
2. Current Gameweek — results and next up _(unchanged)_
3. Top scorers + form, side by side
4. League snapshot _(unchanged)_
5. Competition tiles _(unchanged, moved down)_
6. More news
7. Champions strip

The reasoning: the Gameweek is why people come, the argument-starters
(scorers, form) hold them, and the competition tiles are navigation — which
belongs below the things worth reading, not above them.

> **Your answer / আপনার উত্তর: dekho jei order a dile banale val lagbe but ektuattractive kore banate hobe **
> <!-- -->

---

## B · New features worth adding

### B1 · Match pages ★

**This is the biggest single gap on the public site.** A match is the atomic
unit of a football league and it has no page of its own. You can see a match
card in a list, and that is all — there is nowhere to link to, nowhere to send
someone, nothing to share.

A match page would hold: the two clubs and the score at full size, the
competition and round, the scorers and assisters (already stored in
`player_match_stats`), both legs and the aggregate for a tie, penalties, and
the two clubs' recent form going in.

Everything on that list is already in the database. It has no page.

**Effort:** medium. **Value:** the highest on this document.

> **Your answer / আপনার উত্তর: baniye felo eta **
> <!-- -->

### B2 · Head-to-head

The tie-break engine already computes head-to-head in SQL. As a _feature_ it
does not exist: you cannot ask "how do Real Madrid and Juventus compare".

A small block on the match page, and a comparison on a club page, both drawn
from matches already recorded.

**Effort:** small once B1 exists.

> **Your answer / আপনার উত্তর: eta akhn dorkar nei, pura site ready howar por eta optional**
> <!-- -->

### B3 · Global search

Eleven items in the top nav, and no way to type "Karim" and find him. One
search box that reaches clubs, players, managers and articles would do more for
navigation than any menu rearrangement.

The per-list searches I built this week are the pieces; this joins them.

**Effort:** medium.

> **Your answer / আপনার উত্তর: ha banaw**
> <!-- -->

### B4 · Social share cards (dynamic OG images)

Right now every link shared to WhatsApp, Discord or Facebook shows the same
generic card. Next can generate an image per page — the two crests and the
score for a match, the crest and name for a club, the cover for an article.

This is what makes a link _look_ like it came from a real site, and it is
almost entirely mechanical work.

**Effort:** medium. **Visible everywhere the league is discussed.**

> **Your answer / আপনার উত্তর: eta apatoto bad rakho, eta niye further discus korte hobe, pore amake mone koriye dio**
> <!-- -->

### B5 · Player and club season-by-season history

`roster_memberships` and `season_team_snapshots` already record who was where,
under the name they had at the time. Nothing displays it. A player page could
show which club they played for each season; a club page could show its finish
in each season it has entered.

**Effort:** small–medium. **Gets better every season.**

> **Your answer / আপনার উত্তর: eta dorkar nei, r ami vabsi j team gulor puraton squad dekhano ta val lagbe na, just current season er ta dekhabo. but system ta akhoni bad dio na.. pore mone koriye dio**
> <!-- -->

### B6 · Manager pages worth visiting

A manager page is currently a name, a photo and a club. Managers are the
personalities of an eFootball league. Win rate, seasons managed, trophies,
biggest win, the clubs they have run — all derivable from what is stored.

**Effort:** small–medium.

> **Your answer / আপনার উত্তর: apatoto dorkar nei, but system ta akhoni bad dio na.. pore mone koriye dio**
> <!-- -->

### B7 · An installable app (PWA)

A `manifest.json` and an icon set turn the site into something a manager can
add to their phone home screen and open like an app. It is about twenty lines
and it changes how the site feels to the people who use it most.

Offline support is a much larger job and I would not do it — just the install.

**Effort:** tiny.

> **Your answer / আপনার উত্তর: etaw amake pore mone koriye dio, karon eta korar age arekta mobile responsiveness er test korte hobe**
> <!-- -->

### B8 · Live match day

Matches carry a `live` status that nothing does anything special with. On a
match day the homepage could poll — or subscribe through Supabase Realtime — so
scores update without a refresh.

I would want to know first whether results are entered _during_ the round or
all at once afterwards. If they are entered afterwards, this is decoration and
I would skip it.

**Effort:** medium. **Depends on your answer below.**

> **Your answer — match gulo match ses hole ekbare enter dewa hoy so live ststus er kaj ta nei apatoto**
> <!-- -->

### B9 · Discipline: cards and suspensions

Nothing records yellow or red cards. If VFA has any disciplinary rules — and
the rulebook suggests it does, given the points adjustments — then cards,
accumulated bans, and a "suspended this Gameweek" list are a real feature.

This one needs a migration, so I would want to be sure it matters before
building it.

> **Your answer — does VFA track cards or bans at all?** nah dorkar nei eta
> <!-- -->

### B10 · Man of the match / Team of the week

Purely editorial, entirely optional, and the sort of thing that makes a league
feel curated rather than generated. An admin picks; the site shows it on the
homepage and the match page.

**Effort:** medium (needs a small table and an admin screen).

> **Your answer / আপনার উত্তর: player of the match and player of the week dewa hoy, but eta niye pore discuss korbo, mone koriye dio**
> <!-- -->

---

## C · Making it look like a top site

The redesign has done the structural work: one type scale, a real surface ramp,
competition colour, measured contrast. What is missing is the layer above
that — the things that read as _craft_.

### C1 · Real photography or artwork

The honest truth: **no amount of CSS makes a site look premium when every
surface is a flat rectangle.** Top league sites lean on photography. VFA has
crests and no images.

Options, cheapest first: club crests as large faded background art on club
pages; generated gradient art per competition; eFootball screenshots if
managers will submit them; commissioned key art per season.

This is the one item on this list where the bottleneck is not code.

> **Your answer — can you get images? Screenshots, artwork, anything? nah, image background dorkar nei**
> <!-- -->

### C2 · Motion, used sparingly

The tokens are already there (`--duration-entry`, `--ease`) and almost nothing
uses them. Worth having: cards fading up as a list appears, the score counting
up on a match page, a subtle sheen on the champion row. All of it already
respects `prefers-reduced-motion` through the block in `globals.css`.

Not worth having: anything that moves while you are trying to read a table.

**Effort:** small.

> **Your answer / আপনার উত্তর: emon kichu apatoto dorkar nei**
> <!-- -->

### C3 · The standings table deserves better

It is the most-read page on the site and it is a plain table. Worth adding:
qualification and relegation bands as coloured left edges with a key beneath,
position movement arrows against last Gameweek, the club's form inline, and a
row that highlights on hover across its full width.

**Effort:** small–medium. Position movement needs one small table to remember
last week's ranks.

> **Your answer / আপনার উত্তর: etaw apatoto dorkar nei**
> <!-- -->

### C4 · Empty states that offer something

They currently say what is absent — "No fixtures published yet." A good empty
state says what to do instead: "No fixtures yet. The last round's results are
here →".

**Effort:** tiny, spread over a dozen files.

> **Your answer / আপনার উত্তর: ha koro eta**
> <!-- -->

### C5 · Trim the top navigation

Eleven items. Fixtures, Schedule and Results are three links to closely related
things; Seasons, Honours and Rules are reference material, not daily
navigation.

Suggested: **News · Competitions · Matches · Standings · Teams · Stats**, with
Seasons/Honours/Rules moved to the footer or a "More" menu. Fewer, larger,
easier to hit on a phone.

This changes labels, which you asked me not to do before — so it is a question,
not a plan.

> **Your answer — may I regroup the nav? / ন্যাভ গুছিয়ে দেব?** ha eta guchiye daw, sob option nav a thakte hobe but eguloke group kore kore dite paro, jeno ekta tap er niche sub tap er moto hoy.. r fotter ew kichu add kore dite paro jate footer taw ekta dedicated section mone hoy.
> <!-- -->

### C6 · A footer worth having

The footer is currently one thin line. A real one — competitions, the archive,
the rulebook, social links, "last updated" — costs nothing and is where the
links removed from the nav in C5 would live.

**Effort:** tiny.

> **Your answer / আপনার উত্তর: ha etai bollam, footer ta ektu detailed kore daw**
> <!-- -->

---

## D · Data the site cannot show yet

These are schema questions, not design ones. Each needs a decision from you
before any of it is worth building.

### D1 · Matches have no date or time

There is no kickoff column. Everything is ordered by when the fixture was
_created_, and the only time signal anywhere is the Gameweek deadline.

If VFA genuinely schedules by Gameweek and nothing else, this is fine and I
will note it as settled. If matches are actually played at specific times, then
this blocks: kickoff times on cards, a real calendar, "today's matches", and
sorting fixtures by when they are played rather than when they were typed in.

> **Your answer — does a match have its own date and time, or only a Gameweek?** date time dorkar nei, only gameweek
> <!-- -->

### D2 · ~~`players.rating` is dead~~ — my error, already resolved

I claimed the column exists and is unused. It does not exist: migration
`0007_drop_player_rating.sql` dropped it, for the reason you gave — the
in-game rating is not part of what VFA tracks. Verified against the live
database, which answers `column players.rating does not exist`.

The mistake was reading the original schema file and not the migrations that
followed it. Nothing to build or delete.

> **Your answer — use it or remove it?** etaw dorkar nei
> <!-- -->

### D3 · Appearances are not recorded

`player_match_stats` records goals and assists, but only for players who
_scored or assisted_. Nobody records who played. So "appearances" cannot be
shown, minutes cannot be shown, and goals-per-game cannot be computed.

The fix is a lineup per match, which is real admin work at entry time. Worth it
only if you want per-90 statistics.

> **Your answer — do you want appearances / lineups?** dorka nei
> <!-- -->

---

## E · Technical and operational

### E1 · Error tracking

`reportError()` exists as a seam and points nowhere. When something breaks for
a manager at 11pm, nobody finds out. Sentry is a free tier and a change in one
file.

**Effort:** tiny. **This is the one I would do first of everything in §E.**

> **Your answer / আপনার উত্তর:** dorkar nei
> <!-- -->

### E2 · Analytics

There is none. Which pages people actually open should decide what gets built
next — otherwise this document is guesswork, including mine. A privacy-friendly
option (Plausible, Umami) avoids a cookie banner.

> **Your answer / আপনার উত্তর:** apatoto dorkar nei
> <!-- -->

### E3 · The rate limiter counts per server instance

Documented honestly in its own comment, and enough to stop a naive loop. On
Vercel, several instances mean several separate counters. A shared store makes
it a wall rather than a speed bump.

**Effort:** small. **Priority:** low until the site is public.

> **Your answer / আপনার উত্তর:** bujhini ki bolla, so apatoto kisu korar dorkar nei.
> <!-- -->

### E4 · Production build has never been run here

`npm run build` has not been run in any session I have worked in, because it
shares `.next` with the dev server you were testing against. Type-checking and
linting pass, but a production build catches things neither does. Worth doing
once before any deploy.

> **Your answer — shall I stop the dev server and run a build?** eta ami check kore nibo, tumi sudhu 3001 port a run kore rekho
> <!-- -->

### E5 · Nothing is deployed

There is no live URL. Everything so far exists on your machine. Vercel plus the
existing Supabase project is roughly an afternoon, and the CI secrets are
already half-configured.

> **Your answer / আপনার উত্তর: deploy kore felechi ami. ei link a live ache akhon https://vfa-efootball-v2beta.vercel.app/**
> <!-- -->

### E6 · `/admin/rules` ships 6.8MB

The rulebook editor renders 922 nodes with controls for each. The public page
solved the same problem by filtering server-side; the admin page now has search
too, but the _unfiltered_ view is still 6.8MB. Collapsing sections by default,
or paginating by top-level part, would fix it.

**Effort:** small. **Only matters on a slow connection.**

> **Your answer / আপনার উত্তর: ha , eta pagination kore dile ektu fast hobe. **
> <!-- -->

---

## F · Things I would _not_ do

Saying no is part of the job, so here is what I considered and rejected. Push
back on any of these — I may be wrong.

- **A light theme.** You ruled it out, and I agree: a dark broadcast look is
  the identity. Adding one doubles every visual decision from here on.
- **Comments on articles.** Moderation is a permanent job, not a feature.
  Discord already exists for that and does it better.
- **A public API.** No consumer for it. Build it when someone asks.
- **Fantasy football.** It is a whole second product. Tempting, and a trap.
- **Offline support.** A service worker is a large ongoing cost for a site
  people use online.
- **AI match reports.** They read as filler. One real sentence from an admin is
  worth more than five generated paragraphs.

> **Do you disagree with any of these? / এর কোনোটার সাথে দ্বিমত?**
> <!-- -->

---

## G · If you want a shortlist

If you only say yes to a handful, these are the ones I would pick, in order.
The first four are a weekend; the whole column is a couple of weeks.

| #   | What                             | Why it is first                               | Size         |
| --- | -------------------------------- | --------------------------------------------- | ------------ |
| 1   | Top scorers on the homepage (A3) | Data exists, cached, not shown                | tiny         |
| 2   | Error tracking (E1)              | You currently learn about breakage from users | tiny         |
| 3   | PWA install (B7)                 | Twenty lines, changes how it feels on a phone | tiny         |
| 4   | Deadline countdown (A2)          | The number managers care about                | small        |
| 5   | **Match pages (B1)**             | The biggest hole on the public site           | medium       |
| 6   | Social share cards (B4)          | Every shared link currently looks generic     | medium       |
| 7   | Standings polish (C3)            | Most-read page, plainest presentation         | small–medium |
| 8   | Featured-story hero (A1)         | The front page stops being static             | small        |

> **Your priority order / আপনার অগ্রাধিকার:**
> <!-- -->

---

## H · Questions I cannot answer for you

1. **Who is this site for, primarily** — the managers who play, or spectators
   who follow? It changes almost every decision above. My assumption while
   writing was: managers first, spectators second.
2. **How many people use it?** Ten managers and a dozen watchers is a different
   product from two hundred.
3. **Is there a season deadline** I should be building toward?
4. **Is anything on this list already promised** to your community?

> **Your answers / আপনার উত্তর:
> 1.Mostly for the managers, but spectators can also use it. 2. 15-20 managers are currently active.but no one is in the website yet, they will be after all build is done. 3. Not exactly a deadline, but it is ongoing. 4. Not anything from this list, but we already have a Discord server for the community.**
> <!-- 1. -->
> <!-- 2. -->
> <!-- 3. -->
> <!-- 4. -->

---

_Written after reading the schema, all 42 routes, the public data layer and the
audit docs. Nothing here has been built — this document is a proposal, and the
answer boxes are the point of it._

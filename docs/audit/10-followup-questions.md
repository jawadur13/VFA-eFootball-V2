# 10 · Follow-Up Questions (Round 2)

> Part of the [audit pack](./README.md). Raised by your answers in
> [05-open-questions.md](./05-open-questions.md). Same convention: **answer inline**.
>
> ⛔ = blocks work from starting · ⚙️ = changes the build but not the start
> · 💡 = a suggestion you can simply say yes/no to

---

## A · Multi-season archive (D12)

### ⛔ Q13 · URL scheme for archived seasons
Two coherent options (detail in [07 §4](./07-spec-multi-season-archive.md)):

- **(a) Recommended.** Live season stays on today's URLs (`/competitions/vfa-premier-league`,
  `/standings`, `/stats`); archives live under `/seasons/2025-26/…`. Existing links
  and the sitemap survive; the live season always has the short, canonical URL.
- **(b)** Every URL carries a season (`/seasons/2025-26/competitions/vpl`), and the
  short URLs redirect to the current season. Cleaner internally, but every shared
  link is season-pinned forever.

**Answer:a, and seasons are not year based, its like number , season 01, seaso 02 like this**

### ⚙️ Q14 · What are seasons called?
`Season 1`, `Season 2`… or `2025/26`? What is the season you are about to start
called, and what number is it? (Affects `seasons.name`, `slug`, and every heading.)

**Answer: already answered, it will be called season 01, season 02 like this**

### 💡 Q15 · Honours board?
`docs/00` says "no trophy/champion record — kept externally". With an archive that
decision looks obsolete: once seasons are stored, an `/honours` page (champion of
each competition, per season, plus a "most titles" table) is nearly free. Want it?

**Answer:yeah keep track of trophy**

### ⛔ Q16 · Squad accuracy in archived seasons
`players.team_id` is a player's *current* club, so an archived season page would
show today's squad, not that season's. Pick one ([07 §6](./07-spec-multi-season-archive.md)):

- **(a)** Accept it — archived team pages show results and stats, no squad list.
- **(b) Recommended.** Snapshot each team's roster when a season closes
  (`season_rosters`) — accurate archived squads and a club history on player profiles.
- **(c)** Full transfer history (the Phase-2 transfer system).

**Answer: b**

### ⚙️ Q17 · Are closed seasons locked?
Once a season is completed, should admins still be able to edit its results
(correcting an old mistake), or should it be read-only until explicitly reopened?
Recommendation: read-only with an explicit "Reopen season" action, so nobody
rewrites history by accident.

**Answer: no edit after close, while closing a season show multiple warning about it**

### ⚙️ Q18 · Is news season-scoped?
News is currently a global timeline. Options: leave it global (recommended —
articles are dated), or tag each article with a season so archived season pages can
show "news from that season".

**Answer: global.. also in articale keep a option to make any word link to any specific page or url within the website, clicking the word takes to that page**

### ⚙️ Q19 · Teams that leave the league
Right now deleting a team is blocked by the database as soon as it has played a
match (the admin sees a raw foreign-key error). With an archive, that is the normal
case. Suggestion: add `teams.status = active | retired` — retired teams keep all
history, disappear from participant pickers, and stay visible on archived pages.
Same question for players and managers.

**Answer: no delete team.. but they can be not involved in future season,,, players can be deleted... managers can not be deleted too, but name can be edited or can be transfered to a new manager , team name also can be edited**

---

## B · Rulebook CMS (D8)

### ⛔ Q20 · How deep is "4 levels of sub-point"?
- **(a)** Top-level section + 4 sub-levels → deepest number is `1.2.3.4.5` (5 segments).
- **(b)** 4 segments total → deepest is `1.2.3.4`.

Your examples stop at `3.3.1`, so both readings fit. **Answer:4 is enough**

### ⛔ Q21 · Rich text: minimal or full editor?
[08 §4](./08-spec-rulebook-cms.md) compares them. If **bold / italic / bold-italic
is genuinely all you need**, I recommend the dependency-free markdown-lite editor
(toolbar buttons + ⌘B/⌘I, XSS-impossible by construction). If you expect to want
**links, underline, colours, images or tables** inside rules, say so now and I will
build on Tiptap instead — retrofitting is more work than starting there.

Which marks do you actually need? **Answer:do whats best**

### ⚙️ Q22 · Do top-level sections have a title separate from their text?
Example: `1. Season structure` as a heading, with points `1.1`, `1.2` beneath it —
versus a top-level point whose body *is* the sentence. The spec supports both
(`heading` + `body`), but the admin UI is simpler if sections always have a title.

**Answer:keep both**

### ⚙️ Q23 · Draft/publish workflow for the rulebook?
- **(a)** Edits go live immediately (simplest).
- **(b)** Draft → Preview → Publish, so mid-season edits are not visible while you
  are writing them.

**Answer: Draft → Preview → Publish**

### 💡 Q24 · Should news use the same editor?
News bodies currently render as plain paragraphs. If you pick an editor for the
rulebook, reusing it for news costs almost nothing and finally makes news bodies
formattable.

**Answer: yes **

---

## C · Backend decision (D11)

### ⛔ Q25 · Why are you leaving Supabase?
The right target depends entirely on the reason — cost / free-tier pausing /
lock-in / performance / wanting to own auth / disliking RLS or the PostgREST query
style / a stack you already prefer. See [09 §2](./09-backend-migration-brief.md).

**Answer: supabase database free tier become pause after 7 days of inactivity, i need something that dont become inactive in free tier, also i want a good limit in free tier. if nothing found, supabase is fine**

### ⚙️ Q26 · Where does the app run, and what is the budget?
Still Vercel? Any region requirement (audience location)? A rough monthly ceiling?
This decides Neon vs Railway vs a VPS vs staying managed.

**Answer:i prefer vercel**

### ⛔ Q27 · If you leave Supabase Auth, what replaces it?
The blueprint is email + password, admin-provisioned, no public signup. Do you want
to keep exactly that (Auth.js credentials provider is the closest match), or add
anything — magic links, Discord/Google login for managers, self-service password
reset?

**Answer: any database like supabase that can provide this also a good free tier, or like i said before if not found , supabase is fine**

### ⚙️ Q28 · Authorization strategy if RLS goes away
[09 §6](./09-backend-migration-brief.md) spells out the replacement. Confirm you are
comfortable that the permission boundary moves from the database into application
code — and that we budget the tests that prove it.

**Answer: do a plan,, no money cost**

---

## D · Standings & tie resolution (D5)

### ⛔ Q29 · How far does the manual override reach?
- **(a) Recommended.** It only unlocks for teams that are *still* identical after
  points → GD → GF → head-to-head; the admin orders just those teams.
- **(b)** The admin can drag any team to any position at any time (full manual
  control, weaker "derived data" guarantee).

**Answer: a**

### ⚙️ Q30 · What happens when a later result breaks the tie?
If two teams were manually ordered and a new result separates them, the override
should be discarded automatically (my recommendation) — or kept until the admin
clears it. Which?

**Answer: discard the override automatically, if again same teams equal in all condition, then admin can intervene again **

### ⚙️ Q31 · Is the manual decision shown publicly?
Suggestion: a small marker on the affected rows plus a footnote ("position decided
by the committee"). Transparent, and it explains an otherwise inexplicable order.
Yes/no?

**Answer: no**

---

## E · Gameweeks & ordering (D1, D6)

### ⛔ Q32 · What defines the "current" Gameweek?
With no kickoff times, the homepage and public schedule need a notion of "now":
- **(a)** The Gameweek whose `start_date …  deadline` window contains today.
- **(b)** The lowest-numbered Gameweek that is not `completed`.
- **(c)** An explicit admin toggle ("make this the current Gameweek").

**Answer: (c)**

### ⚙️ Q33 · How should matches sort inside a Gameweek?
Suggestion: competition order (VPL → VCL → VCC → VSS), then stage order, then round
number, then home team name. Alphabetical-by-team inside a round reads better than
creation order. Agree?

**Answer: agree **

### ⚙️ Q34 · Matches not assigned to any Gameweek
Show them publicly in an "Unscheduled" bucket, or hide them from the public site
until assigned? (Admins always see them.)

**Answer: hide them from the public site until assigned**

---

## F · Stats & smaller items

### ⚙️ Q35 · What replaces the "Apps" column?
Since there is no line-up tracking (D4): remove the column entirely (recommended),
or keep it relabelled as "Matches scored/assisted in"?

**Answer: dont keep not needed things, create any page/section when needed**

### 💡 Q36 · All-time records page?
D12 makes career totals possible: all-time top scorer, most assists, most titles,
biggest win. A `/records` page is a strong retention feature for a league site and
is mostly free once seasons exist. Want it?

**Answer: no, as team players are heavily changes here, in new season i may delete every player of all team and add them again new players**

### 💡 Q37 · Manager dashboard overview page
With three pages (D7), `/dashboard` becomes an overview. Suggestion: current
Gameweek fixtures for the team, league position, recent results, squad size, and a
link to edit branding. Anything else managers should see?

**Answer: keep these for now, i will edit once done building**

### 💡 Q38 · Roster paste-import
~350 players by hand is a couple of hours of typing. A "paste one player per line
(`Name, POS, №, rating`)" box is roughly two hours of work and removes that. There
is no deadline pressure (D9), so it is purely a quality-of-life call. Want it?

**Answer: not needed for now i guess, cause i can upload csv for each team in database once. thats works too? right? or do need csv upload option on admin dashboard too?**

### ⚙️ Q39 · How many admins, and do they all have full rights?
`docs/13` mentions 2–3 admins. Is a single `admin` role enough, or do you eventually
want a limited role (e.g. "results entry only", "news editor")?

**Answer: yeah i need permission based roles, so admin can decide which admin can do what**

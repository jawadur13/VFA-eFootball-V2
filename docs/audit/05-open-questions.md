# 5 · Open Questions

> Part of the [audit pack](./README.md). These are decisions the audit cannot make
> for you — each one changes what gets built in [04-fix-plan.md](./04-fix-plan.md).
> Answer inline (edit this file) so the fixing phase has a written record.

---

### Q1 · Do matches have kickoff dates and times, or only Gameweek deadlines? ⭐ *most consequential*

`matches.scheduled_at` exists in the schema but the product never uses it —
everything is ordered by row-creation time. Two coherent worlds:

- **(a) Gameweek-only.** Managers play any time before the Gameweek deadline;
  there is no per-match kickoff. Then: delete `scheduled_at`, order fixtures by
  gameweek → round → creation, and remove the date-picker/date-filter language
  from `docs/05` and `docs/08`.
- **(b) Real kickoffs.** Matches have a scheduled date/time. Then: date-time entry
  on the match page, order and group fixtures by date, show kickoff on every card,
  add date filters, and enable the homepage "next big fixture".

Which is how VFA actually runs? **Answer: a) Gameweek-only.**

---

### Q2 · Where do team logos, player photos and news covers come from?

The blueprint says Supabase Storage with upload UI; the build has URL text fields
only. Options: (a) build the upload flow as planned (F2-1, ~1 day), (b) keep
pasted URLs from an external host you control, and rewrite `docs/08` §8 to match.
Note that (b) still needs `next.config.ts` image allow-listing (F0-5) and gives up
type/size control. **Answer:i have a plan to switch from supabase . so i will discus it later**

---

### Q3 · How fresh must public pages be — instant, or cached for a minute?

Right now every public page queries Postgres on every request (28/31 routes are
dynamic), against a blueprint that specifies ISR. With ~12 teams and a modest
audience this is fine. Caching would cut load and improve LCP, but requires
revalidation from every admin mutation, and results would lag by up to the
revalidation window unless tagged precisely.

- (a) Stay fully dynamic; update `docs/10` to say so.
- (b) Cache public reads with tag-based revalidation on every write (more work,
  better numbers).

**Answer: do whatever is best for performance and visiter experience**

---

### Q4 · Should the platform track appearances (line-ups)?

Today "Apps" on the leaderboards counts matches in which a player scored or
assisted — it is not appearances, and the current data model cannot produce
appearances without recording line-ups (a scope increase beyond the documented
"goals and assists only"). Options: (a) rename/remove the column, (b) add
line-up/appearance recording (new scope). **Answer: no lineup tracking only goals,assists, **

---

### Q5 · Are tie-breakers really admin-configurable?

`competitions.tie_breakers` is stored and ignored; the order is hardcoded as
points → GD → GF → head-to-head, which is exactly what `docs/references/tournaments/01-premier-league-vpl.md`
lists. Options: (a) fixed order — remove the column and the "additional
tie-breakers if required by administrators" promise, (b) make it configurable per
competition (needs a UI and a dynamic ranking function). **Answer: if still tie aster this series of tiebreaker, admin gets a option to choose and edit involved teams position on standings**

---

### Q6 · Should Gameweek deadlines *do* anything?

Deadlines are displayed but never enforced: nothing warns when a Gameweek's
deadline passes with unplayed matches, nothing auto-marks them postponed, and the
rules page says late results "may be recorded as postponed at the admins'
discretion". Options: (a) purely informational (current), (b) admin dashboard
warning "Gameweek 4 closed with 3 matches unplayed", (c) automatic status change.
**Answer: nothing happen, admin can enter match result anytime, deadline is purely informational**

---

### Q7 · Manager dashboard: one page or three?

`docs/06` specifies `/dashboard`, `/dashboard/team`, `/dashboard/squad`; the build
has one page containing all three. One page is arguably better UX for this amount
of content. Confirm the single page and I will update the doc, or ask for the split.
**Answer:3 page**

---

### Q8 · Who else edits content — and is a rules editor needed?

`/rules` is hardcoded in the component, so changing a rule requires a code deploy.
If the rules text changes between seasons (it usually does), it should be
content-managed. Worth building? **Answer: the hardcoded rule is just demo.. make it content managed and updated via admin panel, i have a detaild rulebook planned it have multiple section line 1
1.1, 1.2 maybe 1.2.1, 1.2.2 , 2.1, 2.2 ,3.1, 3.2, 3.3.1 like this.. its not fixed which point will have how many sub point, make system to support flexibility without manually mentioning sub point, when admin create a point it should automatically create new id like 3.3.1 depending on level like if its on top level or under any point or under any subpoint.. there will be 4 level of sub point , also drag and drop reorder for points and sub points, also admin can easily addbold bold point or italic italic point or bold italic italic point  ... point can be bullet point or number point, it should be flexible and easy to use for admin **

---

### Q9 · What is the launch date and the season-1 data-entry plan?

`docs/13` §4 fixes the volume: ~12 teams, ~350 players, manual entry. At ~20
seconds per player through the current dialog that is roughly two hours of typing
with no bulk paste, no search box on the players page, and no duplicate detection.
If launch is close, a small "paste a roster" textarea import would pay for itself
in an afternoon. Do you want it? **Answer: dont think about any deadline**

---

### Q10 · Was the seeded admin password ever used on a real Supabase project?

`scripts/seed-admin.mjs` ships `admin@vfa.com` / `Vfa1234efootball` in git. If that
account exists anywhere reachable, rotate the password now and treat the old one as
compromised. **Answer:its used in old database, but i will use a new database now, but the admin will be same**

---

### Q11 · Which Supabase project is production?

`supabase/config.toml` carries a linked project ref, and `docs/09` §1 recommends
separate dev and prod projects. Is there a second project yet, and has the schema
been applied there? **Answer: i will use a different database now.. which database i will decide later discussing with you**

---

### Q12 · Is the season export ever meant to be re-imported?

Export produces JSON; there is no import path. If the intent is "download and keep
a file", that is done. If the intent is "restore a season", that needs building
(and a matching format contract). **Answer: i think from now i will keep season archive in database everyone can see old season data , also i want to keep the export feature **

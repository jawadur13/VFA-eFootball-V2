# Redesign plan

> **Closed record — built, in eight phases, over 23–24 August 2026.**
>
> This was the argument for changing how the platform _looks_;
> [08-design-system.md](./08-design-system.md) describes the result and is the
> reference. This file is kept for the reasoning: what was wrong, and why each
> answer was chosen over the alternatives.

---

## 1 · The contract

**Nothing about behaviour changes.** Not the database, not a route, not a server
action, not a permission, not a query. Only presentation.

| Untouched                                           | Fair game                               |
| --------------------------------------------------- | --------------------------------------- |
| `supabase/migrations/**`                            | `src/app/**/*.tsx` (markup and classes) |
| `src/server/**`                                     | `src/components/**`                     |
| `src/lib/rulebook.ts`, `markdown.ts`, `fixtures.ts` | `src/app/globals.css`                   |
| Every `actions.ts`                                  | Layout structure inside a page          |
| `scripts/**` (except text markers, §7)              | New presentational components           |

If a change to any file in the left column looks necessary, I stop and ask
first. That is the line.

**How you will know I kept it.** The eight harnesses do not test styling — they
test behaviour, permissions and data. They must stay exactly as green as they
are today, and I will run them at the end of every phase:

```
84 unit · engine 20/20 · rls 26/26 · matrix 28/28
tiebreak 11/11 · rulebook 16/16 · season-close 16/16 · smoke 40/40
```

---

## 2 · What is actually wrong with the current UI

Not "it looks old" — here is what I can point at in the code.

**Everything weighs the same.** Almost every block is
`rounded-lg border border-border bg-bg-elev p-4`. The homepage hero, a match
card, an empty state and an admin form all present with identical weight, so the
eye has nothing to land on first. Boxes inside boxes are common —
`/admin/standings` currently nests a bordered card inside a bordered section
inside a bordered panel.

**The surfaces barely separate.** `--bg` `#071325`, `--bg-elev` `#0F1F45`,
`--bg-hover` `#1A3170`. Measured, the border against the page is **2.28:1** —
which is why every card needs an outline to be visible at all. Depth is being
done with lines because the surfaces cannot do it themselves.

**It reads like a database viewer.** Tables dominate: standings, matches,
players, stats, leaderboards. Scores and positions — the things a football site
exists to show — are the same size as everything around them.

**The four competitions have identity that goes unused.** VPL blue, VCL purple,
VCC bronze, VSS teal are defined as tokens and then used only in a small badge.
Nothing about looking at a page tells you which competition you are in.

**The admin sidebar is a flat list of thirteen.** Clubs, players, managers,
competitions, matches, Gameweeks, leaderboards, standings, news, rulebook,
seasons, admins — one level, alphabetically meaningless, no sense of "daily
work" versus "season setup" versus "settings".

**Type does one job.** Sora for headings, Inter for body, and a handful of sizes
used fairly interchangeably. There is no size that says _this is a score_ or
_this is a position_.

---

## 3 · The direction

**"Match day."** Keep the navy identity — it is the VFA's — but stop drawing
boxes and start building depth, and let the numbers be the loudest thing on the
page.

Four principles, each with a consequence I can be held to:

1. **Surfaces, not outlines.** Widen the surface ramp so a card is visible
   because it is lighter than the page, not because it has a line around it.
   Borders survive only where they separate _data_ — table rows, dividers.
2. **One thing is biggest.** Every page gets a single primary element: the
   fixture, the table, the form. Everything else steps down.
3. **Numbers are typography.** A dedicated numeric scale — tabular, heavier,
   larger — for scores, points, positions and stats.
4. **Competition colour carries meaning.** Each competition's accent appears as
   a header wash and a left edge on anything belonging to it, so you always know
   where you are without reading a label.

### What "easy" means here, concretely

- Fewer than **three** levels of nesting on any screen.
- Every list has a visible **first action** — the thing you came to do.
- The admin sidebar becomes **three groups**, not one list of thirteen.
- Any table on a phone shows the **three columns that matter** and scrolls for
  the rest, instead of scrolling from the first column.

---

## 4 · The system

### 4.1 Colour

The brand hues stay. The ramp changes — and **measuring it while writing this
plan changed the plan**, which is the point of measuring before building.

The idea was "lift the surfaces so a card needs no outline". The first ramp I
sketched separated by only **1.11** per step — invisible, so the borders would
have had to stay and nothing would have been gained. Widening the steps then
pushed text _on_ the lifted surface below AA. **The surface ramp and the text
tokens are one decision, not two.**

**Surfaces** — steps of 1.26 and 1.28, enough to read as depth on their own:

| Token         | Now       | Proposed  | Step                            |
| ------------- | --------- | --------- | ------------------------------- |
| `--bg`        | `#071325` | `#050D1A` | —                               |
| `--bg-elev`   | `#0F1F45` | `#132443` | 1.26 above `--bg`               |
| `--bg-raised` | _(new)_   | `#20365C` | 1.28 above `--bg-elev`          |
| `--bg-hover`  | `#1A3170` | `#233961` | a state, not a step — see below |

**Foreground** — every value re-measured against the _worst_ surface it can
land on, which is now `--bg-raised`:

| Token                 | Now       | On raised (now) | Proposed  | On raised |
| --------------------- | --------- | --------------- | --------- | --------- |
| `--fg`                | `#FFFFFF` | 15.5            | unchanged | 15.5 ✓    |
| `--fg-body`           | `#D7E3FF` | 12.0            | unchanged | 12.0 ✓    |
| `--fg-muted`          | `#A6B7D7` | 5.95            | `#B3C2DE` | 6.70 ✓    |
| `--fg-subtle`         | `#8497BD` | **4.10 ✗**      | `#98ADD4` | 5.31 ✓    |
| `--brand-accent-blue` | `#2F8CFF` | **3.62 ✗**      | `#5AA5FF` | 4.74 ✓    |
| `--input`             | `#3D6BB8` | **2.94 ✗**      | `#5389DC` | 3.43 ✓    |

Three tokens fail on a raised card today — the muted caption, **any link inside
a card**, and the form-field boundary. They fail because nothing has ever sat on
a third surface before. `--fg-muted` moves as well, not because it fails, but
because at 5.95 against subtle's 5.31 the two would stop being distinguishable.

Text needs 4.5:1 (WCAG 1.4.3); `--input` needs 3:1 as a meaningful boundary
(1.4.11). The divider border drops to `#2A4570` — 1.60 against the raised
surface, which is a line you can see without it doing the job of depth.

Competition accents keep their hues and gain two derived tokens each: a
`-wash` (≈12% over the surface) for headers, and a `-edge` for the 3px left
border. Each gets the same measurement pass before it ships.

#### What the measurement pass then found

Phase 7 turned the table above into `scripts/contrast-check.mjs` — 63 pairs,
`npm run ui:contrast`, red if any of them fails. Writing it down as prose was
not enough: **thirteen pairs failed the first time it ran**, including four
this plan had asserted were fine.

| Token                  | Was          | Worst pair                 | Now         | Why                                                                                                                                     |
| ---------------------- | ------------ | -------------------------- | ----------- | --------------------------------------------------------------------------------------------------------------------------------------- |
| `--bg-hover`           | `#2A4570`    | link on it, **3.78 ✗**     | `#233961`   | A hover state that drops the card's own text below AA. A card you can read until you point at it.                                       |
| `--danger`             | `#EF4444`    | text on raised, **3.20 ✗** | `#FF8A8A`   | It is a fill colour, and nearly every use of it is an error message under `role="alert"` — the one string that most has to be readable. |
| `--destructive`        | `= --danger` | white label, **3.76 ✗**    | `#DC2626`   | Split from it: this one _is_ a fill, and white sits on it.                                                                              |
| `--primary-foreground` | `#FFFFFF`    | on the button, **2.54 ✗**  | `var(--bg)` | The brand blue has to stay bright to be a link inside a card, so the button's label goes dark instead.                                  |
| `--comp-vpl`           | `#2F8CFF`    | chip on raised, **3.62 ✗** | `#6BADFF`   | The chip names the competition on every match card.                                                                                     |
| `--comp-vcl`           | `#6D28D9`    | chip on raised, **1.70 ✗** | `#B79DFB`   | Unreadable anywhere but the page background.                                                                                            |

The hover one is the interesting failure. The plan treated `--bg-hover` as a
fourth rung of the ramp; it is not. Text is tuned against the worst surface it
can land on, and a hover state that lifts the surface _above_ that worst case
quietly invalidates every value in the table. Hover now sits just above
`--bg-raised` — the lightest a hovered surface can be while everything printed
on it stays legible.

### 4.2 Type

Sora and Inter stay. The scale becomes explicit:

| Role      | Size / weight           | Used for                 |
| --------- | ----------------------- | ------------------------ |
| Display   | 40/44 bold Sora         | Page titles, hero        |
| Title     | 24/32 bold Sora         | Section headings         |
| Subtitle  | 18/28 semibold Sora     | Card headings            |
| Body      | 15/24 Inter             | Prose, table cells       |
| Small     | 13/20 Inter             | Captions, metadata       |
| **Score** | 32/32 bold, tabular     | Match scores             |
| **Stat**  | 20/24 semibold, tabular | Points, goals, positions |
| **Rank**  | 15/20 semibold, tabular | League position          |

The last three are the new part and the reason the site will stop looking like a
spreadsheet.

### 4.3 Space and shape

- One spacing rhythm: **4 / 8 / 12 / 16 / 24 / 32 / 48**, and page sections sit
  at 32 or 48 rather than the current uniform 24.
- Radius: **8** for controls, **12** for cards, **16** for hero surfaces.
- Elevation: three levels, each a background step plus an optional soft shadow.
  No card gets both a border and a shadow.

### 4.4 Motion

Small and consistent. 150ms for hover and focus, 200ms for entry. Everything
behind `@media (prefers-reduced-motion: reduce)`.

---

## 5 · What each surface becomes

### Public

| Page                   | Now                                    | After                                                                                                                                                                                              |
| ---------------------- | -------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Home**               | Hero, then five equal stacked sections | Hero shrinks to a band; **the current Gameweek becomes the hero** — its fixtures and results as full-width match cards. Table snapshot, news and honours follow as clearly secondary               |
| **Match card**         | Bordered row, small scores             | The score is the element. Crests larger, competition edge colour, two-legged ties show aggregate first and legs beneath                                                                            |
| **Standings**          | Full-bordered wide table               | Zebra rows, no outer border, position column with rank emphasis, form as coloured pips, adjusted totals and their asterisk clearly readable. On a phone: position, club, points — the rest scrolls |
| **Competition hub**    | Tabs on a plain header                 | Header takes the competition wash and crest; tabs become a segmented control                                                                                                                       |
| **Fixtures / Results** | Flat list                              | Grouped under Gameweek headers with sticky labels while scrolling                                                                                                                                  |
| **Club page**          | Tabs over a plain header               | Crest-led header using the club's own colours where a crest gives one; squad as cards on mobile, table on desktop                                                                                  |
| **Rules**              | Sidebar + long list                    | Sticky contents with a reading-progress indicator; numbered points get hanging indents so the numbers form a column                                                                                |
| **Honours / Archive**  | Card grid                              | Trophy-led layout, champion first and larger                                                                                                                                                       |

### Admin

| Area                | Now                 | After                                                                                                                                                                                                     |
| ------------------- | ------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Sidebar**         | Thirteen flat items | Three groups — **Season** (competitions, matches, Gameweeks, standings), **People** (clubs, players, managers), **Content & setup** (news, rulebook, seasons, admins). Collapsible, remembering its state |
| **Overview**        | Simple links        | A working dashboard: unplayed matches in the current Gameweek, ties awaiting a decision, unpublished rulebook changes, recent audit entries — each a link to the thing that needs doing                   |
| **Every list page** | Table + dialog      | Consistent header (title, count, filters, primary action), consistent empty state, consistent row actions                                                                                                 |
| **Forms**           | Varying dialogs     | One dialog pattern: title, grouped fields, one primary button, errors above the button                                                                                                                    |
| **Match page**      | Dense stacked forms | Score entry as the hero; legs, penalties and player stats as clearly separate blocks                                                                                                                      |

### Both

A shared set of primitives so nothing is styled twice: `PageHeader`,
`SectionCard`, `StatTile`, `DataTable`, `EmptyState` (exists, restyled),
`Toolbar`.

---

## 6 · Phases

Each phase leaves the site working and is worth committing on its own. Nothing
is a "big bang".

| #     | Phase            | What lands                                                                                                             | Rough size |
| ----- | ---------------- | ---------------------------------------------------------------------------------------------------------------------- | ---------- |
| **0** | **Preview page** | A dev-only route showing the new tokens and every primitive side by side, so you can look before I touch a real page   | small      |
| **1** | Tokens and type  | `globals.css` — the ramp, the scale, spacing, radius, motion. Every existing screen shifts slightly and nothing breaks | small      |
| **2** | Primitives       | The shared components above, plus restyled `ui/` primitives                                                            | medium     |
| **3** | Public core      | Home, match card, standings, fixtures, results, schedule                                                               | large      |
| **4** | Public rest      | Competitions, clubs, players, managers, stats, honours, archive, rules, news                                           | medium     |
| **5** | Admin shell      | Grouped sidebar, page header pattern, overview dashboard                                                               | medium     |
| **6** | Admin screens    | Every list, form and the match page                                                                                    | large      |
| **7** | Polish           | Motion, focus states, empty and loading states, a11y re-measure, 360px pass                                            | medium     |

Phase 0 exists because **you cannot verify a visual design by reading about
it.** I would rather you reject a direction after ten minutes on one page than
after I have redone forty-two.

---

## 7 · Risks, stated plainly

**The tests read the pages.** `smoke.mjs` asserts each route contains a marker —
"Standings", "Close season", "Club branding", and twenty-four more. Those are
visible words on screen. If a redesign renames "Leaderboards" to "Top scorers",
the check goes red for a _correct_ change. I will keep the wording unless a
change is clearly better, and update the marker in the same commit when it is.
The markers are listed in §7 of my working notes and I will not quietly edit one
to make a run pass.

**Forty-six client components.** They carry state and handlers, not just markup.
Restyling means touching JSX around live logic, and that is where an accidental
behaviour change would hide. Mitigation: run the harnesses every phase, and keep
handler code untouched — classes and structure only.

**The dark theme is a decision, not a default.** Everything is built for it. If
you want a light theme too, that is a genuine addition — roughly doubling the
token work and every contrast measurement. It is not in this plan; say so and I
will add it as a phase.

**Disk.** The drive has hit 0 bytes twice today. A redesign means many builds. If
`Storify/.next` (4.9GB) can go, everything gets easier.

---

## 8 · Three decisions — answered

1. **Direction.** "Match day" approved. Deeper surfaces, big numbers,
   competition colour as a wayfinding signal.

2. **Light theme.** Out. Not later — out.

3. **Wording.** No renaming. Every label stays exactly as it is, so no test
   marker moved for a cosmetic reason.

### Where the phases landed

| #   | Phase           | State                                                                                                                                                                                            |
| --- | --------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| 0   | Preview page    | Done, then repurposed — its "before and after" was comparing the new design against itself once the sweeps had restyled both halves. It is now the design system rendered by the site's own CSS. |
| 1   | Tokens and type | Done                                                                                                                                                                                             |
| 2   | Primitives      | Done — `Surface`, `CompetitionSurface`, `StatTile`, `Toolbar`, `PageHeader`, `SectionHeader`, `EntityHeader`, `ProfilePhoto`                                                                     |
| 3   | Public core     | Done — the hero is a band and the current Gameweek leads                                                                                                                                         |
| 4   | Public rest     | Done                                                                                                                                                                                             |
| 5   | Admin shell     | Done — the sidebar is three groups, and the overview lists open loops rather than counting rows                                                                                                  |
| 6   | Admin screens   | Done                                                                                                                                                                                             |
| 7   | Polish          | Done — `npm run ui:contrast`, focus, motion, 360px                                                                                                                                               |

Three things were found by finishing rather than by planning, and each is
worth more than the phase it came out of:

- **Thirteen colour pairs failed** the first contrast run, four of which §4.1
  above had asserted were fine. See _What the measurement pass then found_.
- **A smoke run printed "37/37 passed"** having silently skipped six
  data-driven routes — three of them pages rewritten that same hour. A skip is
  now named, listed and fatal.
- **The check scripts pointed at `localhost:3000` by default**, which on this
  machine is a different project. They now identify the app before trusting a
  single assertion.

---

## 9 · What I will not do

- Change anything that alters what a page _does_.
- Add a UI library or a component kit. shadcn/ui and Tailwind are already here
  and sufficient; another dependency would be a new thing to maintain, not a
  new capability.
- Redesign by theme-swapping alone. A new palette on the same layout would look
  different for a week and then look like the same site.
- Ship a phase without running the harnesses.

# 08 · Design system

> Part of the VFA documentation. See [00-overview.md](./00-overview.md) for the index.
> The tokens below are the ones in `src/app/globals.css`, and `/design-preview`
> renders every one of them in development.
> Defines the visual language. Page structure lives in [06-ui-ux-structure.md](./06-ui-ux-structure.md).
> Why the system is shaped this way: [design.md](./design.md).

## 1. Purpose

A single source of truth for how the product looks, so UI work stays
consistent and does not drift. Every screen in `06-ui-ux-structure.md` is built
from the tokens and components below.

Two things keep this document honest, because a design system written only in
prose goes stale the moment a token moves:

- **`npm run ui:contrast`** measures 63 colour pairs against WCAG 2.2 and
  exits non-zero if one fails. Every ratio quoted here comes from it.
- **`/design-preview`** renders the tokens using the same CSS the site uses,
  so it cannot show something the site no longer does. Development only.

## 2. Brand direction

- **Personality:** competitive, professional sports league — bold but clean.
- **Tone:** modern eFootball/broadcast feel; strong contrast, confident type,
  data-first layouts.
- **Reference:** Premier League / Champions League tables and match centres —
  structured, scannable, dark-friendly.

## 3. Colour

Dark navy, single theme. No light theme — that was decided and is not open.

### 3.1 The surface ramp

Three steps, each about 1.26 lighter than the one below, plus a hover state.

| Token | Role | Hex |
|---|---|---|
| `--bg` | The page | `#050D1A` |
| `--bg-elev` | A card | `#132443` |
| `--bg-raised` | A card on a card, a popover | `#20365C` |
| `--bg-hover` | The hover state of any of them | `#233961` |

The steps are wide enough that **a card is visible because it is lighter than
the page, not because it has a line around it.** The previous ramp separated by
1.11, which is why every card needed an outline to be seen at all — and why
almost every screen read as a stack of equal boxes.

The rule that follows from it: **nothing gets both a lighter surface and a
border.** Depth is one mechanism or the other.

`--bg-hover` is a *state*, not a fourth rung. Text is tuned against the worst
surface it can land on; a hover lighter than that worst case silently
invalidates every value in the next table, which is how a card ends up
readable right until you point at it.

### 3.2 Text

Every value is measured against `--bg-raised`, the worst surface it can land on.

| Token | Role | Hex | On raised |
|---|---|---|---|
| `--fg` | Headings, scores | `#FFFFFF` | 12.04 |
| `--fg-body` | Prose, table cells | `#D7E3FF` | 9.36 |
| `--fg-muted` | Secondary text | `#B3C2DE` | 6.70 |
| `--fg-subtle` | Captions, metadata | `#98ADD4` | 5.31 |

### 3.3 Brand and interaction

| Token | Role | Hex | On raised |
|---|---|---|---|
| `--brand-primary` | Official identity, sidebar, hero | `#0D1B3D` | — |
| `--brand-primary-2` | Secondary navy | `#152A5A` | — |
| `--brand-accent-blue` | Links, focus ring, primary fill | `#5AA5FF` | 4.74 |
| `--brand-gold` | Trophies and champions **only** | `#F4C542` | — |
| `--border-color` | Dividers and table lines | `#2A4570` | 1.60 |
| `--input` | Boundaries of controls — fields, and buttons drawn as an outline | `#5389DC` | 3.43 |

A divider only separates data, so 1.60 is enough for it. A control's edge is
how you know where the control is, so WCAG 1.4.11 asks 3:1 of it — which is
why `--input` has its own brighter value instead of every card on the site
being lightened to carry one control. Anything outlined *as* a control takes
`border-input`, not `border-border`: a field, and a button drawn as an outline
rather than a fill.

`--primary-foreground` is `var(--bg)`, not white: the brand blue has to stay
bright enough to be a link inside a card, and white on it measures 2.54.

### 3.4 Semantic

| Token | Role | Hex | On raised |
|---|---|---|---|
| `--success` | Win, qualified | `#22C55E` | 5.29 |
| `--danger` | Loss, eliminated, **error text** | `#FF8A8A` | 5.31 |
| `--warning` | Draw, needs attention | `#FBBF24` | 7.21 |
| `--info` | Information | `#3B82F6` | — |
| `--destructive` | The destructive **fill**, under a white label | `#DC2626` | 4.83 (white on it) |

`--danger` and `--destructive` are split because they do opposite jobs. Nearly
every use of `--danger` is an error message under `role="alert"` — the one
string that most has to be readable — while `--destructive` is a button fill
with white text on top. One value cannot serve both.

### 3.5 Competition accents

Each competition owns a colour. It names the competition in a chip on every
match card, so it is **read as text** and measured as text.

| Competition | Token | Hex | On raised |
|---|---|---|---|
| VPL — Premier League | `--comp-vpl` | `#6BADFF` | 5.19 |
| VCL — Champions League | `--comp-vcl` | `#B79DFB` | 5.29 |
| VCC — Crown Cup | `--comp-vcc` | `#E0A82E` | 5.63 |
| VSS — Super Shield | `--comp-vss` | `#14B8A6` | 4.84 |

VCC keeps a bronze-gold distinct from the trophy gold `#F4C542`, so champion
gold stays rare enough to mean something.

Two utilities carry the accent, both driven by a `--comp` custom property:

- `.comp-wash` — a 14% gradient across the top of a surface.
- `.comp-edge` — a 3px left border.

Set `--comp` inline from `COMPETITION_META[code].accentVar` and the surface
announces which competition it belongs to before a word is read.

### 3.6 Tables

Header `#0B1735` · row `#0F1F45` · row hover `#1A3170`.

Zebra rows rather than a full grid of lines: the row separation comes from
alternating fill, so the only borders left are the ones that group.

## 4. Type

Sora for display, Inter for everything else. The scale is a set of **roles**,
not sizes — each carries its own size, line height and weight, so a heading is
chosen by what it is rather than by how big it should be.

| Role | Size | Line height | Weight | Use |
|---|---|---|---|---|
| `text-display` | 2.5rem | 1.1 | 700 | Page title |
| `text-title` | 1.5rem | 1.33 | 700 | Section heading, article h2 |
| `text-subtitle` | 1.125rem | 1.55 | 600 | Card heading, article h3 |
| `text-body` | 0.9375rem | 1.6 | — | Prose, table cells |
| `text-small` | 0.8125rem | 1.54 | — | Captions, metadata |
| `text-score` | 2rem | 1 | 700 | A match score |
| `text-stat` | 1.25rem | 1.2 | 600 | A points total, a goal count |
| `text-rank` | 0.9375rem | 1.33 | 600 | A league position |

The three numeric roles are the point. Before them a score was the same size
as the club name beside it, and a table read like a spreadsheet. They set
`font-variant-numeric: tabular-nums` themselves, so figures line up in a
column without anyone remembering to ask.

## 5. Spacing, radius, elevation, motion

- **Space:** `--space-1..10` = 4, 8, 12, 16, 24, 32, 48px. Page sections sit at
  `--space-8` or `--space-10`; the old layout used a uniform 24 everywhere,
  which is why nothing read as grouped.
- **Radius:** `--radius` 0.75rem, with `sm`/`md`/`lg`/`xl` derived from it.
- **Elevation:** `--shadow-1..3`, exposed as `shadow-e1`/`e2`/`e3`. A surface
  step *plus* a soft shadow — never a shadow and a border.
- **Motion:** one easing (`--ease`) and two durations — `--duration-state`
  150ms for hover and focus, `--duration-entry` 200ms for something arriving.
  A `prefers-reduced-motion` block reduces all of it to near zero.

## 6. Components

### 6.1 Layout primitives

| Component | What it is |
|---|---|
| `PageHeader` | The top of a page: title, one sentence, one action, optional badges, optional back link |
| `SectionHeader` | The same shape one step down, inside a page |
| `EntityHeader` | A profile banner — club, player, manager, competition — with its crest or photo and the facts that qualify it |
| `Surface` | A raised surface: `level` 1 sits on the page, 2 sits on a level-1 surface |
| `CompetitionSurface` | A `Surface` washed and edged with a competition's colour |
| `StatTile` | One number with its label |
| `Toolbar` | Filters left, actions right, wrapping sensibly on a phone |
| `ProfilePhoto` | A photo, or the initial or shirt number that stands in for one |

These exist because the same thing was being built by hand in a dozen places
and drifting each time — four profile banners with three different name sizes,
eleven page headers with three different alignments.

### 6.2 shadcn/ui primitives

Buttons, inputs, selects, dialogs, tabs, badges, tables, skeletons, toasts.
Each needs **default, hover, focus-visible, active, disabled, loading**.

A tab is 40px tall with 16px of side padding, and the selected one steps *up*
the ramp with a shadow. Two things worth keeping from fixing it:

- **Never give a scrolling row a fixed height.** `overflow-x: auto` makes the
  other axis `auto` too, so a few pixels of vertical overflow become a
  scrollbar beside the last tab — very visible on Windows, where a scrollbar
  takes real width rather than floating over the content.
- **`.no-scrollbar` belongs on a row whose own contents show there is more to
  the side**, never on a table or the bracket, where the bar is the only sign
  the rest of the data exists.

### 6.3 Domain components

- **Match card** — competition edge, clubs, score at `text-score`, status.
- **Standings table** — position at `text-rank`, points at `text-stat`, form.
- **Bracket node** — a knockout tie: two legs, aggregate, winner.
- **Team crest** — falls back to initials.
- **Form guide** — last five as W/D/L pills.
- **Empty state** — every list has one.

## 7. Data-display patterns

- **Leaderboard row:** rank, player, crest, metric — per competition or combined.
- **Standings row:** pos, club, P W D L GF GA GD Pts, form. A points total
  carrying an adjustment is marked with an asterisk and explained under the
  table, never silently altered.
- **Empty state:** no fixtures, no results, no stats — each says what would
  make it fill.

## 8. Iconography and media

- Icons: lucide.
- Club crests and photos come from Supabase Storage; reserve their space so
  nothing shifts as they load.

### Asset storage rule

| Asset | Changes at runtime? | Where it lives | Reference |
|---|---|---|---|
| VFA logo | No | `/public/logos/` | bundled, CDN-served |
| Four competition logos | No | `/public/logos/` | bundled |
| Club crests | Yes | Supabase Storage → URL in DB | `teams.logo_url` |
| Player / manager photos | Yes | Supabase Storage → URL in DB | `players.photo_url` |
| News covers | Yes | Supabase Storage → URL in DB | `news.cover_url` |

Static brand assets are one-of-each and version-controlled. Dynamic media goes
to Storage; the database stores the URL, never binary.

## 9. Accessibility

- **Contrast:** `npm run ui:contrast`. 63 pairs, WCAG 2.2 — text 4.5:1
  (1.4.3), boundaries 3:1 (1.4.11). It is a check, not a claim: thirteen pairs
  failed the first time it ran, four of which an earlier version of this
  document had asserted were fine.
- **Focus:** a 2px `--ring` outline at 2px offset, applied globally in
  `globals.css` rather than per component, because several controls here are
  plain links and buttons.
- **Never colour alone:** result colours are always paired with a letter
  (W / D / L) or a word.
- **Motion:** honours `prefers-reduced-motion`.
- **360px:** `npm run ui:responsive` reads every rendered page for what would
  push it wider than the narrowest phone worth supporting. Two columns there is
  a layout and is reported as a note; three is a hazard, because three tracks
  leave about 69px of content each and a grid track cannot shrink below its
  longest unbreakable word.

Full a11y requirements: [10-non-functional-requirements.md](./10-non-functional-requirements.md).

## 10. Settled

- No light theme.
- Depth comes from the surface ramp, never from a border as well.
- Colour values are measured, not asserted; the measurement runs in CI-able
  form as `npm run ui:contrast`.
- Headings are chosen from roles, not sizes.
- `--danger` is a text colour and `--destructive` is a fill; they are separate
  tokens on purpose.

Still open: logo lockup and spacing rules, once the brand assets exist.

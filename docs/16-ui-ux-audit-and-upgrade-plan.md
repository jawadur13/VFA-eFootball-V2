# VFA — UI/UX audit and upgrade plan

**Date:** 2026-11-08 · **Status:** plan only, nothing implemented · **Branch at audit:** `dev` (after PR #15, plus PR #16 open)

**Scope.** This covers how VFA looks, feels and is used, for every audience:
- fans, on the public site;
- managers, on the dashboard and in the live auction;
- league staff, on the admin panel.

**Hard constraint.** No database schema and no server-function changes. Every fix below works through layout, components, copy, navigation, client behaviour, or new ways of reading data the app already reads. Where a fix needs a new read query (for example, showing Season 08 goals beside each auction pool player), it uses existing tables and views only.

---

## 1. How the audit was done

| Track | Audience | Method | Evidence |
|---|---|---|---|
| Public site | Fans (phones first, Bangladesh, some Bangla) | Headless Chromium on the live site at 390, 768 and 1280 px. Covered 33 routes. Measured overflow, console errors, tap targets, text size, alt text, heading order, contrast, CLS, and took screenshots. | Screenshots and metrics in the session scratchpad (`audit-public/`) |
| Logged-in areas | Managers, admins | Line-by-line code review of `src/app/dashboard/**`, `src/app/admin/**`, `src/features/auction-live/**` and `src/components/**`, with step counts for the most frequent tasks | `file:line` citations below |
| Design system | Everyone | Token review of `globals.css` and the UI kit. WCAG contrast computed for every token on every surface. Usage counts across `src/` | Contrast tables in §3 |

Rubric: the ui-ux-pro-max quick reference (accessibility, touch, performance/CLS, layout, type and colour, navigation, forms and feedback, data display), plus `pro-rules.md`.

I re-checked the P0 findings myself before including them. The competition 404 and the one-tap match delete are both confirmed.

## 2. Scorecard

| Area | P0 broken / data loss | P1 hurts many users or frequent tasks | P2 polish |
|---|---|---|---|
| Public site | 1 | 13 | 17 |
| Managers | 0 | 6 | 9 |
| Admins | 2 | 11 | 17 |
| Design system | 1 | 9 | 13 |
| **Total** | **4** | **39** | **56** |

**What is already good, and must be kept:**
- No horizontal page overflow at any width, no console errors, and no failed requests on any public route.
- Every text token passes AA on every surface. There is a strong global focus outline, a global reduced-motion rule, safe-area utilities, a single icon family (lucide), and tabular numerals.
- Skip links, `aria-sort` on sortable headers, filters held in the URL, and a focus-trapped mobile drawer.
- Plain, kind copy and explanatory empty states in the dashboard. A role-filtered admin nav. An "open loops" admin overview.
- Archive pages read well on tablet and desktop. The match head-to-head block is a strong feature. Competition colours are always paired with a text label.

**Overall verdict:**
- **The foundation is good and the design system is only half-adopted.** Phones get desktop layouts squeezed down, and the off-season leaves the most-linked pages empty.
- **The live auction on a phone is the screen with the highest stakes, and the weakest one.**
- **Admin result entry and the Fixtures tab are slow and have unguarded destructive actions.**

---

## 3. Findings

IDs are stable; the phases in §4 refer to them.

### 3.1 P0: fix first

| ID | Finding | Evidence | Fix (presentation only) |
|---|---|---|---|
| **C1** | Competition badges on every Season 08 result card, the match breadcrumb, and the match hero link to `/competitions/<slug>`, which renders "Page not found" with HTTP 200 (a soft 404). | Verified with `curl`; `comp-pl-390.png` | Archived matches link to `/seasons/<season>/competitions/<slug>`. Off-season, `/competitions/<slug>` points to the latest season's page. Unknown slugs return a real `notFound()`. The 404 page's "Browse competitions" goes to `/seasons`. |
| **A1** | Deleting a match is one tap on a trash icon right next to "Result". The server does not block deleting a played match. | `admin/competitions/[slug]/match-controls.tsx:127-145`; `fixtures-actions.ts:318-348` | Reuse `components/delete-button.tsx`. The confirm dialog names the match and its score. Played matches need a typed confirmation. |
| **A2** | Deleting a stage is one tap, though the card shows "{n} matches". | `stages-manager.tsx:296,300-313` | Same confirm dialog, naming the match count. |
| **D1** | Chat uses white text on the brand blue (#5aa5ff): 2.54:1. | `chat-panel.tsx:415,511`; `chat-widget.tsx:79` | `text-primary-foreground` (7.66:1). `globals.css:124-128` already warns against this pairing. |

### 3.2 Public site

| ID | Sev | Finding | Fix |
|---|---|---|---|
| E1 | P1 | `/matchday`, `/fixtures`, `/results`, `/schedule`, `/standings`, `/stats` and `/competitions` render one line, "No season is running yet.": no `h1`, no links. "Yet" is wrong right after Season 08 finished. | A per-page off-season state: an `h1` with the page name, "Season 08 has finished · Season 09 starts after the auction", a primary button to the matching archive page, and a secondary button to `/auction`. Optionally an embedded read-only S08 table or results with an "Archived" badge. |
| G1 | P1 | The floating "Ask the VFA Assistant" button (56 px, fixed bottom-right) covers standings rows, "All honours →", records cells and the auction clubs table at 390 px. | Bottom padding on `main` for phones. A 48 px button that hides on scroll-down and comes back on scroll-up. Hidden on data-dense pages, with "Ask" moved to the menu there. |
| G2 | P1 | Primary links have tiny tap targets: stats player links 19 px, honours club links 19 px, the match breadcrumb 16 px, the footer bottom row 20 px. | Whole-row links with a 44 px minimum height, or pseudo-element hit areas. Footer links 44 px tall. |
| G3 | P1 | CLS: `/schedule` 0.72 (390), `/auction` and `/auction-rule` about 0.38, `/players` 0.27, `/matches/[id]` 0.15, `/teams` 0.15. | Skeletons at the final height. `aspect-ratio` on crests and news images. Render empty states on the server. Target CLS below 0.1 on every route. |
| S1 | P1 | Phone standings scroll sideways with no cue and truncate names ("Blaze Dominio…"). W/D/L/GD and form are off-screen. The 768 px version is excellent. | Phone column set `# · crest · short name · P · GD · Pts · form dots`, a sticky first columns, and a right-edge fade when there is more to scroll. |
| MA1 | P1 | The phone match hero stacks crest/name/0/crest/name/5 vertically (about 460 px), so the score never appears on one line. | The desktop composition on phones: 48–56 px crests, a 40 px "0 – 5" in the middle, about 180 px tall. |
| MA2 | P1 | The match page shows no date anywhere. Head-to-head rows show only the season. | Date under the competition line. Dates and links on head-to-head rows. |
| N1 | P1 | `/news` renders all 69 articles (27,138 px at 390) and each card repeats the headline already in its image. | Paginate at 12, or "Load more". Filter chips by type or season. A compact list (thumbnail left) after the first featured card. |
| T1 | P1 | The team tab bar is clipped at 390 ("This", "Opponents (2"). The old panel stays on screen while a new tab loads. | A fade cue on the scrollable tab list. An instant skeleton on tab press. Off-season, default to History and hide "Squad (0)" and "Fixtures". |
| P1p | P1 | `/players` opens on free-agent goalkeepers whose avatars show "1" (reads like a rank). Four stacked filters push results about 430 px down. | Default to current squads or top scorers. Initials avatars with a small "#1" chip. One-row "Filters (n)" on phones. |
| A1p | P1 | `/auction` is 15,401 px at 390. Thirteen filter chips wrap onto six rows. "FW · Astral Warriors" reads as "already owned". | One horizontally scrolling chip row per filter set. Categories as accordions (Marquee open). "S08: Astral Warriors". A one-line legend for the clubs table. |
| A2p | P1 | `/auction-rule` has 225 text nodes under 12 px, many in Bangla, and white text on light bars at 1.6–2.5:1. | A 13 px floor (14 px for Bangla). Dark text on light bars, or values placed outside the bars. |
| G4 | P2 | The footer floats mid-page on short pages at 1280 px. | `body` as a min-height-100dvh flex column, with `main` set to `flex:1`. |
| G5 | P2 | The mobile menu is a flat list of 17 links. "Auction" and "Live auction" sit side by side. Off-season, seven links lead to empty pages. | The footer's groups (Matches / Tables / The League) in the menu. One auction entry ("S09 Auction · starting soon"). An "S08 archive" link pinned near the top in the off-season. |
| G6 | P2 | Inconsistent copy and numbers. "7 seasons" while listing 01–08. Records mentions "Season 09". S08 card says 187/868 but the article says 184/853. "Season 08" vs "Season 8". ISO dates vs "4 Sept 2026". | One date format ("4 Sep 2026") and one season label ("Season 08"). Correct the copy. **Content check for the owner: the S08 totals mismatch.** |
| H1–H3 | P2 | Home: winner cards have no crests or links. News cards repeat the headline. The off-season hero undersells the auction. | Crests and finals links. Cropped image band. Off-season hero leads with "S09 Auction · Starting soon" next to "Season 08 archive". |
| S2–S6 | P2 | No standings zones. Results repeat "GW18" on every card and pagination says only "Page 1". Stats prints Goals twice. S08 competition cards are thin. Season header has both tabs and a dropdown. | Zone left-borders with a legend. "Page 1 of 4" or gameweek chips. Replace the duplicate column (assists, goals per match, MOTM). Winner and runner-up on competition cards. One scrollable tab row, with the season switcher in the title. |
| T2–T4 | P2 | Team History is 30,144 px on phones. "No club bio yet." shown publicly. `/teams` lists inactive clubs first. | Group by season and collapse the match list. Hide empty bios. Active clubs first, with "Former clubs" collapsed. |
| P2p, M1 | P2 | Player profile shows avatar "1", an "Involvement" tile that duplicates other tiles, and no last-club context. Manager profile is nearly empty. | Initials avatars. Apps or MOTM tiles. "Last club: … (S08)". Manager page shows club record and honours during his tenure. |
| MA3 | P2 | The match breadcrumb goes to an empty `/results`. The Form widget shows "—". Head-to-head scores do not line up. | Archive breadcrumb. Hide empty Form. A three-column head-to-head grid. |
| HR1–HR2, R1, SE1, A3 | P2 | Honours table wraps on phones. Records has missing crests and no fallback. `/rules` is 55,070 px with h1→h3 jumps and no back-to-top. Search results are bare. `/auction-rule` has its own visual system. | Phone list layouts. An initials fallback. h2 sections with a sticky "Contents" control. Club and crest in search results. Merge onto site tokens (D5). |

### 3.3 Managers

| ID | Sev | Finding | Fix |
|---|---|---|---|
| M1 | P1 | The auction is hard to find while it is live. It is the last link in a horizontally scrolling nav with a hidden scrollbar, and `/dashboard` has no banner. (`dashboard-nav.tsx:13,21`) | While an auction is open: Auction moves first in the nav with a live badge, plus a top card on `/dashboard` (uses the existing `findOpenAuction()`). |
| M2 | P1 | On a phone the timer and the Bid button can't both be on screen. (`manager-auction.tsx:53-55`, `LotCard.tsx:31-47`, `Countdown.tsx:15`, `BidPanel.tsx:98-107`) | A compact lot header on small screens, and a **sticky bottom bid bar** (main bid, the three quick bids, seconds left), `pb-safe`. |
| M3 | P1 | "You're winning" is faint text on a disabled button. "Outbid" has no signal. The manager view has no screen-reader announcement. (`BidPanel.tsx:72,81,108`) | A status pill above the bar ("You lead at 12.5 CR ✓" / "Outbid — 13.0 CR by Vortex FC"). A brief highlight on change. Reuse LiveView's `announcement()` in a live region. |
| M4 | P1 | English and Bangla are mixed on the manager auction screen. BidPanel strings are hard-coded English and there is no language toggle. | Move the BidPanel copy into `L` (en/bn) and add the toggle to the page header. |
| M9 | P1 | Squad edits need one Save per player (about 72 actions for 24 players), with no "unsaved" marker. Edits are lost on navigation. (`squad-editor.tsx:48,66-146`) | Track changed rows on the client. An "Unsaved" chip per row. A sticky "Save N changes" bar that calls the existing action per row with one summary toast. A `beforeunload` guard. |
| M11 | P1 | Uploading a crest or photo looks finished but is not saved until "Save branding". (`image-upload.tsx:85-86`, `branding-form.tsx:62-77`) | After upload: "New crest ready — press Save to publish", or submit the form automatically. |
| M5, M6, M8, M10, M12–M16 | P2 | Bid labels lack "CR". Raw RPC errors are shown. The auction page has no heading. Shirt-number inputs are 36 px with no numeric keypad. The bio limit has no live counter. "Use an address" URL option is shown to managers. Dashboard nav links are about 32 px. The symbol key is crammed into the page description. No-club states are inconsistent. | "Bid 12.5 CR", "+1 CR → 13.5". A friendly error map. PageHeader. `inputMode="numeric"` and 44 px. An always-on "n / N" counter. Hide the URL option on the dashboard. 44 px nav links. A legend row with lucide icons. One no-club EmptyState. |

### 3.4 Admins

| ID | Sev | Finding | Fix |
|---|---|---|---|
| A3 | P1 | Other one-tap destructive actions: delete round, remove team from group (a 22 px chip), squad release, adjustment "Lift", auction "Undo last sale", season "Activate". | One shared `ConfirmAction` dialog that names the object; an undo toast where possible. |
| A4 | P1 | Saving scores while Status is still "Scheduled" toasts "Result saved.", but the match does not count and MOTM stays locked. (`match-forms.tsx:69,76,115-129`) | Switch to Played automatically once both scores are in, and say so. The toast states the real outcome. |
| A5 | P1 | Goals and assists are entered one player per submit, from an ungrouped list of about 48 names with no search. Four separate Save buttons. About 30 steps per match. | Two squad lists with +/− steppers for goals and assists, grouped by club, and one "Save scorers" that calls the existing `savePlayerStat` per changed row. A progress checklist (Score ✓ · MOTM · Scorers 2/3). Target: about 12 steps. |
| A6 | P1 | "Back" from a match always goes to the competition, losing the filtered list. No "next match" link. | Carry `?from=` on list links. Add "Next match without a result in this Gameweek →". |
| A7 | P1 | "Set week" starts on "Unassigned", so pressing it clears the Gameweek for the whole round. (`round-controls.tsx:102-140`) | Pre-select the current week. Disable the button until the choice changes. Confirm before clearing. |
| A8 | P1 | Fixture actions succeed silently: `useToastAction` there only toasts errors. (`fixtures-shared.tsx:42-51`) | One shared `useToastAction`: success toast, error inline (also fixes X3). |
| A9 | P1 | Live desk: "Undo last sale" runs on one tap. "Pick" explains why it is disabled only on hover, which touch users never see. Errors show only at the top. (`AdminDesk.tsx:90-118`) | Confirm Undo, naming the player and price. A visible inline hint. Errors next to the control. Optional "Pick & resume" (chains the existing calls). |
| A10 | P1 | Activating a season is one click, while Close and Reopen need a typed phrase. | A confirm dialog. |
| A11 | P1 | Players list pagination drops search, position, squad and sort. | Carry all params (the pattern in `matches/page.tsx:415-422`). |
| A12 | P1 | Admin squad builder: one-tap release, a 372 px row that overflows phones, per-row Save, create form closes before the result returns. | Confirm or undo on release. A wrapping row. Shared "Save N changes" bar (X4). Keep the form open until success. |
| A13 | P1 | Only `/admin/matches` has phone cards. Teams, players, managers, news, competitions and fixtures scroll sideways with icon-only actions. | `ResponsiveTable` (§4 Phase 2) with a card list on phones and labelled actions. |
| A14–A30 | P2 | Raw enum values and ISO dates. "Nihil" vs "TBD". Competition page opens on Settings, not Fixtures. Unlabelled rename inputs. Dialogs close silently, with generic "Edit team" labels. Ambiguous Reinstate/Archive icons. "Make current" gives no feedback. Award chips have no `aria-pressed` and are 28 px. "Apply" shows a minus icon. Bare no-season states. Auction setup tabs are not in the URL and Start ignores unsaved settings. "Season 09" is hard-coded. Nav icon reused for Auction. Mobile header hides the section. Error page says "check the server logs". Inputs are under 44 px. | One `lib/labels.ts` label map and one date formatter. Fixtures as the default tab. Labelled inputs. Success toasts and specific aria-labels. Clear icons with text. `aria-pressed` with 44 px chips. Tabs in the URL with a warning about unsaved settings. Season name from data. Its own icon. Section name in the mobile header. A friendly error page. Kit-level touch sizes (D6). |

### 3.5 Design system

**Contrast summary (WCAG 2.x).** Every text token passes AA on every surface: fg, fg-body, fg-muted, fg-subtle, gold, warning, success, danger and the comp colours. accent-blue only just passes on hover, at 4.52.

Failures:

| Pair | Ratio | Needed |
|---|---|---|
| White on #5aa5ff (D1) | 2.54 | 4.5 |
| Kit focus ring `ring-ring/50` | 2.32–2.72 | 3.0 |
| FormGuide W/L pills in table rows | 3.76–4.42 | 4.5 |
| Select chevron at `opacity-50` | 2.58 | 3.0 |
| `--info` as text on cards | 4.20 | 4.5 |
| `border-border` used as a control boundary | 1.60 | 3.0 |

| ID | Sev | Finding | Fix |
|---|---|---|---|
| D2 | P1 | Button, Input, Select and Badge use `outline-none` and a `ring-ring/50` ring at 2.3–2.7:1. That overrides the strong global `:focus-visible` outline. | Drop the overrides so the global outline shows, or use `ring-2 ring-ring ring-offset-2 ring-offset-bg`. |
| D3 | P1 | A Bangla font is loaded only on `/auction-rule`. `/auction` and `/dashboard/auction` render full Bangla in a system fallback, and the Sora headings have no Bangla glyphs. | Load one Bengali face (e.g. Hind Siliguri) in the root layout, after Inter in `--font-sans` and `--font-display`; unicode-range means only Bangla text downloads it. Add a global `:lang(bn)` rhythm (14–16 px minimum, line-height 1.75). |
| D4 | P1 | Three card systems compete. `Surface` has 0 uses. There are 133 hand-rolled `rounded-xl bg-bg-elev` blocks in 71 files, plus shadcn `Card` in 8 admin files with different padding. 15 hand-rolled empty states. | `Surface` becomes the single container (level, padding, `as`, interactive) and `Card` becomes an alias. Codemod the hand-rolled blocks. |
| D5 | P1 | The auction explainer forks the palette as `auc-*` tokens, with off-palette colours (#34c77b, `#071226`) and 37 arbitrary text sizes (20 at 11 px, 5 at 10 px). The live auction hand-rolls its buttons and chips (4 px radius next to 16 px; opacity 0.4 next to 0.5). | Point `auc-*` at the core variables and keep only protect, keep and auction. Live auction moves onto `<Button>` (new `size="xl"`, `variant="warning"`) and a `ToggleChip`. |
| D6 | P1 | Under 44 px on touch: Input and Select (36), Tabs (40), Pagination (about 36), SortHeader and CompetitionBadge links (about 22), nav search (36). | Add `pointer-coarse:h-11` to Input, Select and Tabs. Build Pagination from Button. Invisible enlarged hit areas for inline links. |
| D7 | P1 | Badge has no success, warning, danger, gold or live variants, so chips are hand-rolled and "Champion" renders blue. | Add those variants plus `comp-*` (all at least 5.2:1). Gold is for honours and money only. |
| D8 | P1 | Tables force sideways scrolling: records 720 px minimum width, team panels 640 and 560 px minimum widths. Raw `<table>` in admin audit, fixtures and ClubTable. | Shared `ResponsiveTable` (column priorities, sticky first column, card list on phones). |
| D9 | P1 | FormGuide pills are 20 px with 11 px text and fail AA in rows. | Solid fills with dark text (`bg-success text-bg` 8.54, `bg-warning text-bg` 11.66), `size-6` with `text-small`, and a marker on the latest result. |
| D10–D22 | P2 | `rounded-xl` and `rounded-2xl` both compile to 16 px, and seven radii are in use. Off-scale text sizes. Body text is 15 px. Dialog surface is darker than its trigger. shadcn `shadow-*` bypasses e1–e3. ★✓◆ glyphs used as icons. `transition-all` on Button. SectionHeader is used 3 times against 44 hand-rolled h2s. Match scores do not use the display font. Nav search duplicates Input. Disabled opacity varies. `--info` fails as text. | A role per radius. A lint rule for arbitrary text sizes. 16 px prose on phones. Dialog on `bg-bg-raised shadow-e3`. Map shadows to e1–e3. lucide Star/Check/Diamond. Colour-only transitions. SectionHeader v2. Sora tabular scores. One Input. Opacity 0.5 everywhere. Lighten `--info` to about #7ab4ff. |

---

## 4. Upgrade plan

The phases are ordered by risk and by the calendar. **The real Season 09 auction is close, so auction-day work comes straight after the hotfixes.** Each phase ships as its own PR from `dev` to `main`, as usual. Every phase ends with the verification gate in §5.

### Phase 0: Hotfixes (about ½ day)

Small, isolated, high-impact.
- **C1:** competition links go to the season routes; a real 404 for unknown slugs; the 404 page's CTA goes to `/seasons`.
- **A1, A2:** confirm dialogs on match and stage delete (reuse `DeleteButton`); a typed confirmation for played matches.
- **D1:** chat contrast.
- **G1:** floating assistant button. Phone bottom padding, 48 px, hide on scroll-down, hidden on standings, stats and auction.
- **A7:** "Set week" pre-selects the current week and stays disabled until changed.

### Phase 1: Auction-day readiness (about 1½–2 days; before the real auction)

**Managers' bidding screen:**
- **M2:** sticky bottom bid bar (main bid, +1/+2/+5, seconds left) with a compact lot header on phones.
- **M3:** lead/outbid status pill, a brief flash on change, and an `aria-live` announcement.
- **M4 and M5:** all BidPanel copy in `L` (en/bn), a language toggle, and "CR" on every amount.
- **M1:** while an auction is open, Auction is first in the nav with a live badge, plus a `/dashboard` banner.
- **M6 and M8:** friendly error map and a page heading.

**Public `/auction`:**
- **A1p:** one-row scrolling chip filters, category accordions, the "S08: Club" prefix, a clubs-table legend.
- **"More detail":** each pool player's S08 goals and assists (read from `player_season_stats`).
- **G3:** CLS under 0.1.

**`/auction-rule` (A2p):**
- 13/14 px text floor and readable bar labels.
- **D5, first half:** merge the `auc-*` colours into the core tokens.

**Admin desk:**
- **A9:** confirm Undo, a visible Pick hint, errors next to the control.
- **A22:** setup tabs in the URL, and a warning about unsaved settings on Start.

**Fonts (D3):** global Bengali face and `:lang(bn)` rhythm, needed by every auction screen.

**Acceptance:** on a 390×667 phone with the Bangla toggle on, a manager sees the timer, current bid, lead status and Bid button without scrolling, and everything on screen is in one language. Rehearse in the demo auction.

### Phase 2: Design-system foundation (about 2–3 days)

The shared pieces that make Phases 3–5 fast and consistent:
1. **Kit fixes:**
   - **D2:** focus ring.
   - **D6:** 44 px touch sizing on Input, Select, Tabs and Pagination.
   - **D7:** semantic Badge variants.
   - **D12:** dialog surface.
   - **D13:** shadow mapping.
   - **D16:** colour-only transitions.
   - Standard disabled opacity.
   - Lighter `--info`.
2. **`Surface` as the single container (D4).** `Card` becomes an alias; codemod the 133 hand-rolled blocks, area by area.
3. **New shared components:**

   | Component | Purpose | Used in |
   |---|---|---|
   | `ResponsiveTable` | Column priorities, sticky first column, edge fade, phone card list | Standings, stats, records, honours, team history, career, admin lists, ClubTable |
   | `EmptyState` v2 | Icon, title, why, action | 51 existing uses plus 15 hand-rolled ones, off-season pages |
   | `SectionHeader` v2 | Kicker, title, href or action | 44 hand-rolled h2s |
   | `ClubBadge` | Crest at 20/28/40/64/96 px with a shield initials fallback | Everywhere a club appears, including auction and records |
   | `FormGuide` v2 | AA-safe solid pills, latest marked | Standings, team overview, match preview |
   | `ToggleChip` / `ChipGroup` | `aria-pressed`, 44 px, scrollable row | Filters on auction, players, news, awards |
   | `StatTile` / `StatRow` / `LeaderRow` | Big numbers and leaderboards | Profiles, home, BidPanel, records, awards |
   | `ConfirmAction` | Names the object; optional typed phrase; optional undo toast | Every destructive admin and manager action (X2) |
   | `SaveBar` | Changed-row tracking, "Save N changes", unsaved guard | Both squad editors (X4) |

4. **`lib/labels.ts`:** status/enum labels, one date formatter ("4 Sep 2026"), one season label ("Season 08"), "TBD" everywhere (X5, G6).
5. **Layout:** sticky footer (G4); 16 px prose on phones (D11); a radius role scale (D10); a lint rule for arbitrary text sizes.

**Acceptance:**
- No hand-rolled card or empty-state blocks remain in touched areas.
- `scripts/contrast-check.mjs` is extended to the new pairs, and all pass.
- Every interactive kit control is at least 44 px on a coarse pointer.

### Phase 3: Admin and manager workflows (about 3 days)

| Task | Now | Target | Items |
|---|---|---|---|
| Enter a match result | About 30 steps | About 12 | A4 auto-Played and an honest toast; A5 squad steppers with one Save and a checklist; A6 return-to-list and "Next match without a result" |
| Put a round into a Gameweek | 6 steps, silent, wipe risk | 4 | A7 (done in Phase 0); A8 success toasts; A19 Fixtures as the default tab |
| Squad change (manager or admin) | About 72 actions for 24 players | About 2 per player plus one Save | M9 and A12 via `SaveBar`; confirm or undo on release |

Also in this phase:
- **Destructive-action sweep (A3, A10, A25, A27).** `ConfirmAction` on round delete, group removal, release, Lift, Activate and Reinstate.
- **Admin on phones (A13).** `ResponsiveTable` cards for teams, players, managers, news, competitions and fixtures, with labelled actions.
- **Wayfinding (A6, A21).** Section name in the mobile header, its own Auction icon, an aria-label on the sidebar, 44 px links.
- **Forms and feedback:**
  - **X3:** one `useToastAction`.
  - **A11:** carry all filter params.
  - **A17:** specific labels and success toasts on dialogs.
  - **A18:** "Make current" feedback.
  - **A24:** award chips.
  - **A20:** labelled inputs.
  - **A26:** friendly error page.
- **Manager polish:**
  - **M10:** numeric shirt input.
  - **M11:** uploads say they still need saving.
  - **M12:** live counters.
  - **M13:** hide the URL option.
  - **M14–M16:** nav, key and empty states.

**Acceptance:**
- Step counts are re-measured against the table.
- No destructive action runs on one tap.
- Every admin list works at 390 px without sideways scrolling.

### Phase 4: Public site, phones first (about 3–4 days)

1. **Off-season and navigation:**
   - **E1:** per-page off-season states with archive links.
   - **H3:** an off-season home hero led by the auction and the archive.
   - **G5:** grouped mobile menu with one auction entry.
   - **MA3:** archive breadcrumbs.
2. **Tables:**
   - **S1:** phone standings with form dots and zones (S2).
   - **HR1:** honours list.
   - **T2:** team history grouped by season.
   - Records (HR2 crest fallback).
   - **S4:** stats without the duplicate column.
3. **Match page:**
   - **MA1:** a single-line score hero.
   - **MA2:** date, plus dated and linked head-to-head rows.
   - **MA3:** aligned head-to-head grid.
4. **Lists:**
   - **N1:** paginated, filterable news with compact cards (also H2).
   - **P1p:** players directory defaults and compact filters.
   - **T4:** active clubs first.
   - **S3:** results pagination.
5. **Profiles and polish:**
   - **T1, T3:** team tabs and tiles.
   - **P2p:** player avatar, tiles and last club.
   - **R1:** rules headings and sticky contents.
   - **SE1:** search results.
   - **G2:** tap targets.
   - **G3:** CLS on remaining routes.
   - **G6:** copy and date consistency.

**Acceptance:**
- At 390 px, standings show position, club, P, GD, Pts and form without scrolling.
- Every off-season page has an `h1` and a way forward.
- CLS under 0.1 on every route.
- Every primary link is at least 44 px.

### Phase 5: "More detail" (about 2–3 days)

Adds information using data the app already stores and shows somewhere:

| Where | Add | Source already in the app |
|---|---|---|
| Standings (phone) | Last-5 form dots, GD | The same table at 768 px and up |
| Standings | Zones (champion / VCL places / bottom), with a legend | Final positions; honours |
| Home S08 cards | Crests, final scores, links to the finals | Results, crests |
| Team overview | Last 5 with form, biggest win, top scorer, finishing-position sparkline, "vs every club" teaser | History and Opponents tabs, stats views |
| Match page | Date, stage path ("Semi-final agg. 2–2 → Final"), each side's league position | Results notes, standings |
| Player profile | Per-competition split, MOTM count, league rank, honours won | `player_competition_stats`, matches.motm, honours |
| Manager profile | Club record and trophies during his tenure | Team records, honours |
| Competition (S08) | Winner/runner-up header, top scorer and assists, link to the final | S08 overview |
| Stats leaderboard | Crest, goals per match, assists, MOTM | Crests, match MOTM |
| Records | Links on "Biggest win" and "Highest-scoring match" | Match pages |
| Search | Club and crest for players, crest thumbnails for news | Players directory |
| News article | Linked player and club names, an S08 stats card | Profiles, stats |
| Auction pool | S08 goals and assists per player (done in Phase 1) | `player_season_stats` |

### Phase 6: Visual identity pass (about 1–2 days)

- **Matchday, not SaaS.** Use the unused `CompetitionSurface` and the competition logos already shipped in `public/logos/VFA_*_logo.webp` (only the footer uses them today) on competition pages, match cards, fixture headers and `CompetitionBadge`.
- **Gold** means honours and money only. Scores, points and stats use Sora with tabular figures.
- **Crests** appear everywhere a club appears, including the auction clubs table and bid history.
- **Auction.** One auction look (finish D5). `board-grid` and `hatch` become global textures. One gated "SOLD" celebration using the existing `auc-pulse-ring`, respecting reduced motion.
- **Bangla.** A shared language toggle for key labels and empty states beyond the auction (the strings are client-side, with no database change).

**Total estimate:** about 13–18 working days of implementation, done phase by phase with review. Phases 0 and 1 (about 2–2½ days) are the part to finish before the real auction.

---

## 5. Verification gate (every phase)

1. `npm run typecheck`, `npm run lint`, unit tests and DB tests all green, and a production build.
2. **Browser sweep** of every touched route at 390, 768 and 1280 px:
   - no horizontal overflow and no console errors;
   - CLS below 0.1;
   - tap targets at least 44 px;
   - no text below 12 px (13 px for Bangla);
   - screenshots reviewed by eye.
3. `scripts/contrast-check.mjs` extended to the new token pairs; all pass.
4. Keyboard pass on touched flows: visible focus, logical order, dialogs trap and return focus.
5. Phase 1 only: a full demo-auction rehearsal on a real phone, in Bangla and in English.

## 6. Out of scope

- Database schema, RLS, triggers, RPCs and server actions' behaviour. A few fixes call existing actions differently, for example once per changed row; none changes what an action does.
- New features with new data (for example appearances or clean sheets, which the database does not record).
- Content corrections the owner must decide: the Season 08 totals mismatch (G6) and the Season 02/09 wording on Records.

## 7. Decisions for the owner before implementation

1. **Order.** Phases 0 and 1 before the real auction, then 2 → 6? (Recommended.)
2. **Floating assistant button (G1).** Hide it on data-dense pages, or only shrink it and auto-hide it while scrolling?
3. **Off-season pages (E1).** Embed the Season 08 archive in place (the table and results shown read-only), or only link to it?
4. **Bangla beyond the auction (Phase 6).** Key labels only, or a full site toggle later?

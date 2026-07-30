# Implementation Response: Schedule Generation And Gameweek Rules

All 12 tasks from the implementation brief have been completed. Both `npm run lint` (0 errors, 0 warnings) and `npx tsc --noEmit` (0 errors) pass cleanly.

---

## Task 1 — Enforce Competition-Specific Formats

**Files:** `actions.ts`, `config-form.tsx`, `page.tsx`

**What:** Restrict which competition formats each competition code can use.

**How:**
- Added `COMPETITION_FORMATS` lookup map in `actions.ts`:
  - `VPL` → `round_robin` only
  - `VCL` → `swiss_ko` or `groups_ko` only
  - `VCC` / `VSS` → `knockout` only
- In `updateCompetitionConfig`, the server fetches the competition code and rejects formats not in the allowed set.
- `config-form.tsx` now receives the competition `code` and filters the format `<Select>` to show only valid options via `FORMATS_BY_CODE`.

---

## Task 2 — Enforce Competition-Specific Stage Types

**Files:** `actions.ts`, `stages-manager.tsx`

**What:** Restrict which stage types can be created per competition format.

**How:**
- Added `STAGE_TYPES_BY_FORMAT` lookup map:
  - `round_robin` → `league`
  - `swiss_ko` → `swiss`, `knockout`
  - `groups_ko` → `group`, `knockout`
  - `knockout` → `knockout`
- `createStage` fetches the competition format and rejects stage types not in the allowed set.
- `stages-manager.tsx` now uses `STAGE_TYPES_BY_FORMAT[competitionFormat]` to populate the type `<Select>`, and hides the select entirely when only one type is available.

---

## Task 3 — Restrict Fixture Generation To Approved Stages

**Files:** `fixtures-actions.ts`, `stages-manager.tsx`

**What:** Only VPL league stages and VCL group stages can generate fixtures.

**How:**
- `generateRounds` now fetches the competition code/format before generating and rejects invalid combinations:
  - VPL: only league stages
  - VCL: only group stages
  - VCC/VSS: always rejected
- `StageCard` in `stages-manager.tsx` uses `canGenerateFixtures()` to conditionally show/hide the generate button. Swiss and knockout stages show a message directing to manual creation.
- VPL league stages no longer show a toggleable `double_round` checkbox — it's forced on via a hidden input. VCL group stages always generate single round-robin.

---

## Task 4 — Make VCL Group Fixture Generation Automatic After Group Setup

**Files:** `stages-manager.tsx`

**What:** VCL group stages get a dedicated fixture generation action.

**How:**
- In `StageCard`, when `competitionCode === "VCL"` and `stage.type === "group"`, a "Generate group fixtures" button appears below the group blocks.
- This uses the same `generateRounds` action with `double_round=off`.
- The UI shows "Replaces existing group-stage fixtures." as a warning.

---

## Task 5 — Preserve Manual Creation For Swiss And Knockout

**Files:** `fixtures-manager.tsx`, `fixtures-actions.ts`

**What:** Manual match creation works for Swiss/knockout stages, with proper team requirements.

**How:**
- `fixtures-manager.tsx` now includes `swiss` stages in the manual stages filter (was previously only excluding `league`, now excludes both `league` and `group`).
- `CreateMatch` detects the selected stage type:
  - For Swiss stages: labels show "(required)", both home/away must be selected, button is disabled unless both are set.
  - For knockout stages: TBD slots remain available (optional teams).
- Server-side: `createMatch` fetches the stage type and rejects Swiss matches without both teams.

---

## Task 6 — BYE Handling

**Files:** `fixtures-actions.ts`

**What:** Visible BYE match rows for odd-team round-robin schedules.

**How:**
- The `roundRobin` function now returns `{ pairings, byeTeam }` per round instead of silently dropping BYE pairings.
- In `generateRounds`, when a round has a BYE team, a match row is inserted with:
  - `home_team_id`: the resting team
  - `away_team_id`: `null`
  - `status`: `"bye"`
- This implements **Option A** (visible BYE rows) from the brief.

---

## Task 7 — Enforce One Match Per Team Per Round

**Files:** `fixtures-actions.ts`

**What:** Server-side validation prevents the same team being in two non-BYE matches in the same round.

**How:**
- Added `checkTeamRoundConflict(matchId, roundId)` which:
  - Fetches the match's home/away teams
  - Queries for existing matches in the target round with those teams (excluding the match itself and BYE matches)
  - Returns an error string if conflicts exist
- This is called in `assignRound` before updating `round_id`.
- The validation also scopes appropriately for group stages.

---

## Task 8 — Gameweek Status: Active And Completed

**Files:** `week-dialog.tsx`, `actions.ts`, `page.tsx`, `schedule/page.tsx`

**What:** UI uses "Active"/"Completed" terminology while the database enum remains `open`/`completed`.

**How:**
- **Presentation-layer mapping:** The database value `open` is presented everywhere as `Active`, while `completed` stays as `Completed`.
- `week-dialog.tsx`: `<SelectItem>` value is still `"open"` but the label says `"Active"`.
- `admin/weeks/page.tsx` and `(public)/schedule/page.tsx`: badges use `w.status === "completed" ? "Completed" : "Active"`.
- `actions.ts` map the form value to the database value when updating.

---

## Task 9 — Gameweek Display Must Include Competition And Round Names

**Files:** `admin/weeks/page.tsx`, `public-queries.ts`, `match-card.tsx`, `schedule/page.tsx`

**What:** All Gameweek views now show competition name, round label, and match status.

**How:**
- Admin weeks query fetches `competitions(name, code)`, `rounds(label, number)`, `stages(name)` via the match relation.
- Each match row displays: `[VPL] Round 3 Home vs Away` with the competition badge and round context.
- `toPublicMatch()` now maps round label (`"Round 3"`, `"Semi-finals"`, etc.) and competition name.
- `PublicMatch` type extended with `competitionName`, `roundLabel`, `stageName`.
- `MatchCard` shows the competition badge alongside the round label.

---

## Task 10 — Gameweek Assignment By Round And Individual Match

**Files:** *(Pre-existing workflow, verified working)*

**What:** Assign entire rounds or individual matches to Gameweeks.

**How:**
- Round assignment: `assignRoundToWeek` in `fixtures-actions.ts` bulk-updates all matches in a round to the same Gameweek.
- Individual assignment: `assignWeek` in `matches/[id]/actions.ts` updates a single match's `week_id`.
- Both preserve the one-match-one-Gameweek constraint by direct update (not append).
- Clearing a Gameweek works by setting `week_id` to `null` (via `"__none__"` in the UI).

---

## Task 11 — Update Public And Admin Text

**Files:** `layout.tsx`, `admin/weeks/page.tsx`, `admin/weeks/week-dialog.tsx`, `matches/[id]/page.tsx`, `matches/[id]/match-forms.tsx`, `(public)/schedule/page.tsx`, `(public)/rules/page.tsx`

**What:** Consistent "Gameweek" terminology and user-friendly status labels.

**Renamed in UI:**
- "Weekly schedule" → "Gameweeks" (sidebar, page titles)
- "Week N" → "Gameweek N" (card headers, descriptions)
- "competition week" → "Gameweek" (rules page, match forms)
- "Open" status → "Active"
- Status labels: `scheduled` → "Scheduled", `live` → "Live", `played` → "Completed", `postponed` → "Postponed", `bye` → "BYE"

---

## Task 12 — Tests And Verification

**What:** Lint and typecheck pass cleanly.

**Results:**
- `npm run lint`: 0 errors, 0 warnings
- `npx tsc --noEmit`: 0 errors

---

## Summary of Files Changed

| # | File | Tasks |
|---|------|-------|
| 1 | `src/app/admin/competitions/[slug]/actions.ts` | 1, 2 |
| 2 | `src/app/admin/competitions/[slug]/config-form.tsx` | 1 |
| 3 | `src/app/admin/competitions/[slug]/fixtures-actions.ts` | 3, 5, 6, 7 |
| 4 | `src/app/admin/competitions/[slug]/fixtures-manager.tsx` | 5 |
| 5 | `src/app/admin/competitions/[slug]/page.tsx` | 1 |
| 6 | `src/app/admin/competitions/[slug]/stages-manager.tsx` | 2, 3, 4 |
| 7 | `src/app/admin/layout.tsx` | 11 |
| 8 | `src/app/admin/matches/[id]/match-forms.tsx` | 11 |
| 9 | `src/app/admin/matches/[id]/page.tsx` | 11 |
| 10 | `src/app/admin/weeks/actions.ts` | 8 |
| 11 | `src/app/admin/weeks/page.tsx` | 8, 9, 11 |
| 12 | `src/app/admin/weeks/week-dialog.tsx` | 8, 11 |
| 13 | `src/app/(public)/rules/page.tsx` | 11 |
| 14 | `src/app/(public)/schedule/page.tsx` | 8, 9, 11 |
| 15 | `src/components/public/match-card.tsx` | 9 |
| 16 | `src/lib/public-queries.ts` | 9 |

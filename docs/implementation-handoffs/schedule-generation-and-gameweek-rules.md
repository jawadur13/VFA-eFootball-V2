# Schedule Generation And Gameweek Rules Implementation Brief

## Purpose

Implement the competition scheduling and Gameweek behavior exactly as specified by the VFA rules below. The current codebase has most primitives already, but it behaves like a flexible competition engine. Tighten it into the exact VFA tournament rules.

Before coding, read `AGENTS.md` and the relevant Next.js guide under `node_modules/next/dist/docs/` because this project uses a Next.js version with changed APIs/conventions.

## Source Rule Set

### VFA Premier League (VPL)

- The system automatically generates a double round-robin fixture list.
- Each team plays every other team twice, home and away.
- Fixtures are organized into rounds.
- A team can have only one match per round.
- Admin can move a match to another round.
- Odd team counts must support BYE rounds.

### VFA Champions League (VCL)

VCL supports either Swiss + Knockout or Groups + Knockout.

Swiss League Format:

- No automatic fixture generation.
- Admin manually creates all league-stage matchups.
- System records results and maintains the overall league table.

Group Stage Format:

- Admin creates groups and assigns teams.
- System automatically generates all group-stage fixtures and rounds.
- System updates group standings after each match.

Knockout Stage:

- No automatic bracket generation.
- Admin manually selects qualified teams, creates the bracket, and defines every matchup.

### VFA Crown Cup (VCC)

- No automatic schedule generation.
- Admin creates every knockout round and matchup manually.
- System records results and advances winners according to the configured bracket.

### VFA Super Shield (VSS)

- No automatic schedule generation.
- Admin selects participating teams and manually creates the bracket and matchups.
- System records results and advances winners according to the configured bracket.

### Gameweek System

- Gameweeks are independent of tournaments.
- A Gameweek can contain matches from one or multiple competitions.
- Admin can create, edit, delete, activate, and complete Gameweeks.
- Admin can assign matches by entire round.
- Admin can assign individual matches.
- A match can belong to only one Gameweek at a time.
- Each Gameweek display must show:
  - Gameweek name/number.
  - Start date.
  - Deadline.
  - All assigned matches.
  - Competition name for each match.
  - Round name for each match.
  - Match status.

## Current Relevant Files

- Schema and enums: `supabase/migrations/0001_schema.sql`
- Knockout resolution and advancement: `supabase/migrations/0004_competition_engine.sql`
- Seeded competition defaults: `supabase/migrations/0005_seed_competitions.sql`
- Swiss stage enum: `supabase/migrations/0008_swiss_stage_type.sql`
- Competition settings/stage/group actions: `src/app/admin/competitions/[slug]/actions.ts`
- Fixture generation/manual match actions: `src/app/admin/competitions/[slug]/fixtures-actions.ts`
- Stage UI: `src/app/admin/competitions/[slug]/stages-manager.tsx`
- Fixture UI: `src/app/admin/competitions/[slug]/fixtures-manager.tsx`
- Match detail and individual week assignment: `src/app/admin/matches/[id]/page.tsx`
- Match actions: `src/app/admin/matches/[id]/actions.ts`
- Gameweek actions: `src/app/admin/weeks/actions.ts`
- Admin Gameweek page: `src/app/admin/weeks/page.tsx`
- Public schedule: `src/app/(public)/schedule/page.tsx`
- Public match mapping/card: `src/lib/public-queries.ts`, `src/components/public/match-card.tsx`

## Required Implementation Tasks

### 1. Enforce Competition-Specific Formats

The four seeded competitions must keep their intended behavior:

- `VPL`: `round_robin` only.
- `VCL`: only `swiss_ko` or `groups_ko`.
- `VCC`: `knockout` only.
- `VSS`: `knockout` only.

Update server-side validation in `src/app/admin/competitions/[slug]/actions.ts`; do not rely only on hiding UI options. The UI in `config-form.tsx` should show only valid formats for the current competition code.

Acceptance:

- Admin cannot save `VCC` or `VSS` as `round_robin`, `swiss_ko`, or `groups_ko`.
- Admin cannot save `VPL` as anything except `round_robin`.
- Admin can choose only `swiss_ko` or `groups_ko` for `VCL`.

### 2. Enforce Competition-Specific Stage Types

Allowed stage types:

- `VPL`: one or more `league` stages only. In normal use, the main VPL stage is league.
- `VCL` with `swiss_ko`: `swiss` and `knockout` only.
- `VCL` with `groups_ko`: `group` and `knockout` only.
- `VCC`: `knockout` only.
- `VSS`: `knockout` only.

Add server-side validation in `createStage`. The stage type select in `stages-manager.tsx` should only show valid choices for the selected competition and format.

Acceptance:

- Admin cannot create league/group/Swiss stages for VCC or VSS.
- Admin cannot create generated group stages for VCL Swiss format.
- Admin cannot create Swiss stages for VCL Groups format.

### 3. Restrict Fixture Generation To Approved Stages

Fixture generation must be available only for:

- `VPL` league stages, always double round-robin.
- `VCL` group stages when the competition format is `groups_ko`.

Swiss stages and all knockout stages must never generate fixtures. VCC and VSS must never expose or accept fixture generation.

Update `generateRounds` in `fixtures-actions.ts` to fetch the competition code/format and reject invalid generation attempts server-side. Update `stages-manager.tsx` so the generate controls are visible only where generation is valid.

Acceptance:

- VPL generation always creates home-and-away double round-robin; the admin cannot accidentally generate single round-robin for VPL.
- VCL group-stage generation creates group fixtures and rounds.
- VCL Swiss, VCL knockout, VCC, and VSS generation attempts fail with a clear error.

### 4. Make VCL Group Fixture Generation Automatic After Group Setup

For VCL `groups_ko`, once groups are configured and teams assigned, group-stage fixtures should be generated by the system, not manually authored.

Implement this in a way that is safe and predictable:

- Provide a clear "Generate group fixtures" action if fully automatic regeneration on every group-team edit would be destructive.
- If keeping a button, label and behavior must reflect that group fixtures are system-generated, not manually created matchups.
- Do not allow manual creation of group-stage matches for VCL `groups_ko` unless there is a deliberate override documented in code comments.

Acceptance:

- VCL group-stage fixtures come from the generator.
- Manual match creation is not available for VCL group stages in normal workflow.
- Regeneration warns or clearly states that existing generated fixtures for that stage are replaced.

### 5. Preserve Manual Creation For Swiss And Knockout

Manual match creation must remain available for:

- VCL Swiss stage.
- VCL knockout stage.
- VCC knockout stages.
- VSS knockout stages.

Manual creation should allow TBD slots for knockout bracket planning. Swiss matches should require both teams because Swiss matchups are manually defined league-stage matches, not bracket placeholders.

Acceptance:

- Swiss manual matches require two distinct teams.
- Knockout manual matches can use TBD slots.
- Knockout winner advancement via bracket wiring still works.

### 6. BYE Handling

Current round-robin code drops BYE pairings, meaning the team simply has no match that round. Decide and implement one of these two acceptable behaviors:

Option A, preferred for visibility:

- Create visible BYE match rows with `status = 'bye'`.
- BYE rows should display the resting team and round, but should not affect standings.
- Because `matches` currently expects home/away teams, implement schema/action/UI changes carefully, or add a separate nullable BYE field.

Option B, acceptable if simpler:

- Keep BYE implicit, but the admin and public round display must make it clear which team has the BYE in each odd-team round.

Acceptance:

- Odd-team VPL and VCL group stages make BYEs visible or clearly discoverable.
- BYEs do not affect standings.

### 7. Enforce One Match Per Team Per Round

The generator already creates one match per team per round, but manual move/create actions can violate this.

Add server-side validation for:

- `assignRound`
- `createMatch` when a round is provided now or in future UI
- any other action that sets `round_id`

Validation must prevent the same team appearing in two non-BYE matches in the same round. For group stages, this should be scoped to the same stage/group as appropriate.

Acceptance:

- Moving a match into a round fails if either team already has a match in that round.
- Existing valid generated rounds still pass.

### 8. Gameweek Status: Active And Completed

The requested model is active/completed. Current enum is `open/completed`.

Implement either:

- Rename/replace `open` with `active` in the database enum and TypeScript types, or
- Keep database value `open` but present it everywhere as `active`.

Prefer the database-aligned fix if practical. If changing the enum, add a new migration and regenerate/update `src/lib/database.types.ts`.

Acceptance:

- Admin UI says Active/Completed.
- Public schedule says Active/Completed.
- Server actions accept and save active/completed semantics.

### 9. Gameweek Display Must Include Competition And Round Names

Update admin and public schedule queries/displays to include:

- Competition name, not just code.
- Round name/label for each match.
- Stage/group context where useful, especially for VCL Group A Round 2, quarter-finals, semi-finals, final.
- Match status.

Files likely affected:

- `src/app/admin/weeks/page.tsx`
- `src/app/(public)/schedule/page.tsx`
- `src/lib/public-queries.ts`
- `src/components/public/match-card.tsx`

Acceptance:

- A Gameweek containing mixed VPL, VCL, VCC, and VSS matches clearly shows each match's competition and round.
- Example labels are possible: `VPL - Round 3`, `VCL - Group A Round 2`, `VCC - Semi-finals`, `VSS - Final`.

### 10. Gameweek Assignment By Round And Individual Match

The primitives already exist:

- Round assignment: `assignRoundToWeek`
- Individual assignment: `assignWeek`

Polish and verify the workflow:

- Assigning a round to a Gameweek must assign all matches in that round.
- Assigning a match individually must overwrite its previous Gameweek, preserving one-match-one-Gameweek behavior.
- Clearing a Gameweek assignment must work for both individual and round assignment.

Acceptance:

- One Gameweek can contain matches from multiple competitions and multiple rounds.
- One match cannot appear in multiple Gameweeks.
- Reassigning a match moves it, not duplicates it.

### 11. Update Public And Admin Text

Use the user's terminology consistently:

- Prefer "Gameweek" in UI/user-facing text.
- Avoid "competition week" except in internal code where renaming would be too broad.
- Use status labels `Upcoming`, `Live`, `Completed`, `Postponed`, `BYE` if mapping from internal statuses.

Acceptance:

- Admin sidebar/page titles and public schedule use "Gameweek".
- Match status labels are user-friendly.

### 12. Tests And Verification

Add focused tests where this project supports them. At minimum, manually verify with seeded/local data:

- VPL with even teams creates `2 * (n - 1)` rounds.
- VPL with odd teams creates or displays BYEs.
- Each generated VPL round has no team twice.
- VCL Swiss cannot generate fixtures but can create manual Swiss matches.
- VCL Groups can generate group fixtures and standings update after results.
- VCL/VCC/VSS knockout stages require manual bracket/match creation and advance winners.
- VCC/VSS cannot create non-knockout stages and cannot generate fixtures.
- Gameweek can contain mixed competition matches.
- Gameweek match display includes competition, round, and status.

Run:

- `npm run lint`
- Any available typecheck/build script in `package.json`

If commands fail because of pre-existing issues, document the failure and scope.

## Non-Goals

- Do not redesign the whole competition system.
- Do not remove bracket wiring or two-legged tie support.
- Do not change teams, players, managers, news, or auth behavior except where required by the scheduling rules.
- Do not add automatic knockout bracket generation.

## Final Definition Of Done

The implementation is complete only when the app enforces the VFA rules server-side, presents only valid admin actions in the UI, and the Gameweek display clearly shows every assigned match with competition name, round/stage context, and status.

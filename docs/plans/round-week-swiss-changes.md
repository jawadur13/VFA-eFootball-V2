# Plan — Rounds, Weeks, Group Double-Leg & Swiss Fixes

> Working plan for four related changes to competition fixture management.
> Status: **IMPLEMENTED.** All four changes wired; typecheck + lint clean. ⚠️ Migration `0008_swiss_stage_type.sql` still needs manual application to the remote Supabase project (see below).
> Source specs: `docs/references/tournaments/01-04-*.md`, `docs/references/weekly-deadline-management.md`, `docs/04-architecture.md` §5.

---

## Decisions locked (from review)

1. **Swiss** → add a new `stage_type = 'swiss'` enum value (DB migration). Behaves like a league table for standings, but never auto-generates fixtures.
2. **Group double round-robin** → show the checkbox for group stages too, **default unchecked** (single round-robin stays the group norm).
3. **Round controls** → live in the **Fixtures tab**, grouped by round. Each round header gets "Assign round → week"; each match row gets "move to round".
4. **Manual rounds everywhere** → knockout (VCC/VSS) and Swiss (VCL) also get admin-created/labelled rounds, so "assign by round" works for all four competitions.

---

## Change 1 — Double round-robin for group stages

**Goal:** Admin can generate group fixtures as single OR double round-robin.

**Current state:**
- Backend already honours `double_round` for any non-knockout stage — `generateRounds` passes it straight to `roundRobin()` regardless of stage type (`fixtures-actions.ts:84,132`).
- The ONLY blocker is the UI: the checkbox renders only when `stage.type === "league"` (`stages-manager.tsx:211`).

**Edits:**
- `src/app/admin/competitions/[slug]/stages-manager.tsx`
  - Change the checkbox render condition from `stage.type === "league"` to `stage.type === "league" || stage.type === "group"`.
  - League keeps `defaultChecked`; group renders **without** `defaultChecked` (default single). Simplest: `defaultChecked={stage.type === "league"}`.

**No backend / DB changes.** Verify with typecheck + lint.

---

## Change 2 — Fix the Swiss mismatch (`stage_type = 'swiss'`)

**Goal:** VCL Option 1 (Swiss + KO) can be modelled as a single table that records results and computes standings, but the system never generates its fixtures (admin defines every matchup manually) — per `02-champions-league-vcl.md` lines 13-24.

**Current state:**
- `stage_type` enum = `league | group | knockout` only (`0001_schema.sql:13`).
- To model Swiss today an admin must pick "League", which shows Generate + would auto-produce a round-robin — the mismatch.
- Standings recompute already skips only `knockout` (`0004:184`), so a `swiss` (non-knockout) table computes standings with the existing tie-breaker logic. **No trigger change needed** for standings.

**Edits:**

1. **DB migration** — new file `supabase/migrations/0008_swiss_stage_type.sql`:
   - `alter type stage_type add value 'swiss';`
   - ⚠️ Postgres note: `ALTER TYPE ... ADD VALUE` cannot run inside a transaction block with other statements that use the new value. Keep this migration to the enum add only (Supabase runs each migration file appropriately). Nothing else references the value at migration time.

2. **Regenerate DB types** — `src/lib/database.types.ts` must include `'swiss'` in `stage_type`. (Run the Supabase type-gen; or hand-add the literal to the enum union if gen isn't wired.)

3. **`src/app/admin/competitions/[slug]/actions.ts`**
   - Add `"swiss"` to the `STAGE_TYPES` validation array (line 21).

4. **`src/app/admin/competitions/[slug]/stages-manager.tsx`**
   - Add `{ value: "swiss", label: "Swiss league (manual)" }` to `STAGE_TYPES` (lines 40-44).
   - Treat `swiss` like `knockout` for generation: **hide** the "Generate fixtures" form. Change condition at line 207 from `stage.type !== "knockout"` to `stage.type === "league" || stage.type === "group"`.
   - Show a helper line for swiss: "Swiss stages use manual match creation on the Fixtures tab." (reuse the knockout copy).

5. **`src/app/admin/competitions/[slug]/fixtures-manager.tsx`**
   - `manualStages` currently = `stages.filter((s) => s.type !== "league")` (line 67). This already includes `swiss` (it's not `league`), so manual match creation works for swiss automatically. ✅ Confirm, no change strictly needed.

6. **`src/app/admin/competitions/[slug]/fixtures-actions.ts`**
   - `generateRounds` rejects `knockout` (line 93). Add a matching guard: reject `swiss` too ("Swiss stages use manual match creation, not generation.") — defensive, since the UI already hides the button.

**Standings/engine:** none — swiss is non-knockout so `recompute_stage_standings` handles it.

---

## Change 3 — Understandable rounds + move a match to another round

**Goal:** When fixtures are generated, matches are visibly grouped under their round; admin can move any match to another round afterwards. Also allow creating/labelling rounds manually (needed for KO/Swiss per Decision 4).

**Current state:**
- Rounds are created with labels ("Round 1"…) inside `generateRounds`, but:
  - The competition page query does NOT select `round_id`/round info (`page.tsx:57-64`).
  - The Fixtures table has no round column/grouping (`fixtures-manager.tsx`).
  - There is no action to change a match's `round_id`, and no UI to create a round manually.

**Edits:**

### 3a. Backend actions — `src/app/admin/competitions/[slug]/fixtures-actions.ts`
- `createRound(prev, formData)` — insert into `rounds` (stage_id, number, label). Used for manual rounds (KO/Swiss) and to add extra league/group rounds.
- `updateRound(prev, formData)` — rename a round's `label` (and optionally `number`).
- `deleteRound(prev, formData)` — delete a round; matches' `round_id` is `ON DELETE SET NULL` (`0001_schema.sql:162`) so matches survive, just unassigned from the round.
- `assignRound(prev, formData)` — set `matches.round_id` for one match (accept `__none__` → null, mirroring `assignWeek`).
- All: `requireAdmin()`, `revalidateCompetition(slug)`.

### 3b. Data loading — `src/app/admin/competitions/[slug]/page.tsx`
- Add `round_id, rounds(id, number, label)` to the matches select (line 57-64).
- Load stage `rounds` (id, number, label ordered by number) — either nested in the stages select or a separate query keyed by stage.
- Extend the mapped `matches` objects (line 108-118) with `round_id` and `round_label`.
- Pass `rounds` (per stage) into `FixturesManager`.

### 3c. UI — `src/app/admin/competitions/[slug]/fixtures-manager.tsx`
- Group the matches table **by round** within each stage: render a round header row (label + match count), then that round's matches. Include an "Unassigned" bucket for matches with `round_id = null`.
- Per match row: a small **"Round" `<Select>`** (options = the stage's rounds + "Unassigned") that calls `assignRound` → lets admin move a match between rounds.
- Add a **"Create round"** inline form per stage (number + label) calling `createRound`. (Primarily for KO/Swiss and for adding rounds; league/group already get auto rounds.)
- Optional: round rename/delete controls on the round header (`updateRound`/`deleteRound`).

**Types:** extend `MatchRow` with `round_id`/`round_label`; add a `RoundOption` type and a `rounds` prop.

---

## Change 4 — Assign matches to a week BY ROUND (bulk), plus manual rounds for KO/Swiss

**Goal:** Instead of assigning matches to a week one-by-one, admin can assign an entire round's matches to a week in one action. Works for all four competitions because KO/Swiss now have manual rounds (Decision 4 + Change 3a `createRound`).

**Current state:**
- Only one-by-one assignment exists: `assignWeek` (`matches/[id]/actions.ts:171`) + `WeekAssignForm` (`match-forms.tsx:294`).
- Weeks page tells admins to "Assign matches to a week from each match's page" (`weeks/page.tsx:65`) — no bulk path.

**Edits:**

### 4a. Backend — `src/app/admin/weeks/actions.ts` (or fixtures-actions.ts)
- `assignRoundToWeek(prev, formData)` — inputs: `round_id`, `week_id` (`__none__` → null). Update all `matches` where `round_id = :round_id` to set `week_id`. `requireAdmin()`, revalidate `/admin/weeks` and the competition page.

### 4b. UI — where the bulk control lives
Two entry points (keep both minimal; the Fixtures tab is primary per Decision 3):
- **Fixtures tab (primary):** on each round header (Change 3c), add an **"Assign round → week" `<Select>`** listing competition weeks; on change, call `assignRoundToWeek`.
- **Weeks page (optional secondary):** a "Add a round" picker per week card (choose competition → stage → round) that calls `assignRoundToWeek`. Can be deferred if the Fixtures-tab control is enough.

### 4c. Keep one-by-one
- `assignWeek` + `WeekAssignForm` on the match page stay as-is for fine-grained overrides. Update the Weeks page hint copy (line 63-66) to mention both per-match and per-round assignment.

---

## Cross-cutting: enums, types, docs

- **New enum value** `stage_type.'swiss'` → migration `0008` + regenerated `database.types.ts`.
- Update these where stage-type lists/labels appear:
  - `src/app/admin/competitions/[slug]/actions.ts` (`STAGE_TYPES` validation).
  - `src/app/admin/competitions/[slug]/stages-manager.tsx` (`STAGE_TYPES` labels + generate/hide conditions).
- **Docs to refresh after implementation** (not code, but keep in sync):
  - `docs/04-architecture.md` §5 — note swiss is manual, groups can be double round-robin.
  - `docs/05-api-design.md` — add round CRUD + assign-round-to-week endpoints/actions.
  - `docs/references/weekly-deadline-management.md` — mention by-round assignment.

---

## Suggested execution order

1. **Change 1** (group double-leg) — smallest, isolated UI change.
2. **Change 2** (swiss enum) — migration + type regen + stage-type wiring/guards.
3. **Change 3** (rounds display/move + createRound) — backend actions, page query, Fixtures UI.
4. **Change 4** (assign-by-round-to-week) — builds on Change 3's round header UI.
5. Typecheck + lint after each; manual smoke test of generate → view rounds → move match → assign round to week.

---

## Open questions / risks

- **Enum migration ordering:** `ALTER TYPE ... ADD VALUE` must be its own migration; confirm the Supabase migration runner doesn't wrap it in a transaction with dependent DDL. (Isolated file `0008` avoids this.)
- **Type generation:** is DB type-gen wired (`supabase gen types`), or must `database.types.ts` be hand-edited for the new enum value? Confirm before Change 2.
- **Manual round numbering:** for KO/Swiss manual rounds, do you want free-text labels only (e.g. "Semi-finals"), or enforce a unique `number` per stage? Current `rounds.number` is `not null`. Plan assumes admin supplies both number + label.
- **"Unassigned" round bucket:** manually-created KO matches currently have `round_id = null`. They'll appear under an "Unassigned" group until the admin assigns them — acceptable?

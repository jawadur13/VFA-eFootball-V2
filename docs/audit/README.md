# VFA Platform — Codebase Audit (Fixing-Phase Entry Pack)

> Produced: 2026-08-20 · Audited commit: `4f2a05e` (branch `main`, clean tree)
> Scope: full read of `docs/` (14 blueprint docs + 6 references + 2 handoffs), all
> 8 SQL migrations, all 106 files under `src/`, plus a verification run of
> `tsc --noEmit`, `eslint`, and `next build`.

This folder was the entry point for the **fixing phase**, which finished on 23
August 2026. It records what the project was supposed to be, what actually
existed, where the two diverged, what was broken, and what was done about it —
in that order.

**It is kept, and should stay kept**, because it is the dictionary for the
decision numbers: forty-two of D1–D50 are cited in the code and the migrations,
and `D36` in a comment means nothing without
[06-decisions-and-revised-plan.md](./06-decisions-and-revised-plan.md).

Open work is in [next.md](../next.md), not here.

## Documents

**Round 1 — the audit** (written before your answers):

| #   | Document                                                                         | What it answers                                               |
| --- | -------------------------------------------------------------------------------- | ------------------------------------------------------------- |
| 1   | [01-understanding-and-current-state.md](./01-understanding-and-current-state.md) | What is VFA supposed to do? How is it actually built today?   |
| 2   | [02-gap-analysis.md](./02-gap-analysis.md)                                       | Feature-by-feature: planned vs. built vs. missing.            |
| 3   | [03-defects-and-risks.md](./03-defects-and-risks.md)                             | Concrete bugs and risks, with severity and file references.   |
| 4   | [04-fix-plan.md](./04-fix-plan.md)                                               | First-pass backlog. **Superseded by 06** where they disagree. |
| 5   | [05-open-questions.md](./05-open-questions.md)                                   | 12 decisions — **answered by you**.                           |

**Rounds 2–4 — the plan** (built from your answers, current):

| #   | Document                                                               | What it answers                                                                           |
| --- | ---------------------------------------------------------------------- | ----------------------------------------------------------------------------------------- |
| 6   | [06-decisions-and-revised-plan.md](./06-decisions-and-revised-plan.md) | **Start here.** Decision log D1–D45 + the plan to execute (R0–R7).                        |
| 7   | [07-spec-multi-season-archive.md](./07-spec-multi-season-archive.md)   | Seasons, archives, honours, roster history, the season lock and reopen (D12–D45).         |
| 8   | [08-spec-rulebook-cms.md](./08-spec-rulebook-cms.md)                   | The auto-numbered rulebook + the shared editor news also uses (D8, D22–D25).              |
| 9   | [09-backend-migration-brief.md](./09-backend-migration-brief.md)       | What leaving Supabase costs — and why the keep-alive cron beats it (D13).                 |
| 10  | [10-followup-questions.md](./10-followup-questions.md)                 | 27 questions — **answered by you**.                                                       |
| 11  | [11-spec-admin-permissions.md](./11-spec-admin-permissions.md)         | Owner / super admin / admin tiers + capabilities, enforced in app and database (D31/D35). |
| 12  | [12-followup-questions.md](./12-followup-questions.md)                 | 15 questions — **answered by you**; all four blockers resolved.                           |
| 13  | [13-followup-questions.md](./13-followup-questions.md)                 | 5 small questions left. **Nothing is blocked.**                                           |

## Verification state at audit time

| Check              | Result                                                                                                    |
| ------------------ | --------------------------------------------------------------------------------------------------------- |
| `npx tsc --noEmit` | ✅ 0 errors                                                                                               |
| `npm run lint`     | ✅ 0 errors, 0 warnings                                                                                   |
| `npm run build`    | ✅ succeeds — 31 routes, **28 of them dynamic (`ƒ`)**, only `/rules`, `/robots.txt`, `/_not-found` static |
| Automated tests    | ⚠️ one pgTAP RLS test file exists; **not run** (needs Docker + local Supabase)                            |
| CI pipeline        | ❌ none (`.github/` does not exist)                                                                       |

## The one-paragraph summary

The build is far more complete than the roadmap claims — the whole competition
engine, the public site, the admin console, the manager dashboard, and even the
season export/reset (filed under the "remaining" M5) are implemented, and the code
is clean, consistent, and type-safe. The problems are not "missing screens"; they
are **holes in the last mile**: matches have no kickoff date anywhere in the
product, two-legged aggregate scores never reach the public UI, knockout
advancement cannot be undone, remote team-logo images will crash pages until
`next.config.ts` is configured, media upload to Storage was never built, and the
"derived data" promises (configurable tie-breakers, validated player stats) are
partially unfulfilled. None of this is architectural — it is a finite, ordered
list of fixes.

## Where it stands after two rounds of answers

The fix list is still true, but the project is now **bigger than a fix list**.
Three of the answers changed the product itself:

- **Seasons are archived, not reset** (D12) — a schema change that must land before
  real data is entered.
- **The rulebook becomes a CMS** (D8) and brings a shared markdown editor that news
  also uses (D25).
- **Admins get per-capability permissions** (D31), replacing the two-value role enum.

And one answer collapsed a risk: the reason for leaving Supabase turned out to be
free-tier pausing, which a daily keep-alive cron fixes in half an hour instead of a
multi-day migration (D13).

After round 3 every blocker is resolved: **stay on Supabase** with a keep-alive
cron (D33), players are **retired rather than deleted** so the archive survives
roster churn (D34), and admin permissions gain a **three-tier** model because only
the owner and super admins may close a season (D35).

**Read [06-decisions-and-revised-plan.md](./06-decisions-and-revised-plan.md) for
the current plan — ~22–25 working days end to end, with the first ~4 producing a
correct engine on a fresh database. [13-followup-questions.md](./13-followup-questions.md)
holds the five remaining details; none of them block a start.**

# 2 · Gap Analysis — Plan vs. Build

> Part of the [audit pack](./README.md). Legend:
> ✅ built as specified · 🟡 built but incomplete/deviating · ❌ specified but absent · ➕ built beyond spec

---

## 1 · Public site (`docs/01` §4.1, `docs/06` §1)

| Planned | Status | Notes |
|---|:--:|---|
| Homepage (hero, news, upcoming, recent, standings snapshot) | 🟡 | All blocks present. **Champion highlight missing** — `competitions.champion_team_id` is never written or read anywhere in `src/`. "Next big fixture" impossible without kickoff dates. |
| News list + article | 🟡 | Body is stored as markdown per `docs/03` but rendered as **plain paragraphs** (`news/[slug]/page.tsx` splits on newlines). No markdown renderer. |
| Competitions overview + per-competition hub | ✅ | Format-aware tabs (Standings/Groups · Fixtures · Results · Bracket) work as designed. |
| Fixtures | 🟡 | No kickoff dates, no date filters (`docs/05` specifies `?from=&to=`), no competition filter, no pagination; ordered by `created_at`. |
| Results | 🟡 | Same: no dates, no filters, no pagination. |
| Standings + group tables | ✅ | Ranked, with last-5 form guide. |
| Knockout brackets | 🟡 | Renders, but **two-legged ties show no score** and TBD ties highlight both sides as winner (see [03 §B3, §B4](./03-defects-and-risks.md)). |
| Team / player / manager profiles | ✅ | Team page has Overview · Squad · Fixtures · Results tabs. |
| Stats (per competition + combined) | 🟡 | Competition + metric filters exist; **team filter missing** (`docs/06` §3 asks for it). "Apps" column is misleading (see [03 §B7](./03-defects-and-risks.md)). |
| Rules page | 🟡 | **Hardcoded in the component.** `docs/05` implies content-managed (`GET /api/rules`); admins cannot edit rules without a deploy. |
| Weekly (Gameweek) schedule | ✅ | Weeks with deadline, status, and cross-competition matches with competition + round labels. |
| SEO: SSR, metadata, sitemap, robots | 🟡 | SSR ✅, per-page titles ✅, sitemap+robots ✅. **Missing:** per-page OpenGraph, player/manager URLs in sitemap, structured data, and the specified ISR caching. |

## 2 · Manager area (`docs/01` §4.2)

| Planned | Status | Notes |
|---|:--:|---|
| Login / logout | ✅ | Role-based redirect; middleware + page guards. |
| Own-team dashboard | ✅ | Blocks cleanly when no team is linked. |
| Edit bio / socials / logo | 🟡 | Works, and column-level RLS is trigger-enforced. **Logo is a URL text field — no upload.** |
| Read-only squad | ✅ | |
| Routes `/dashboard/team`, `/dashboard/squad` | ❌ | Merged into `/dashboard`. Either add the routes or update `docs/06` §1. |
| Cannot touch another team | ✅ | Proven by pgTAP test. |

## 3 · Admin console (`docs/01` §4.3)

| Planned | Status | Notes |
|---|:--:|---|
| Teams / players / managers CRUD | ✅ | Manager creation provisions the auth user, profile, manager row, and team link atomically with rollback. |
| Manager account create / password reset | 🟡 | Works (admin-set passwords, min 8 chars). No self-service reset flow; Supabase project still allows 6-char passwords and **public signup** (see [03 §S2](./03-defects-and-risks.md)). |
| Media upload to Storage | ❌ | **Nothing exists.** No bucket, no policies, no upload UI. Every image is a hand-pasted URL. |
| Configure the 4 competitions | 🟡 | Format + status + away-goals + two-legged toggles. **No tie-breaker editor**; `two_legged_ko` is stored but never drives behaviour. |
| Participants | ✅ | Add/remove with duplicate handling. |
| Stages / groups | ✅ | Type choices constrained per format (server + UI). |
| Generate VPL rounds | 🟡 | Correct circle-method generator with BYE rows. **"Double" is only enforced by a hidden form field** — the server accepts single round-robin for VPL. |
| Generate VCL group fixtures | 🟡 | Works. **Two identical generate buttons render** on a VCL group stage, and manual match creation is blocked only in the UI. |
| Manual match creation (Swiss/KO) | ✅ | Swiss requires two teams; knockout allows TBD slots. |
| Bracket wiring (`next_match_id` + slot) | 🟡 | Wiring UI exists in the fixtures manager. **Advancement is not retracted when a result is undone** ([03 §B2](./03-defects-and-risks.md)). |
| Result entry (score, ET, pens, legs) | 🟡 | All inputs exist. **Two-legged ties require the admin to hand-type an aggregate** into the summary score to mark the tie played, and that number is never validated against the legs. |
| Player goals/assists | 🟡 | Entry + upsert + delete-on-zero. **No server-side validation** that the player belongs to one of the two teams, or that `competition_id` matches the match — explicitly required by `docs/03` §5 and `docs/12` §4. |
| Standings recompute + tie-breakers | 🟡 | Recompute ✅ with head-to-head. **Tie-breaker order is hardcoded**, not read from `competitions.tie_breakers`. |
| Gameweek management | 🟡 | Create/edit/delete/complete + per-match and per-round assignment ✅. No unique week number, no `deadline > start_date` check, no deadline enforcement/warning anywhere. |
| News publish | ✅ | Draft/published, unique slugs, revalidates public paths. |
| Season export + reset | ✅ | ➕ Ahead of roadmap. |
| Admin match list (`/admin/matches`) | ❌ | Route does not exist; matches are reachable only through a competition's Fixtures tab. `docs/06` §1 lists it. |
| Kickoff date/time entry | ❌ | `matches.scheduled_at` exists in the schema and is **never written or read** in the entire app. |

## 4 · Cross-cutting engineering (`docs/09`–`docs/12`)

| Planned | Status | Notes |
|---|:--:|---|
| RLS as authoritative boundary | ✅ | Policies on all 16 tables; helpers are `security definer`. |
| Two-layer enforcement | ✅ | Middleware + `requireAdmin/Manager` + RLS. |
| `.env.example` committed | ❌ | Does not exist, was never committed, and `.gitignore`'s `.env*` would exclude it. README tells you to `cp .env.example .env.local`. |
| CI (typecheck, lint, tests, build) | ❌ | No `.github/` directory. |
| Unit tests (generator, standings, aggregate, leaderboards) | ❌ | None. |
| RLS test matrix | 🟡 | 1 of 3 rows covered (manager ownership). Anon and admin rows untested. |
| E2E (8 flows) | ❌ | None. |
| Dev seed script | ❌ | Only `scripts/seed-admin.mjs` (which hardcodes a password). `docs/13` §2 specifies a full deterministic fixture set. |
| Rate limiting on auth/mutations | ❌ | Not implemented (`docs/12` §4). |
| Upload type/size limits | ❌ | N/A until uploads exist. |
| Error tracking / monitoring | ❌ | No Sentry or equivalent. |
| Performance targets (LCP, Lighthouse ≥ 90) | ⚠️ | Unmeasured. Risk factors: all-dynamic rendering, N+1 standings queries, and **1.3–2.1 MB source PNGs** for the six brand logos. |
| Accessibility (WCAG AA) | ⚠️ | Good foundations (semantic tables, focus rings, labelled controls, `aria-label`s). Never audited; contrast of `--fg-subtle` on `--bg-elev` is the known open item from `docs/08` §10. |

## 5 · The handoff brief, task by task

`docs/implementation-handoffs/schedule-generation-and-gameweek-rules.md` vs. reality:

| # | Task | Claimed | Actual |
|---|---|:--:|---|
| 1 | Competition-specific formats | ✅ | ✅ server-side map + UI filter. Caveat: validation is skipped if the competition lookup returns null (`actions.ts:67` — fails **open**). |
| 2 | Competition-specific stage types | ✅ | ✅ same pattern, same fail-open caveat (`actions.ts:160`). |
| 3 | Restrict fixture generation | ✅ | 🟡 stage/competition rejection ✅, but **VPL double round-robin is not enforced server-side** (`fixtures-actions.ts:89` trusts the form field). |
| 4 | VCL group generation automatic | ✅ | 🟡 button exists but **renders twice**; manual group-stage match creation is blocked in UI only, not in `createMatch`. |
| 5 | Manual creation for Swiss/KO | ✅ | ✅ |
| 6 | BYE handling (Option A) | ✅ | ✅ real `status='bye'` rows. Side effects: bye rows leak into the competition-hub Fixtures tab and team-profile fixtures as "Team vs TBD". |
| 7 | One match per team per round | ✅ | 🟡 enforced in `assignRound` only; `createMatch` never sets `round_id`, so the hole is latent rather than live. |
| 8 | Gameweek active/completed | ✅ | ✅ presentation-layer mapping (DB stays `open`). Acceptable; document it so nobody "fixes" it back. |
| 9 | Gameweek shows competition + round | ✅ | 🟡 correct on `/schedule` and `/admin/weeks`; **the competition hub, `/fixtures` and `/results` omit `rounds`/`stages`/`competitions(name)` from their select**, so those cards silently lose round labels. |
| 10 | Round & individual assignment | ✅ | ✅ |
| 11 | "Gameweek" terminology | 🟡 | Public/admin surfaces say Gameweek, but `/admin/matches/[id]` still labels options "Week N" and the public nav item is "Schedule". |
| 12 | Tests & verification | ✅ | 🟡 lint/typecheck/build pass; **no tests were added**. |

## 6 · Things built beyond the plan (keep them)

- Season export/reset (roadmap says M5) — already done and well-guarded.
- `next_slot` column + advancement trigger — not in `docs/03`, needed for real bracket wiring. **`docs/03` should be updated to include it.**
- Admin leaderboards page (`/admin/stats`) — mirrors the public stats view.
- Public `/standings` combined entry page, error/loading/not-found boundaries at all three layer roots.

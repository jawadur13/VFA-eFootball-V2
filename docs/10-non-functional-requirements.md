# VFA Platform — Non-Functional Requirements

> Part of the VFA project blueprint. See [00-overview.md](./00-overview.md) for the index.
> The "how well" targets that constrain every feature. Cheap now, expensive to retrofit.

## 1. Performance
Public pages are SEO-critical and content-heavy (tables, fixtures).
- **SSR/ISR** for all public pages; cache and revalidate on data change.
- Target **Largest Contentful Paint < 2.5s** on a mid-range mobile / 4G.
- Target **Lighthouse ≥ 90** for Performance, SEO, and Accessibility on key public pages (home, competition hub, standings, match, stats).
- No layout shift (**CLS < 0.1**): reserve space for logos/photos.
- Standings/leaderboards read from precomputed/derived data — no heavy per-request aggregation on the hot path where avoidable.

## 2. SEO
- Server-rendered HTML for all public content.
- Per-page metadata (title, description, Open Graph) for home, competitions, matches, teams, players, news.
- Clean, human-readable slugs (competition/team/player).
- `sitemap.xml` + `robots.txt`; structured data (schema.org SportsEvent/Organization) where it adds value.
- Auth-gated pages excluded from indexing.

## 3. Accessibility
- Target **WCAG 2.1 AA**.
- Full keyboard operability; visible focus states.
- Semantic HTML; correct table markup for standings/leaderboards.
- Color never the sole carrier of meaning (see design system §9).
- Respect `prefers-reduced-motion`. (Single dark theme — see [08-design-system.md](./08-design-system.md) §3; no light/dark toggle.)

## 4. Responsiveness & Support
- **Mobile-first**; layouts validated at ~360px, tablet, and desktop.
- Wide tables (standings/results) use responsive patterns (horizontal scroll or stacked) rather than breaking.
- **Browser support:** latest 2 versions of Chrome, Edge, Firefox, Safari (desktop + mobile). No IE.

## 5. Reliability & Data Integrity
- Standings and leaderboards are **always derived** from match/stat data — never hand-edited — so they can be recomputed deterministically.
- Match/aggregate/knockout rules enforced at the DB via constraints where possible.
- Season **export** must succeed and be verified **before** a destructive reset.
- Graceful empty/loading/error states on every data view.

## 6. Security & Privacy (summary)
- RLS is the authoritative permission boundary; see [12-security-privacy.md](./12-security-privacy.md).
- Least-privilege keys; service role key server-only.
- Minimal PII (see privacy doc).

## 7. Scalability (right-sized)
- Expected scale is modest (tens of teams, hundreds of players, a few thousand visitors) — **no premature scaling work**.
- Design must not preclude growth: indexed queries, cached public reads, stateless web tier (Vercel).

## 8. Maintainability
- TypeScript strict; shared types generated from the DB schema where possible.
- Clear module boundaries (see architecture §4).
- Every schema change is a migration; every non-trivial rule has a test.

## 9. Observability
- Web + DB logs accessible (Vercel + Supabase).
- Error tracking before launch (M5).

## 10. Acceptance Signals
- Lighthouse targets met on the 5 key public pages.
- Keyboard-only pass of primary flows succeeds.
- Mobile layout verified at 360px with no horizontal overflow (except intentional table scroll).

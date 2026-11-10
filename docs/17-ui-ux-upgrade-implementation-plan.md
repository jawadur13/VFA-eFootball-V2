# UI/UX Upgrade — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task by task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** VFA becomes a polished **website** in the browser and a true **app** when installed, correct on every screen from 320 px to 2560 px. This is done in eight phases, with no database or server-function changes.

**Architecture:**
- Same routes and data, two presentations.
- The shell is decided before first paint by a `data-shell` attribute on `<html>`; Tailwind `app:` and `web:` variants style the difference.
- A small set of shared components (Phase 2) replaces hand-rolled blocks, so later phases change pages by composition.
- Testable logic lives in pure `.ts` functions with Vitest tests. Visual output is verified in a headless browser across the device matrix.

**Tech stack:** Next.js 16.2 App Router (Cache Components), React 19, Tailwind CSS v4, shadcn/Radix kit in `src/components/ui`, lucide-react icons, Supabase JS (read-only use here), Vitest (`environment: "node"`, `src/**/*.test.ts`).

**Spec:** [docs/16-ui-ux-audit-and-upgrade-plan.md](16-ui-ux-audit-and-upgrade-plan.md). Finding IDs (C1, A1, M2…) and section numbers (§4.3, §5.1…) refer to that file. Read both files before starting a task.

**How this plan is structured (scope note).**
- The spec spans eight independent phases and about 19–26 days of work.
- **Phases 0 and 1 are written to code level here**: they are next, and they must land before the real auction.
- **Phases 2–7 are written to task level**: files, interfaces, exact behaviour, acceptance and verification.
- Before each of Phases 2–7 starts, its code-level steps are written into `docs/17-phase-<N>.md`, against the code as it stands after the previous phase. Phase 3+ code depends on the Phase 2 components; writing it now would be guesswork.

## Global constraints

- **No database changes**: no migrations, RLS, triggers, RPCs or server-action behaviour changes. New *read* queries against existing tables and views are allowed.
- **Next.js 16 is not the Next.js in training data.** Read the relevant guide in `node_modules/next/dist/docs/` before using any Next API (redirect, metadata, View Transitions, fonts), and heed deprecation notices (AGENTS.md).
- React 19 lint rules: no ref writes or `setState` during render (except the documented "adjust state on prop change" pattern), and no sync `setState` inside effects.
- Tailwind v4 tokens only (`bg-bg-elev`, `text-fg-muted`, …). No raw hex in components, and no new arbitrary text sizes below `text-small` (13 px).
- Touch targets are at least 44 px on coarse pointers (`pointer-coarse:min-h-11` / `size-11`).
- Contrast: text at least 4.5:1, UI boundaries and focus at least 3:1. Check new pairs with `node scripts/contrast-check.mjs`.
- Bangla: every user-facing auction string exists in `en` and `bn` in `src/features/auction-live/lib/i18n.ts`. Bangla numerals go through `digits()`.
- **App bottom tabs (decided):** Home · Matches · Tables · Clubs · More. **Auction replaces Clubs while an auction is open** (status setup, live or paused).
- **Offline (decided):** a notice only. **No service worker.**
- **Git workflow:**
  - Work on `dev` and stage files by explicit path.
  - One PR per phase, `dev` → `main`; the owner merges.
  - Vercel does not build `dev`.
- **Production data is untouchable.** No scripts that write to the database. Read-only checks only.
- **Gate for every task:**
  - `npm run typecheck`, `npx eslint <touched paths>` and `npx vitest run` pass.
  - For UI tasks: a browser check (below).
- **Gate for every phase:**
  - The above, plus `npm run test:db` and `npm run build`.
  - The device-matrix sweep in spec §7: 320 / 360 / 390 / 430 / 740×360 / 600 / 768 / 834 / 1024 / 1280 / 1440 / 1920 / 2560, as the website and as the app.
  - Real-device checks.

### Browser check (used by every UI task)

```bash
npm run build && npx next start -p 3100     # run in the background
node "C:/Users/T H I N K P A D/.claude/skills/browser-automation/browser.mjs" http://localhost:3100/<route> --script <qa.mjs>
```

A QA script sets the viewport, opens the route, asserts with DOM queries, saves `page.screenshot()`, and returns JSON. **Read the screenshot.**

**Stopping the server.** Stop it with `TaskStop`, then kill any leftover `next start -p 3100` node process. On Windows, a leftover server holds `.next` open and corrupts the next build.

---

## File map

| Phase | Create | Modify |
|---|---|---|
| 0 | `src/lib/competition-route.ts` (+ test), `src/lib/chat-visibility.ts` (+ test) | `src/components/delete-button.tsx`; `src/app/admin/competitions/[slug]/{match-controls,stages-manager,round-controls,fixtures-manager}.tsx`; `src/app/(public)/competitions/[slug]/page.tsx`; `src/components/public/chat/{chat-panel,chat-widget}.tsx`; `src/app/(public)/layout.tsx` |
| 1 | `src/features/auction-live/lib/status.ts` (+ test), `src/features/auction-live/lib/errors.ts` (+ test), `src/features/auction-live/lib/announce.ts`, `src/features/auction-live/client/use-open-auction.ts`, `src/features/auction-live/client/prev-stats.ts`, `src/app/dashboard/auction-banner.tsx` | `BidPanel.tsx`, `LotCard.tsx`, `Countdown.tsx`, `LiveView.tsx`, `UpcomingView.tsx`, `ClubTable.tsx`, `AdminDesk.tsx`, `lib/i18n.ts`; `src/app/dashboard/{dashboard-nav.tsx,page.tsx}`, `src/app/dashboard/auction/manager-auction.tsx`; `src/app/layout.tsx`, `src/app/globals.css`; `src/app/(public)/auction-rule/page.tsx`; `src/features/auction/components/*` (text floor); `src/app/admin/auction/setup.tsx` |
| 2 | `src/components/ui/{responsive-table,empty-state,section-header,club-badge,form-guide,toggle-chip,stat,confirm-action,save-bar,page-container,sheet}.tsx`, `src/lib/labels.ts` (+ test), `src/lib/shell.ts` (+ test), `src/components/shell-script.tsx` | `globals.css` (breakpoints, variants, fluid type, radius roles, contrast fixes), `src/components/ui/{button,input,select,tabs,badge,dialog,surface,card,filters,pagination}.tsx`, `scripts/contrast-check.mjs`, `src/app/layout.tsx` |
| 3 | `src/components/app-shell/{app-bar,tab-bar,more-screen,offline-notice,pull-to-refresh,install-card}.tsx`, `src/app/(public)/more/page.tsx`, `src/components/web-shell/{mega-menu,live-strip,breadcrumbs}.tsx` | `src/app/manifest.ts`, `src/app/(public)/layout.tsx`, `src/components/public/{public-nav,site-footer,install-prompt}.tsx`, `src/app/dashboard/layout.tsx`, `src/app/admin/layout.tsx` |
| 4 | `src/app/admin/matches/[id]/scorers-editor.tsx` | admin competitions, matches, teams, players, seasons, standings, awards, gameweeks; dashboard squad, team, profile; `src/components/admin/*` |
| 5 | — | every public route under `src/app/(public)/**`, `src/components/public/*` |
| 6 | `src/server/public/*` read helpers only (new SELECTs on existing tables and views) | team, player, manager, match, competition, stats, records, search, news pages |
| 7 | — | competition surfaces and badges, crests, auction look, Bangla toggle |

---

# Phase 0: Hotfixes

Ships as one PR, "UI hotfixes". About ½ day.

### Task 0.1: Confirmed, named deletes for match, stage and round (A1, A2, A3 partial)

**Files:**
- Modify: `src/components/delete-button.tsx`
- Modify: `src/app/admin/competitions/[slug]/match-controls.tsx` (the `DeleteMatch` function at about lines 127–145)
- Modify: `src/app/admin/competitions/[slug]/fixtures-manager.tsx` (the `DeleteMatch` call at about line 258)
- Modify: `src/app/admin/competitions/[slug]/stages-manager.tsx` (delete form at about lines 300–313)
- Modify: `src/app/admin/competitions/[slug]/round-controls.tsx` (`DeleteRound`, about lines 79–99)

**Interfaces:**
- Produces: `DeleteButton` gains these optional props:
  - `fields?: Record<string, string>`: extra hidden inputs.
  - `confirmPhrase?: string`: when set, the user must type it (case-insensitive) before Delete enables.
  - `successMessage?: string`: a toast on success.

  Existing callers are unaffected.

- [ ] **Step 1: Extend `DeleteButton`.**

  Replace the props and form body in `src/components/delete-button.tsx`:

```tsx
import { toast } from "sonner";
import { Input } from "@/components/ui/input";
// …existing imports…

export function DeleteButton({
  action, id, label, description, fields, confirmPhrase, successMessage,
}: {
  action: DeleteAction;
  id: string;
  label: string;
  description?: string;
  /** Extra hidden inputs the action needs (e.g. `slug`). */
  fields?: Record<string, string>;
  /** When set, Delete stays disabled until this is typed (case-insensitive). */
  confirmPhrase?: string;
  successMessage?: string;
}) {
  const [open, setOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [typed, setTyped] = useState("");
  const [pending, startTransition] = useTransition();
  const phraseOk = !confirmPhrase || typed.trim().toUpperCase() === confirmPhrase.toUpperCase();

  function formAction(formData: FormData) {
    startTransition(async () => {
      const result = await action(initial, formData);
      if (result.error) setError(result.error);
      else {
        setError(null);
        setOpen(false);
        setTyped("");
        if (successMessage) toast.success(successMessage);
      }
    });
  }

  return (
    <Dialog open={open} onOpenChange={(o) => { setOpen(o); if (!o) { setTyped(""); setError(null); } }}>
      <DialogTrigger asChild>
        <Button variant="ghost" size="icon" aria-label={`Delete ${label}`} className="text-fg-muted hover:text-danger">
          <Trash2 className="size-4" />
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Delete {label}?</DialogTitle>
          <DialogDescription>{description ?? "This action cannot be undone."}</DialogDescription>
        </DialogHeader>
        <form action={formAction} className="flex flex-col gap-3">
          <input type="hidden" name="id" value={id} />
          {Object.entries(fields ?? {}).map(([k, v]) => <input key={k} type="hidden" name={k} value={v} />)}
          {confirmPhrase ? (
            <label className="flex flex-col gap-1.5 text-body text-fg-body">
              Type <strong className="text-fg">{confirmPhrase}</strong> to confirm
              <Input value={typed} onChange={(e) => setTyped(e.target.value)} autoComplete="off" />
            </label>
          ) : null}
          {error ? <p className="text-body text-danger" role="alert">{error}</p> : null}
          <DialogFooter>
            <DialogClose asChild><Button type="button" variant="ghost">Cancel</Button></DialogClose>
            <Button type="submit" variant="destructive" disabled={pending || !phraseOk}>
              {pending ? "Deleting…" : "Delete"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
```

- [ ] **Step 2: Replace `DeleteMatch`** in `match-controls.tsx`:

```tsx
import { DeleteButton } from "@/components/delete-button";
import { TBD, type MatchRow } from "./fixtures-shared";

export function DeleteMatch({ match, slug }: { match: MatchRow; slug: string }) {
  const name = `${match.home_name ?? TBD} vs ${match.away_name ?? TBD}`;
  const played = match.status === "played";
  const score = match.home_score !== null && match.away_score !== null ? ` (${match.home_score}–${match.away_score})` : "";
  return (
    <DeleteButton
      action={deleteMatch}
      id={match.id}
      fields={{ slug }}
      label={`match ${name}`}
      description={played
        ? `This match has a result${score}. Deleting it removes the result, its goals and assists, and changes the standings.`
        : "The fixture is removed from its round and Gameweek."}
      confirmPhrase={played ? "DELETE" : undefined}
      successMessage="Match deleted."
    />
  );
}
```

  Remove the now-unused `Trash2`/`useToastAction` imports only if nothing else in the file uses them. In `fixtures-manager.tsx` change the call to `<DeleteMatch match={m} slug={slug} />`.

- [ ] **Step 3: Stage delete.** In `stages-manager.tsx`, replace the `<form action={deleteAction}>…</form>` block with:

```tsx
<DeleteButton
  action={deleteStage}
  id={stage.id}
  fields={{ slug }}
  label={`stage ${stage.name}`}
  description={stage.matchCount > 0
    ? `${stage.matchCount} match${stage.matchCount === 1 ? "" : "es"} in this stage will be deleted with it.`
    : "The stage has no matches."}
  confirmPhrase={stage.matchCount > 0 ? "DELETE" : undefined}
  successMessage="Stage deleted."
/>
```

  Then remove the `useToastAction(deleteStage)` line.

- [ ] **Step 4: Round delete.** In `round-controls.tsx`, replace the body of `DeleteRound` with:

```tsx
export function DeleteRound({ slug, round }: { slug: string; round: RoundOption }) {
  return (
    <DeleteButton
      action={deleteRound}
      id={round.id}
      fields={{ slug }}
      label={`round ${round.label ?? `Round ${round.number}`}`}
      description="Its matches stay, and move to Unassigned."
      successMessage="Round deleted."
    />
  );
}
```

- [ ] **Step 5: Verify.**
  - `npm run typecheck` and `npx eslint src/components/delete-button.tsx "src/app/admin/competitions/[slug]"` pass.
  - The admin pages need a login, so the browser check is the owner's step at phase review: delete a scheduled demo fixture (simple confirm); "DELETE" is required for a played match.
- [ ] **Step 6: Commit.**

```bash
git add src/components/delete-button.tsx "src/app/admin/competitions/[slug]/match-controls.tsx" "src/app/admin/competitions/[slug]/fixtures-manager.tsx" "src/app/admin/competitions/[slug]/stages-manager.tsx" "src/app/admin/competitions/[slug]/round-controls.tsx"
git commit -m "fix(admin): match, stage and round deletes ask first and name what they delete"
```

### Task 0.2: "Set week" can't wipe a round by accident (A7)

**Files:**
- Modify: `src/app/admin/competitions/[slug]/round-controls.tsx` (`AssignRoundToGameweek`)
- Modify: `src/app/admin/competitions/[slug]/fixtures-manager.tsx` (`RoundGroup` passes the current week)

**Interfaces:**
- Produces: `AssignRoundToGameweek` takes a new prop, `currentWeekId: string | null`.

- [ ] **Step 1: Compute the current week in `RoundGroup`.** It's the shared `gameweek_id` of the round's non-leg matches, or `null` when they differ or none exist:

```tsx
const weeks = new Set(matches.filter((m) => m.leg === null).map((m) => m.gameweek_id));
const currentWeekId = weeks.size === 1 ? [...weeks][0] : null;
// …
<AssignRoundToGameweek slug={slug} round={round} gameweeks={gameweeks} currentWeekId={currentWeekId} />
```

- [ ] **Step 2: Pre-select the current week, enable only on change, confirm before clearing.**

```tsx
export function AssignRoundToGameweek({ slug, round, gameweeks, currentWeekId }: {
  slug: string; round: RoundOption; gameweeks: GameweekOption[]; currentWeekId: string | null;
}) {
  const initialWeek = currentWeekId ?? "__none__";
  const [weekId, setWeekId] = useState(initialWeek);
  const [action, pending] = useToastAction(assignRoundToGameweek);
  const changed = weekId !== initialWeek;
  return (
    <form
      action={action}
      onSubmit={(e) => {
        if (weekId === "__none__" && !window.confirm("Remove the Gameweek from every match in this round?")) e.preventDefault();
      }}
      className="flex flex-wrap items-center gap-2"
    >
      {/* hidden inputs and Select unchanged, value={weekId} */}
      <Button type="submit" variant="secondary" size="sm" disabled={pending || !changed}>
        Set week
      </Button>
    </form>
  );
}
```

- [ ] **Step 3:** typecheck and lint, then commit with `fix(admin): Set week starts on the round's week and asks before clearing it`.

### Task 0.3: Competition links never land on "Page not found" (C1)

**Files:**
- Create: `src/lib/competition-route.ts`
- Create: `src/lib/competition-route.test.ts`
- Modify: `src/app/(public)/competitions/[slug]/page.tsx`

**Interfaces:**
- Produces: `fallbackSeasonSlug(seasons: { slug: string; status: string; number: number }[]): string | null`. It returns the slug of the newest season whose status is not `upcoming`.

- [ ] **Step 1: Write the failing test.**

```ts
// src/lib/competition-route.test.ts
import { describe, expect, it } from "vitest";
import { fallbackSeasonSlug } from "./competition-route";

describe("fallbackSeasonSlug", () => {
  it("skips upcoming seasons and picks the newest played one", () => {
    expect(fallbackSeasonSlug([
      { slug: "season-09", status: "upcoming", number: 9 },
      { slug: "season-08", status: "completed", number: 8 },
      { slug: "season-07", status: "completed", number: 7 },
    ])).toBe("season-08");
  });
  it("prefers the active season", () => {
    expect(fallbackSeasonSlug([{ slug: "s-2", status: "active", number: 2 }, { slug: "s-1", status: "completed", number: 1 }])).toBe("s-2");
  });
  it("returns null when nothing has been played", () => {
    expect(fallbackSeasonSlug([{ slug: "s-1", status: "upcoming", number: 1 }])).toBeNull();
  });
});
```

- [ ] **Step 2:** Run `npx vitest run src/lib/competition-route.test.ts`. Expected: FAIL (module not found).
- [ ] **Step 3: Implement.**

```ts
// src/lib/competition-route.ts
/** The season a competition link should fall back to when no season is running. */
export function fallbackSeasonSlug(seasons: { slug: string; status: string; number: number }[]): string | null {
  const played = seasons.filter((s) => s.status !== "upcoming").sort((a, b) => b.number - a.number);
  return played[0]?.slug ?? null;
}
```

- [ ] **Step 4:** Run the test. Expected: PASS.
- [ ] **Step 5: Redirect in the hub page.** Read `node_modules/next/dist/docs` on `redirect` in Server Components first. Then in `CompetitionHubPage`:

```tsx
import { redirect, notFound } from "next/navigation";
import { listSeasons } from "@/server/public/seasons";
import { fallbackSeasonSlug } from "@/lib/competition-route";

const [{ slug }, season] = await Promise.all([params, getCurrentSeason()]);
const competition = season ? await getCompetition(season.id, slug) : null;
if (!competition) {
  const target = fallbackSeasonSlug(await listSeasons());
  if (target) redirect(`/seasons/${target}/competitions/${slug}`);
  notFound();
}
```

  `/seasons/<s>/competitions/<unknown>` already 404s, so an unknown slug ends on a real 404 after one hop.
- [ ] **Step 6: Browser check.**
  - `GET /competitions/vfa-premier-league` redirects to `/seasons/season-08/competitions/vfa-premier-league`, and its page shows the VFA Premier League heading.
  - `GET /competitions/nope` ends on the 404 page.
- [ ] **Step 7:** Commit with `fix(public): competition links fall back to the latest season instead of a 404`.

### Task 0.4: Chat contrast and the floating button (D1, G1)

**Files:**
- Create: `src/lib/chat-visibility.ts`
- Create: `src/lib/chat-visibility.test.ts`
- Modify: `src/components/public/chat/chat-panel.tsx` (lines about 415 and 511)
- Modify: `src/components/public/chat/chat-widget.tsx`
- Modify: `src/app/(public)/layout.tsx` (`main` bottom padding)

**Interfaces:**
- Produces: `chatLauncherHidden(pathname: string): boolean`. It returns `true` on data-dense routes: `/standings`, `/stats`, `/auction`, `/seasons/<s>/standings`, `/seasons/<s>/stats`.

- [ ] **Step 1: Write the failing test.**

```ts
import { describe, expect, it } from "vitest";
import { chatLauncherHidden } from "./chat-visibility";

describe("chatLauncherHidden", () => {
  it.each(["/standings", "/stats", "/auction", "/seasons/season-08/standings", "/seasons/season-08/stats"])("hides on %s", (p) =>
    expect(chatLauncherHidden(p)).toBe(true));
  it.each(["/", "/news", "/auction-rule", "/seasons/season-08", "/teams/x"])("shows on %s", (p) =>
    expect(chatLauncherHidden(p)).toBe(false));
});
```

- [ ] **Step 2:** Run the test. Expected: FAIL. **Step 3: implement.**

```ts
const DENSE = [/^\/standings$/, /^\/stats$/, /^\/auction$/, /^\/seasons\/[^/]+\/(standings|stats)$/];
/** Pages whose tables the floating chat button would cover on a phone. */
export const chatLauncherHidden = (pathname: string) => DENSE.some((r) => r.test(pathname));
```

- [ ] **Step 4:** Run the test. Expected: PASS.
- [ ] **Step 5: Contrast.** In `chat-panel.tsx` and `chat-widget.tsx`, replace `text-white` on `bg-accent-blue` with `text-primary-foreground` (three places: the user bubble, the send button and the launcher).
- [ ] **Step 6: Launcher behaviour** in `chat-widget.tsx`:
  - hidden when `chatLauncherHidden(usePathname())`;
  - `size-12 sm:size-14`;
  - hidden while scrolling down, back on scroll-up.

  The scroll listener must be passive and `setState` must run in the event callback (never during render):

```tsx
const pathname = usePathname();
const [away, setAway] = useState(false);
useEffect(() => {
  let last = window.scrollY;
  const onScroll = () => { const y = window.scrollY; setAway(y > last && y > 120); last = y; };
  window.addEventListener("scroll", onScroll, { passive: true });
  return () => window.removeEventListener("scroll", onScroll);
}, []);
const hidden = chatLauncherHidden(pathname);
// launcher: render only when !hidden; add className `size-12 sm:size-14`, and
// `transition-transform duration-200 ${away ? "translate-y-24" : ""}`, with aria-hidden={away || undefined} and tabIndex={away ? -1 : undefined}
```

- [ ] **Step 7:** In `(public)/layout.tsx`, give `main` `pb-24 sm:pb-8`, so content can scroll clear of the launcher.
- [ ] **Step 8: Browser check at 390 px:**
  - `/seasons/season-08/standings` has no launcher.
  - On `/`, the launcher is visible, disappears after scrolling down 400 px, and returns after scrolling up.
  - The user bubble passes contrast (`node scripts/contrast-check.mjs` or a manual 7.66:1 check).
- [ ] **Step 9:** Commit with `fix(public): readable chat, and the assistant button stops covering tables`.

### Phase 0 gate

- Run the full gate (`typecheck`, lint, `vitest`, `test:db`, `build`).
- Do a browser sweep of `/`, `/seasons/season-08/standings` and `/competitions/vfa-premier-league` at 390 and 1280 px.
- Open PR "UI hotfixes (Phase 0)".

---

# Phase 1: Auction-day readiness

Ships as one PR, "Auction day UX". About 1½–2 days. It must merge before the real auction.

### Task 1.1: Lead and outbid status as a pure function (M3)

**Files:**
- Create: `src/features/auction-live/lib/status.ts`
- Create: `src/features/auction-live/lib/status.test.ts`

**Interfaces:**
- Consumes: `Snapshot`, `currentLot` from `lib/snapshot.ts`.
- Produces:

```ts
export type LeadStatus =
  | { kind: "leading"; amount: number }
  | { kind: "outbid"; amount: number; byTeamId: string }
  | { kind: "none" };
export function leadStatus(snap: Snapshot, teamId: string): LeadStatus;
```

  `leading` means the current live lot's `top_team_id` is this team. `outbid` means this team has a non-void bid on the current lot and someone else leads. Otherwise `none`.

- [ ] **Step 1: Write the failing tests.**

```ts
import { describe, expect, it } from "vitest";
import { leadStatus } from "./status";
import type { Snapshot } from "./snapshot";

const snap = (top: string | null, bids: { team_id: string }[] = []): Snapshot => ({
  auction: { id: "a", season_id: "s", status: "live", timer_seconds: 20, step_tenths: 2, gap_seconds: 4,
    current_lot_id: "l1", next_lot_id: null, next_lot_at: null, paused_remaining_ms: null },
  lots: [{ id: "l1", auction_id: "a", player_id: "p", position: "MF", prev_club_name: null, order_no: 1, status: "live",
    kept_team_id: null, keep_rank: null, timer_seconds: 20, ends_at: null, top_bid_tenths: top ? 25 : null, top_team_id: top,
    sold_team_id: null, sold_price_tenths: null, sale_seq: null }],
  clubs: [], categories: [],
  bids: bids.map((b, i) => ({ id: `b${i}`, lot_id: "l1", team_id: b.team_id, amount_tenths: 10 + i, placed_at: "x", on_behalf: false, void: false })),
});

describe("leadStatus", () => {
  it("leading when this club holds the top bid", () =>
    expect(leadStatus(snap("me"), "me")).toEqual({ kind: "leading", amount: 25 }));
  it("outbid when this club bid and someone else leads", () =>
    expect(leadStatus(snap("them", [{ team_id: "me" }, { team_id: "them" }]), "me")).toEqual({ kind: "outbid", amount: 25, byTeamId: "them" }));
  it("none when this club has not bid", () =>
    expect(leadStatus(snap("them", [{ team_id: "them" }]), "me")).toEqual({ kind: "none" }));
  it("none with no live player", () => {
    const s = snap(null); s.auction.current_lot_id = null;
    expect(leadStatus(s, "me")).toEqual({ kind: "none" });
  });
});
```

- [ ] **Step 2:** Run the tests. Expected: FAIL. **Step 3: implement.**

```ts
import { currentLot, type Snapshot } from "./snapshot";

export type LeadStatus =
  | { kind: "leading"; amount: number }
  | { kind: "outbid"; amount: number; byTeamId: string }
  | { kind: "none" };

/** Where one club stands on the player now up. */
export function leadStatus(snap: Snapshot, teamId: string): LeadStatus {
  const lot = currentLot(snap);
  if (!lot || lot.status !== "live" || lot.top_bid_tenths === null || !lot.top_team_id) return { kind: "none" };
  if (lot.top_team_id === teamId) return { kind: "leading", amount: lot.top_bid_tenths };
  const bid = snap.bids.some((b) => b.lot_id === lot.id && b.team_id === teamId && !b.void);
  return bid ? { kind: "outbid", amount: lot.top_bid_tenths, byTeamId: lot.top_team_id } : { kind: "none" };
}
```

- [ ] **Step 4:** Run the tests. Expected: PASS. **Step 5:** commit with `feat(auction-live): lead/outbid status`.

### Task 1.2: Friendly bid errors and all bid copy in English and Bangla (M4, M5, M6)

**Files:**
- Create: `src/features/auction-live/lib/errors.ts`
- Create: `src/features/auction-live/lib/errors.test.ts`
- Modify: `src/features/auction-live/lib/i18n.ts`

**Interfaces:**
- Produces: `friendlyBidError(raw: string, lang: Lang): string`. It maps known server sentences to `L[lang]` keys and falls back to `L[lang].bidFailed`.
- New `L` keys in both `en` and `bn`:
  - Bid panel labels and states: `money`, `bid`, `notStarted`, `finishedShort`, `waiting`, `timeUp`, `youLead`, `outbidBy`, `gkOnlySlots`, `nextValid`, `aboveMax`, `belowNext`, `aboveMaxFor`, `bidFailed`, `connection`, `notInAuction`, `legend`.
  - Pool row label: `was` ("was" / "আগে").
  - Undo dialog: `undoConfirm`.

  (`money` already exists. Reuse it.)

- [ ] **Step 1: Add the keys** to both `en` and `bn` objects, using exactly these values:

```ts
// en
bid: "Bid", notStarted: "Not started", finishedShort: "Auction finished", waiting: "Waiting for the next player",
timeUp: "Time is up", youLead: "You lead at", outbidBy: "Outbid — {amount} CR by {club}",
gkOnlySlots: "Your last slots are for goalkeepers", nextValid: "Next valid bid is {amount} CR",
aboveMax: "Above your max ({amount} CR)", belowNext: "{label} is below the next valid bid ({amount} CR)",
aboveMaxFor: "{label} is above your max ({amount} CR)", bidFailed: "That bid did not go through. Try again.",
connection: "Could not place the bid. Check your connection and try again.", notInAuction: "Your club is not in this auction.",
legend: "Money left · Max bid you can place now · Squad /24 · Goalkeepers /2", was: "was",
undoConfirm: "Undo the sale of {player} to {club} for {amount} CR? The player comes up again.",
// bn
bid: "বিড", notStarted: "শুরু হয়নি", finishedShort: "অকশন শেষ", waiting: "পরের প্লেয়ারের অপেক্ষা",
timeUp: "সময় শেষ", youLead: "আপনি এগিয়ে", outbidBy: "আপনাকে ছাড়িয়ে গেছে — {club}, {amount} CR",
gkOnlySlots: "আপনার শেষ জায়গাগুলো গোলকিপারের জন্য", nextValid: "পরের বৈধ বিড {amount} CR",
aboveMax: "আপনার সর্বোচ্চের বেশি ({amount} CR)", belowNext: "{label} পরের বৈধ বিডের কম ({amount} CR)",
aboveMaxFor: "{label} আপনার সর্বোচ্চের বেশি ({amount} CR)", bidFailed: "বিডটি হয়নি। আবার চেষ্টা করুন।",
connection: "বিড করা যায়নি। ইন্টারনেট দেখে আবার চেষ্টা করুন।", notInAuction: "আপনার ক্লাব এই অকশনে নেই।",
legend: "বাকি টাকা · এখন সর্বোচ্চ বিড · স্কোয়াড /২৪ · গোলকিপার /২", was: "আগে",
undoConfirm: "{player}-এর বিক্রি ({club}, {amount} CR) বাতিল করবেন? প্লেয়ার আবার আসবে।",
```

  Also add `fill(s: string, vars: Record<string, string>)` next to `soldLine`: `s.replace(/\{(\w+)\}/g, (_, k) => vars[k] ?? "")`.

- [ ] **Step 2: Write failing tests** for `friendlyBidError`. These are the server's refusal sentences (`auction_place_bid` in `supabase/migrations/0051_auction_live.sql`):

  | Sentence | Line |
  |---|---|
  | `That player is not up for sale.` | 68/74 |
  | `The auction is paused.` | 72 |
  | `Time is up for this player.` | 76 |
  | `Your club is not in this auction.` | 92 |
  | `You are already the highest bidder.` | 96 |
  | `The opening bid is 1.0 CR.` | 100 |
  | `Bid at least {n} CR.` | 103 |
  | `Your last slots are for goalkeepers.` | 108 |
  | `Above your max bid ({n} CR).` | 111 |

```ts
import { describe, expect, it } from "vitest";
import { friendlyBidError } from "./errors";
import { L } from "./i18n";

describe("friendlyBidError", () => {
  it("falls back to a friendly line for anything unknown", () =>
    expect(friendlyBidError("duplicate key value violates unique constraint", "bn")).toBe(L.bn.bidFailed));
  it("maps time up", () => expect(friendlyBidError("Time is up for this player.", "bn")).toBe(L.bn.timeUp));
  it("maps paused", () => expect(friendlyBidError("The auction is paused.", "en")).toBe(L.en.paused));
  it("maps the minimum with its amount", () =>
    expect(friendlyBidError("Bid at least 12.4 CR.", "en")).toBe("Next valid bid is 12.4 CR"));
  it("maps above max with its amount", () =>
    expect(friendlyBidError("Above your max bid (61.0 CR).", "en")).toBe("Above your max (61.0 CR)"));
  it("maps goalkeeper slots", () =>
    expect(friendlyBidError("Your last slots are for goalkeepers.", "en")).toBe(L.en.gkOnlySlots));
});
```

- [ ] **Step 3: Implement.**

```ts
import { digits, fill, L, type Lang } from "./i18n";

type Rule = [RegExp, (m: RegExpMatchArray, lang: Lang) => string];
const RULES: Rule[] = [
  [/^Time is up for this player\.$/, (_, l) => L[l].timeUp],
  [/^The auction is paused\.$/, (_, l) => L[l].paused],
  [/^That player is not up for sale\.$/, (_, l) => L[l].waiting],
  [/^Your club is not in this auction\.$/, (_, l) => L[l].notInAuction],
  [/^You are already the highest bidder\.$/, (_, l) => L[l].youLead],
  [/^The opening bid is 1\.0 CR\.$/, (_, l) => fill(L[l].nextValid, { amount: digits("1.0", l) })],
  [/^Bid at least ([\d.]+) CR\.$/, (m, l) => fill(L[l].nextValid, { amount: digits(m[1], l) })],
  [/^Your last slots are for goalkeepers\.$/, (_, l) => L[l].gkOnlySlots],
  [/^Above your max bid \(([\d.]+) CR\)\.$/, (m, l) => fill(L[l].aboveMax, { amount: digits(m[1], l) })],
];

/** A server refusal, in the manager's language; anything unexpected becomes one calm line. */
export function friendlyBidError(raw: string, lang: Lang): string {
  for (const [re, to] of RULES) {
    const m = raw.trim().match(re);
    if (m) return to(m, lang);
  }
  return L[lang].bidFailed;
}
```
- [ ] **Step 4:** Run the tests. Expected: PASS. **Step 5:** commit with `feat(auction-live): bid copy in both languages, friendly errors`.

### Task 1.3: Phone bid bar, status pill, CR labels (M2, M3, M5)

**Files:**
- Modify: `src/features/auction-live/components/BidPanel.tsx`
- Modify: `src/features/auction-live/components/Countdown.tsx` (adds a `compact` prop)

**Interfaces:**
- Consumes: `leadStatus` (1.1); `friendlyBidError`, `fill`, `L` (1.2).
- Produces: `Countdown` with `compact?: boolean`, which renders inline `"{secs}s"` in `text-title` with no bar.

- [ ] **Step 1: Countdown `compact`.** When `compact`, return `<span role="timer" className={`font-display text-title tabular-nums ${secs <= 5 ? "text-danger" : "text-fg"}`}>{digits(String(secs), lang)}s</span>`.
- [ ] **Step 2: BidPanel strings.** Replace every hard-coded English string with `L[lang]` keys via `fill()`.
  - The button label becomes `` `${label} ${n(amount)} CR` `` for the main button.
  - The quick buttons become `` `${label} CR → ${n(amount)}` ``.
  - Errors from `place()` go through `friendlyBidError(error, lang)`. The `catch` uses `L[lang].connection`.
- [ ] **Step 3: Status pill**, above the buttons:

```tsx
const ls = leadStatus(snap, teamId);
const leaderName = ls.kind === "outbid" ? snap.clubs.find((c) => c.team_id === ls.byTeamId)?.name ?? "" : "";
{ls.kind === "leading" ? (
  <p className="flex items-center justify-center gap-2 rounded-xl bg-success/15 px-3 py-2 text-body font-medium text-success">
    <Check className="size-4" aria-hidden /> {t.youLead} {n(ls.amount)} CR
  </p>
) : ls.kind === "outbid" ? (
  <p key={ls.amount} className="animate-[pulse_1s_ease-out_1] rounded-xl bg-danger/15 px-3 py-2 text-center text-body font-medium text-danger motion-reduce:animate-none">
    {fill(t.outbidBy, { amount: n(ls.amount), club: leaderName })}
  </p>
) : null}
```

  `key={ls.amount}` replays the pulse on every new outbid. On Android, call `navigator.vibrate?.(40)` once when `ls.kind` changes to `outbid`. Track the previous kind in a ref inside an effect, never during render.

- [ ] **Step 4: Sticky bar on phones.** Wrap the status pill, main button, quick-button grid and their reason texts in:

```tsx
<div className="max-md:sticky max-md:bottom-0 max-md:z-30 max-md:-mx-4 max-md:border-t max-md:border-border max-md:bg-bg/95 max-md:px-4 max-md:pt-3 max-md:pb-safe max-md:backdrop-blur flex flex-col gap-2"
     style={{ ["--pb-safe-min" as string]: "12px" }}>
  <div className="flex items-center justify-between md:hidden">
    <span className="text-small text-fg-muted">{lot ? `${lot.player_name} · ${lot.position}` : ""}</span>
    <Countdown snap={snap} serverNow={serverNow} lang={lang} compact />
  </div>
  {/* pill, main button, quick grid, reason texts */}
</div>
```

  The stats `<dl>` stays above the bar, and gets a `<p className="text-small text-fg-subtle">{t.legend}</p>`.

- [ ] **Step 5: Browser check** (needs a manager login; the owner does this at phase review on the demo auction; the agent verifies layout with a static fixture page if needed):
  - at 390×667: timer, current bid, status and Bid button are all visible without scrolling;
  - at 360×640 and 740×360: the same;
  - with Bangla on: no English words on the screen.
- [ ] **Step 6:** Commit with `feat(auction-live): phone bid bar, lead/outbid pill, CR on every amount`.

### Task 1.4: Compact lot card on phones and the manager page header (M2, M8, M4)

**Files:**
- Modify: `src/features/auction-live/components/LotCard.tsx`
- Modify: `src/app/dashboard/auction/manager-auction.tsx`
- Create: `src/features/auction-live/lib/announce.ts`
- Modify: `src/features/auction-live/components/LiveView.tsx`

**Interfaces:**
- Produces: `announcement(snap: Snapshot | null, lang: Lang): string`, moved verbatim from `LiveView.tsx` into `lib/announce.ts` and exported. `LiveView` imports it.

- [ ] **Step 1: LotCard on phones:**
  - photo `size-16 sm:size-28`;
  - name `text-title sm:text-display`;
  - section padding `p-4 sm:p-6`, gap `gap-3 sm:gap-6`;
  - Countdown wrapped in `<div className="max-md:hidden">` (the bid bar shows it on phones).

  The public `LiveView` has no bid bar, so add a prop `showCountdownOnPhone?: boolean` (default `false`). `LiveView` passes `true`.
- [ ] **Step 2: Manager page header.** At the top of `ManagerAuction`'s rendered output, use `const [lang, toggle] = useLiveLang();` and add:

```tsx
<div className="flex items-center justify-between gap-3">
  <h1 className="text-title font-display text-fg">{L[lang].title}</h1>
  <button type="button" onClick={toggle} className="min-h-11 rounded-md border border-border px-3 text-small text-fg">{L[lang].switchTo}</button>
</div>
<div role="status" className="sr-only">{announcement(snap, lang)}</div>
```

  Replace the lookup failure text with `L[lang].loadError`, never `e.message`.
- [ ] **Step 3:** Run a browser check of `/auction` (public, demo auction in setup) at 390 and 1280: nothing regressed. Commit with `feat(auction-live): compact lot on phones; manager page title, language toggle, announcements`.

### Task 1.5: Auction is the first thing a manager sees while it runs (M1)

**Files:**
- Create: `src/features/auction-live/client/use-open-auction.ts`
- Create: `src/app/dashboard/auction-banner.tsx`
- Modify: `src/app/dashboard/dashboard-nav.tsx`
- Modify: `src/app/dashboard/page.tsx`

**Interfaces:**
- Produces: `useOpenAuction(): { status: "setup" | "live" | "paused" | "finished" | null }`. It reads the newest auction's `status` once on mount, then subscribes to `auctions` changes via Realtime, or polls every 30 s on a channel error.

- [ ] **Step 1: Hook.** Use `browserClient().from("auctions").select("status").in("status", ["setup","live","paused","finished"]).order("created_at", { ascending: false }).limit(1).maybeSingle()`. Subscribe to `postgres_changes` on `auctions` (no filter) and reload on any event. Set state only in promise callbacks.
- [ ] **Step 2: Nav.**
  - When `status` is `live` or `paused`, render the Auction link **first**, with a red dot `<span className="size-2 rounded-full bg-danger" aria-hidden />` and an sr-only "live".
  - Raise all links to `min-h-11 py-2.5` (M14).
- [ ] **Step 3: Banner.** `AuctionBanner` is client-side. It renders nothing unless `status` is `live`, `paused` or `setup`. Otherwise it's a full-width card linking to `/dashboard/auction`:
  - live: "The auction is live — bid now"
  - paused: "Auction paused — back soon"
  - setup: "Auction starting soon — see the pool and your budget"

  Use the blue/gold styling from `Surface`, and give it `min-h-11`. Render it at the top of `src/app/dashboard/page.tsx` for managers with a club.
- [ ] **Step 4:** typecheck and lint, then commit with `feat(dashboard): auction banner and first-place nav entry while it runs`.

### Task 1.6: `/auction` pool on phones, plus last-season stats (A1p, Phase 6 item "Auction pool")

**Files:**
- Modify: `src/features/auction-live/components/UpcomingView.tsx`
- Modify: `src/features/auction-live/components/ClubTable.tsx`
- Create: `src/features/auction-live/client/prev-stats.ts`

**Interfaces:**
- Produces: `usePrevSeasonStats(auctionSeasonId: string): Map<string, { goals: number; assists: number }> | null`. Steps:
  1. Read `seasons.number` for `auctionSeasonId`.
  2. Find the season with `number − 1`.
  3. Read `player_season_stats` (`player_id, goals, assists`) for it, paged with `.order("player_id").range(i, i+999)` until a short page.

  It returns `null` while loading or on error, and the view hides the stats then.

- [ ] **Step 1: Chip rows.** Each filter group (categories, positions) becomes one row: `flex flex-nowrap gap-2 overflow-x-auto no-scrollbar` with `shrink-0` chips, a right-edge fade (`mask-image: linear-gradient(to right, black 85%, transparent)`), and `aria-pressed` kept.
- [ ] **Step 2: Category accordions.** When categories exist and the category filter is "All", each group renders inside `<details open={index === 0}>` with `<summary className="min-h-11 …">{name} · {count}</summary>`. Filtering to one category shows that group, open.
- [ ] **Step 3: Pool row text:**
  - right side: `` `${l.position} · ${t.was} ${l.prev_club_name}` `` (or `t.didntPlay`);
  - when stats exist, a second line `G {goals} · A {assists}` in `text-fg-subtle`, through `digits()`.
- [ ] **Step 4: Clubs table legend.** `<p className="px-4 pb-3 text-small text-fg-subtle">{t.legend}</p>` under the table in `ClubTable`.
- [ ] **Step 5: Browser check** at 390, 768 and 1280:
  - the chip rows don't wrap;
  - Marquee is open and the others closed;
  - a known S08 scorer (for example Zlatan Ibrahimović) shows G/A;
  - no overflow.
- [ ] **Step 6:** Commit with `feat(auction): compact pool filters, category accordions, last-season goals and assists`.

### Task 1.7: Bangla font everywhere (D3)

**Files:**
- Modify: `src/app/layout.tsx`
- Modify: `src/app/globals.css` (lines about 180–181 and 275; the `.auction-scope` font vars at about 459–460)
- Modify: `src/app/(public)/auction-rule/page.tsx`
- Modify: `src/features/auction/AuctionExplainer.tsx` (stops taking `fontClassName`)

- [ ] **Step 1: Root layout.** Load `Hind_Siliguri({ variable: "--font-hind-siliguri", subsets: ["bengali"], weight: ["400","500","600","700"] })` in `src/app/layout.tsx`, and add `hindSiliguri.variable` to `<html className>`.
- [ ] **Step 2: Font stacks.** In `@theme inline`, set:
  - `--font-sans: var(--font-inter), var(--font-hind-siliguri);`
  - `--font-display: var(--font-sora), var(--font-hind-siliguri);`

  Latin glyphs come from Inter and Sora; Bangla falls through to Hind Siliguri.
- [ ] **Step 3: Bangla rhythm.** Add a global rule: `:lang(bn) { line-height: 1.75; }` and `:lang(bn) .text-small { font-size: 0.875rem; }` (the 14 px floor for Bangla).
- [ ] **Step 4: Explainer.** In `auction-rule/page.tsx`, remove the local `Hind_Siliguri` and the `fontClassName` prop. `--auc-font-*` keep working, because the variable is now on `<html>`.
- [ ] **Step 5: Browser check.** On `/auction` with Bangla toggled at 390 px, `getComputedStyle(h1).fontFamily` includes Hind Siliguri. The screenshot shows proper Bangla shaping in the heading.
- [ ] **Step 6:** Commit with `feat(ui): Bangla face site-wide`.

### Task 1.8: `/auction-rule` readable on phones (A2p, D5 first half)

**Files:**
- Modify: `src/app/globals.css` (`@theme inline` `--color-auc-*` and `.auction-scope --auc-*`)
- Modify: `src/features/auction/components/{Hero,Scenarios,Retention,Simulator,Completion}.tsx`

- [ ] **Step 1: Point the `auc` colours at the core tokens.** For example `--color-auc-elev: var(--bg-elev)`; match each `auc` colour to its core equal: bg, elev, raised, hover, line→border, input, fg, body→fg-body, muted, subtle, auction→accent-blue, gold, danger. Keep `--color-auc-protect` and `--color-auc-keep` as their own colours, and change protect to the core success `#22c55e`. Do the same in `.auction-scope`. Replace `bg-[#071226]` in `Completion.tsx:18` with `bg-bg`.
- [ ] **Step 2: Text floor.** Run `grep -rn "text-\[1[01]px\]\|text-\[10px\]" src/features/auction` and replace each with `text-[13px]`, or `text-small` where it's prose. SVG `font-size` attributes below 11 go to 12.
- [ ] **Step 3: Bar labels.** Find white text on light bars: `grep -rn "text-auc-fg\|text-white" src/features/auction/components/Simulator.tsx`, where the parent has a `bg-auc-protect`, `bg-auc-gold` or `bg-auc-keep` fill. Use `text-auc-bg` on those fills (13.9:1 on gold).
- [ ] **Step 4: Browser check** at 390:
  - re-run the public audit's small-text probe and find 0 text nodes under 12 px;
  - low-contrast pairs are 0;
  - the screenshots look right in English and Bangla.
- [ ] **Step 5:** Commit with `fix(auction-rule): 13 px text floor, readable bars, core palette`.

### Task 1.9: Admin desk and setup safety (A9, A22 part)

**Files:**
- Modify: `src/features/auction-live/components/AdminDesk.tsx`
- Modify: `src/app/admin/auction/setup.tsx`

- [ ] **Step 1: Undo confirm.** Find the last sale with `snap.lots.filter((l) => l.status === "sold").sort((a, b) => (b.sale_seq ?? 0) - (a.sale_seq ?? 0))[0]`. Before `run("auction_undo_last")`, call `window.confirm(fill(L.en.undoConfirm, { player, club, amount }))`.
- [ ] **Step 2: Pick hint.**
  - Remove the `title` tooltip.
  - When live, every Pick button shows the visible line "Pause first to pick" (already in the list header), and the buttons are labelled `aria-describedby` that header line.
  - Errors render next to the control row as well as in the alert.
- [ ] **Step 3: Setup tabs in the URL.** `Tabs value={tab}` with `onValueChange` → `router.replace(`?tab=${v}`, { scroll: false })`, read from `useSearchParams()`, default `clubs`.
- [ ] **Step 4: Start warns on unsaved settings.** In `SettingsTab`, `dirty = timer !== String(auction.timerSeconds) || step !== … || gap !== …`. Clicking Start while dirty asks "Your timer/step/gap changes are not saved. Start with the saved settings?".
- [ ] **Step 5:** typecheck and lint, then commit with `feat(auction-admin): confirm undo, visible pick hint, tabs in URL, unsaved-settings warning`.

### Task 1.10: Auction layouts per device and CLS (spec §5.3 auction row, G3 for `/auction`)

**Files:**
- Modify: `src/features/auction-live/components/LiveView.tsx`
- Modify: `src/app/dashboard/auction/manager-auction.tsx`
- Modify: `src/features/auction-live/components/UpcomingView.tsx`

- [ ] **Step 1: Grid by size.**
  - Manager page: `md:grid md:grid-cols-[1fr_1fr] lg:grid-cols-[3fr_2fr]`, with lot and bid in the first column and clubs in the second.
  - Landscape phone (`short:`, defined inline as `[@media(max-height:500px)]:`): lot and bid side by side, with the clubs table collapsed behind a `<details>`.
  - Public LiveView at `3xl` (`min-[1920px]:`): `text-[clamp(...)]` numerals on the lot card, with the clubs and history columns always visible.
- [ ] **Step 2: CLS.** Make the loading skeletons the same height as the loaded layout:
  - LiveView/UpcomingView skeleton: a 160 px intro card, then a 640 px table area.
  - Lot card min-height: 280 px on desktop, 180 px on phones.
- [ ] **Step 3: Browser check.** Measure CLS with a buffered `layout-shift` PerformanceObserver on `/auction` at 390 and 1280. Expected: below 0.1. Take screenshots at 360, 390, 740×360, 834, 1024, 1920 and 2560.
- [ ] **Step 4:** Commit with `feat(auction-live): per-device layouts; no layout shift`.

### Phase 1 gate

- Full gate, plus a device sweep of `/auction` and `/auction-rule`.
- PR "Auction day UX (Phase 1)".
- **The owner rehearses on the demo auction:**
  - an Android phone and an iPhone, in the browser and installed;
  - an iPad;
  - a 1920 px screen;
  - Bangla and English.

---

# Phase 2: Design-system foundation (task level; code steps go in `docs/17-phase-2.md`)

About 2–3 days. Each task has its own test cycle and commit.

| # | Task | Files | Interface produced | Acceptance |
|---|---|---|---|---|
| 2.1 | Kit contrast and focus (D2, D11, D12, D13, D16, disabled opacity, `--info`) | `ui/{button,input,select,badge,dialog,dropdown-menu}.tsx`, `globals.css`, `scripts/contrast-check.mjs` | — | Global `:focus-visible` outline visible on every kit control (no `outline-none`). Dialog on `bg-bg-raised shadow-e3`. Select chevron at 3:1 or more. `--info` #7ab4ff. Contrast script covers the new pairs: all pass. |
| 2.2 | Touch sizing in the kit (D6) | `ui/{input,select,tabs,pagination,filters}.tsx`, `public-nav.tsx` search | — | Every control is 44 px or more under `pointer-coarse`, measured in the browser at 390. |
| 2.3 | Badge variants (D7) | `ui/badge.tsx` | `variant: "success"\|"warning"\|"danger"\|"gold"\|"live"\|"vpl"\|"vcl"\|"vcc"\|"vss"` | All at least 5.2:1. "Champion" uses gold. |
| 2.4 | Responsive system (§5.2) | `globals.css` | breakpoints `xs`=360, `3xl`=1920; variants `short:`, `app:`, `web:`; fluid `--text-display/title/score` via `clamp()`; `dvh` utilities | Utilities compile. A demo page renders the variants correctly at 320, 740×360 and 1920. |
| 2.5 | Shell detection (§4.1) | `src/lib/shell.ts` (+ test), `src/components/shell-script.tsx`, `layout.tsx` | `detectShell({ standalone, displayModeStandalone, override }): "app" \| "web"`; `useShell(): "app" \| "web"`; inline script sets `data-shell` pre-paint; `?shell=app\|web` override stored in `sessionStorage` | Unit tests cover all inputs. `?shell=app` sets `data-shell="app"` before first paint (no flash in the screenshot timeline). |
| 2.6 | Page containers (§5.3, R3) | `ui/page-container.tsx` | `<PageContainer kind="reading"\|"data"\|"dashboard"\|"admin">` with max widths 720 / 1280 / 1440 (1600 at `3xl`) / fluid-1600, and gutters 16/24/32 | Replaces `max-w-6xl` in `(public)/layout.tsx`; the layout passes `kind` via route segment config or per page. |
| 2.7 | `Surface` as the single container (D4) | `ui/surface.tsx`, `ui/card.tsx` | `<Surface level="elev"\|"raised" pad="sm"\|"md"\|"lg" as interactive>`; `Card` is an alias | Codemod plan per area. Phase 2 converts `src/components/**`; pages convert in their phase. |
| 2.8 | `ResponsiveTable` (D8, S1) | `ui/responsive-table.tsx` | `columns: { key, header, priority: 1\|2\|3, align, sticky? }[]`, `rows`, `renderCard?(row)`, `caption`. Uses `@container`: priority 1 always shown, 2 from `@md`, 3 from `@xl`; sticky first column; edge fade when scrollable; card list when `renderCard` is given and the container is under 480 px | Renders standings with `#, crest, team, P, GD, Pts, form` at 390 without page overflow. |
| 2.9 | `EmptyState` v2, `SectionHeader` v2 | `ui/empty-state.tsx`, `ui/page-header.tsx` | `EmptyState({ icon, title, body, action?, secondary? })`; `SectionHeader({ kicker?, title, href?, action? })` with `text-subtitle sm:text-title` | Replaces the 15 hand-rolled empty states in `src/components/**`. |
| 2.10 | `ClubBadge`, `FormGuide` v2 (D9) | `ui/club-badge.tsx`, `components/public/form-guide.tsx` | `ClubBadge({ name, logoUrl, size: 20\|28\|40\|64\|96 })` with a shield initials fallback (fixes HR2); FormGuide solid fills `bg-success text-bg` etc., `size-6`, latest marked | Contrast is 8.5:1 or more in rows. A missing crest shows initials. |
| 2.11 | `ToggleChip`/`ChipGroup`, `StatTile`/`StatRow`/`LeaderRow` | `ui/toggle-chip.tsx`, `ui/stat.tsx` | `ChipGroup({ label, options, value, onChange, scroll })` with `aria-pressed` chips, 44 px; `StatTile({ label, value, hint? })`; `LeaderRow({ rank, club, name, value, href })` | Used by `UpcomingView` (replaces the Task 1.6 chips) and the home leaders. |
| 2.12 | `ConfirmAction`, `SaveBar` (X2, X4) | `ui/confirm-action.tsx`, `ui/save-bar.tsx` | `ConfirmAction({ trigger, title, body, confirmLabel, phrase?, onConfirm, undo? })` (generalises `DeleteButton`); `useChangedRows<T>()` + `<SaveBar count onSave onDiscard />` with a `beforeunload` guard | `DeleteButton` reimplemented on top of `ConfirmAction` with the same props. |
| 2.13 | Sheet (bottom sheet) | `ui/sheet.tsx` | Radix Dialog with `side="bottom"`, drag handle, swipe-down to close (pointer events, 80 px threshold), focus trap, `pb-safe` | Keyboard, Escape and swipe all close it. Respects reduced motion. |
| 2.14 | Labels and dates (X5, G6, A14, A15) | `src/lib/labels.ts` (+ test) | `statusLabel(enum)`, `formatDate(iso, "short"\|"long")` → "4 Sep 2026", `seasonLabel(n)` → "Season 08", `TBD = "TBD"` | Tests for each. `fixtures-shared.tsx` `TBD` re-exported from here. |
| 2.15 | Layout basics (G4, D10, lint) | `globals.css`, `(public)/layout.tsx`, `eslint.config.*` | sticky footer (`min-h-dvh` flex column), radius roles (`--radius-control` 10, `--radius-card` 16, `--radius-sheet` 20), lint rule forbidding `text-[<13px]` | The footer sits at the bottom of `/schedule` at 1280. Lint fails on `text-[11px]`. |

**Phase 2 gate:** device sweep of a kitchen-sink page (`/dev/kit`, excluded from the sitemap and protected by `requireAdmin`) showing every new component at the full matrix, as website and as app.

---

# Phase 3: Two shells (task level; code steps go in `docs/17-phase-3.md`)

About 4–5 days. Builds on 2.4, 2.5, 2.7, 2.11 and 2.13.

| # | Task | Files | Behaviour | Acceptance |
|---|---|---|---|---|
| 3.1 | Manifest and install (R2, §4.3 install) | `app/manifest.ts`, `public/icons/*`, `layout.tsx` metadata | `orientation: "any"`; maskable and monochrome icons; `shortcuts` for Matchday, Tables, Auction, Dashboard; iOS `appleWebApp` status-bar style black-translucent; startup images for 3 common iPhone sizes | Lighthouse "Installable" passes. An iPad rotates in the installed app. |
| 3.2 | App bar | `components/app-shell/app-bar.tsx` | `app:` only. Title from a per-page `<ScreenTitle>` (a context provider); back button when the path depth is over 1 (`router.back()`, falling back to the parent path); 56 px plus `pt-safe`; collapses on scroll | Every public route at 390 in `?shell=app` shows a title. Back works from match, team and player pages. |
| 3.3 | Bottom tab bar | `components/app-shell/tab-bar.tsx` | `app:` only. Tabs Home `/`, Matches `/results`, Tables `/standings`, Clubs `/teams` (**Auction `/auction` instead while `useOpenAuction()` is setup, live or paused**, with a live dot), More `/more`. Active by prefix. 64 px plus `pb-safe`. Becomes a left rail at `lg` in landscape | Tabs are reachable with the thumb at 360. Nothing is hidden behind the bar (content `pb-[calc(64px+env(safe-area-inset-bottom))]`). |
| 3.4 | More screen | `app/(public)/more/page.tsx`, `components/app-shell/more-screen.tsx` | Grouped list (Matches & tables, The league, Auction, Account), with rows 56 px and chevrons. Contains everything in the footer. In the website shell `/more` redirects to `/` | Every footer link is reachable from More. |
| 3.5 | Hide website chrome in the app | `(public)/layout.tsx`, `public-nav.tsx`, `site-footer.tsx` | `web:` header and footer only (hidden under `app:`) | `?shell=app` shows no site header or footer on any route. |
| 3.6 | Segmented controls and sheets in the app | `ui/tabs.tsx`, `ui/filters.tsx` | Under `app:`, `TabsList` renders as a scrollable segmented control with an edge fade; filter bars collapse to a "Filters (n)" button opening `Sheet` | `/teams/[slug]`, `/players` and `/seasons/[s]` use it at 390. |
| 3.7 | Native feel | `globals.css` | Under `app:`: `-webkit-tap-highlight-color: transparent`; `user-select: none` on `button, [role=tab], a.row`; press state `active:scale-[0.98]` with a tint over 100 ms; `overscroll-behavior-y: contain` on scroll areas | Visual check on a real Android phone and iPhone. |
| 3.8 | Screen transitions | per the Next 16 docs (`node_modules/next/dist/docs`, View Transitions) | Slide on push, fade on tab switch, none with reduced motion. Progressive: no effect where unsupported | No layout shift is introduced (CLS still below 0.1). |
| 3.9 | Pull to refresh | `components/app-shell/pull-to-refresh.tsx` | `app:` only, on Matchday, Tables, match and Auction. A 70 px pull calls `router.refresh()`, with a spinner in the app bar. It disables itself when the page isn't at the top | Works by touch drag in a Chromium touch emulation. |
| 3.10 | Offline notice (decided: notice only) | `components/app-shell/offline-notice.tsx` | Both shells. Listens to `online`/`offline`: "You're offline — showing the last loaded page." with Retry (`router.refresh()`), `role="status"`, under the app bar or header. **No service worker** | Toggling DevTools offline shows and hides it. |
| 3.11 | Install card | `components/public/install-prompt.tsx` | `web:` only. An app-store-style card (icon, name, 3 screenshots, Install) on the existing `beforeinstallprompt` flow, plus the iOS Add-to-Home-Screen hint. Never shown in `app:` | Shown once per dismissal policy (existing logic kept). |
| 3.12 | Manager "My club" stack | `app/dashboard/layout.tsx` | Under `app:`, the dashboard nav becomes a segmented control under the app bar; the More screen has a "My club" section when logged in as a manager; the Auction badge comes from `useOpenAuction()` | A manager reaches bidding in 2 taps from launch. |
| 3.13 | Admin in the app | `app/admin/layout.tsx`, `admin-mobile-nav.tsx` | App bar with the section title and a menu button opening the existing drawer; safe areas; no tab bar for admin routes | Section title is visible (A21). Nothing sits under the notch. |
| 3.14 | Website header (§4.2) | `components/web-shell/mega-menu.tsx`, `live-strip.tsx`, `public-nav.tsx` | `web:`. Mega-menus for Matches, Tables and Clubs at `lg` and up, with crests and competition logos (`public/logos/VFA_*_logo.webp`); a live strip when an auction is open or a match is live; a condensed header at `md` | Keyboard navigable (Radix NavigationMenu or a disclosure pattern). Hover only on `(hover:hover)`. |
| 3.15 | Breadcrumbs and footer | `components/web-shell/breadcrumbs.tsx`, `site-footer.tsx` | `web:` breadcrumbs on detail pages; footer with competition logos, groups collapsed into `<details>` under `md` (spec cross-cutting 2) | The footer is 600 px tall or less on phones. |
| 3.16 | Wide layouts | `(public)/page.tsx` and the dashboard-type pages' grids | Home at `xl` and up: three columns (matchday, table, leaders/news). `3xl` adds panels and never stretches text past 75 ch | At 1920 and 2560 no page is a narrow strip (screenshot review). |

**Phase 3 gate:** full matrix as website and as app, plus real installs on Android Chrome and iOS Safari.

---

# Phase 4: Admin and manager workflows (task level; code steps go in `docs/17-phase-4.md`)

About 3 days. Uses 2.8, 2.12 and 2.14.

| # | Task | Files | Behaviour | Acceptance |
|---|---|---|---|---|
| 4.1 | Honest result save (A4) | `admin/matches/[id]/match-forms.tsx` | When both scores are filled and the status is `scheduled`, the Status select switches to `played` with the inline note "Marked as played". The toast reflects the saved status | Saving scores never leaves a "Result saved" for a match that doesn't count. |
| 4.2 | Scorers editor (A5) | create `admin/matches/[id]/scorers-editor.tsx`, modify `page.tsx` | Two squad columns (home, away) with search; goals and assists `−`/`+` steppers per player; `useChangedRows`; "Save scorers (n)" calls the existing `savePlayerStat` once per changed row in sequence, with one summary toast; a progress checklist (Score ✓ · MOTM · Scorers g/total) | Re-measured: a result with 3 goals and 2 assists in about 12 steps or fewer. |
| 4.3 | Back to list and next match (A6, A16) | admin matches list and detail | `?from=` carried on list links; "← Back to results list"; "Next match without a result in this Gameweek →"; desktop row label "Edit result" when played | Back returns to the same filtered list. |
| 4.4 | Fixtures feedback and defaults (A8, A19, A20, A15) | `competitions/[slug]/*` | One `useToastAction` (success toast, error inline); Fixtures is the default tab; labelled rename inputs; `TBD` from labels | Every fixture action toasts on success. |
| 4.5 | Destructive sweep (A3 rest, A10, A12 release, A25, A27, A9 desk done) | stages (group chip), squad builder, adjustments, seasons, status toggle | `ConfirmAction` or an undo toast everywhere; Reinstate and Archive get text labels | No destructive action runs on one tap (grep checklist in the phase file). |
| 4.6 | Squad editors on `SaveBar` (M9, A12, M10) | `dashboard/squad/squad-editor.tsx`, `admin/teams/[id]/squad/squad-builder.tsx` | Changed-row tracking, "Unsaved" chips, "Save N changes", `beforeunload`, numeric keypad, 44 px inputs, the admin row wraps on phones, the create form stays open until success | 24 shirt numbers in 2 actions per player plus one Save. |
| 4.7 | Admin lists on phones (A13) | teams, players, managers, news, competitions, fixtures, audit | `ResponsiveTable` with `renderCard`, and labelled actions | Every admin list works at 390 with no sideways scroll. |
| 4.8 | Players pagination keeps filters (A11) | `admin/players/page.tsx` | Carry `q`, position, squad and sort (as in `matches/page.tsx:415-422`); show the total in the description | Page 2 keeps the filters. |
| 4.9 | Dialogs, chips and feedback (A17, A18, A24, A26, A29) | the dialogs, `gameweeks/page.tsx`, `awards/award-forms.tsx`, `admin/error.tsx` | Success toasts; specific aria-labels ("Edit Blaze Dominion FC"); "Make current" pending state and toast plus scroll to the current week; award chips `ChipGroup`; friendly error page; `EmptyState` for no-season pages | Keyboard pass on each. |
| 4.10 | Wayfinding (A21) | `admin/layout.tsx`, `sidebar-nav.tsx` | Auction gets its own icon (lucide `Gavel`); the sidebar `nav` gets an aria-label; links are 44 px; the mobile header shows the section name; Logout moves into the drawer | — |
| 4.11 | Manager forms (M11, M12, M13, M15, M16) | `branding-form.tsx`, `profile-form.tsx`, `image-upload.tsx`, `squad/page.tsx`, team and squad empty states | "New crest ready — press Save to publish" after upload; a live "n / N" counter; the URL option hidden on the dashboard (a prop on `ImageUpload`); a lucide legend row; one no-club `EmptyState` | — |

**Phase 4 gate:** step counts re-measured and recorded in the phase file; the owner walks through a result entry and a squad edit on a phone.

---

# Phase 5: Public site on every screen (task level; code steps go in `docs/17-phase-5.md`)

About 4–5 days. Every page here gets a phone layout, a tablet layout, a desktop wide layout and its `app:` form.

| # | Task | Routes | Behaviour | Acceptance |
|---|---|---|---|---|
| 5.1 | Off-season states (E1, H3) | `/matchday`, `/fixtures`, `/results`, `/schedule`, `/standings`, `/stats`, `/competitions`, `/` | An `EmptyState` per page with an `h1`; "Season 08 has finished · Season 09 starts after the auction"; a primary button to the matching `/seasons/<latest>/…` page, secondary to `/auction`; the home hero leads with the auction and the archive | Each page has an `h1` and two working links. |
| 5.2 | Standings (S1, S2) | standings components | `ResponsiveTable` with form dots, sticky team column, zones as a left border plus legend | At 390: #, crest, team, P, GD, Pts and form visible. |
| 5.3 | Match page (MA1, MA2, MA3) | `/matches/[id]` | Single-line score hero on phones (about 180 px); date line; H2H rows dated and linked on a three-column grid; archive breadcrumb (`/seasons/<s>/results`); Form hidden when empty | Hero is 200 px or less at 390. A date is visible. |
| 5.4 | News (N1, H2, N2) | `/news`, home news, `/news/[slug]` | Pagination at 12 (`?page=`), type and season chips from existing labels, compact list after the first card, image band without the duplicate headline | `/news` is 4,000 px or less at 390. |
| 5.5 | Teams (T1–T4) | `/teams`, `/teams/[slug]` | Tab fade and instant skeleton; History by default in the off-season; history grouped by season with "Show all matches"; empty bio hidden; "Code BLA"; active clubs first with former clubs collapsed | History is 8,000 px or less at 390. |
| 5.6 | Players (P1p, P2p) | `/players`, `/players/[id]` | Default to current squads or top scorers; initials avatars with a `#n` chip; "Filters (n)" sheet on phones; profile tiles Apps or MOTM; "Last club: … (S08)" | First result visible within 200 px of the top at 390. |
| 5.7 | Seasons and results (S3–S6) | `/seasons/*` | Remove the per-card GW; "Page x of y" or gameweek chips; stats without the duplicate column; competition cards with winner and runner-up; one tab row with the season switcher in the title | — |
| 5.8 | Honours, records, rules, search (HR1, HR2, R1, SE1) | those routes | Phone list layouts and captions; crest fallback via `ClubBadge`; rules with h2 sections, sticky Contents pill and back-to-top; search with crest and club | `/rules` heading order is valid. |
| 5.9 | Menu and copy (G5, G6) | `public-nav.tsx`, copy across pages | Grouped drawer (Matches / Tables / The league), one auction entry, "S08 archive" pinned off-season; dates and season labels via `labels.ts`; fix "7 seasons" and the Records "Season 09" copy | — |
| 5.10 | Tap targets and CLS (G2, G3) | all | Whole-row links 44 px; image aspect ratios; skeletons at the final height | Every route has CLS below 0.1 and primary links of 44 px or more (sweep metrics). |

**Phase 5 gate:** the public audit script re-run across all 33 routes at the full matrix, both shells; findings P0 = 0 and P1 = 0.

---

# Phase 6: "More detail" (task level; code steps go in `docs/17-phase-6.md`)

About 2–3 days. New **read** helpers in `src/server/public/*` only (SELECTs on existing tables and views, cached like their neighbours, invalidated by existing tags).

| # | Where | Adds | Read source |
|---|---|---|---|
| 6.1 | Home S08 cards | Crests, final scores, links to finals | `season_awards`, `matches` (final round), `teams` |
| 6.2 | Team overview | Last 5 with form, biggest win, top scorer, finishing-position sparkline, "vs every club" teaser | Team match history (already loaded for History), `player_season_stats`, season standings |
| 6.3 | Match page | Stage path ("Semi-final agg. 2–2 → Final"), each side's league position | `matches.tie_id`/`decider_match_id`, standings view |
| 6.4 | Player profile | Per-competition split, MOTM count, league rank, honours won | `player_competition_stats`, `matches.motm_player_id`, `player_awards`/`season_awards` |
| 6.5 | Manager profile | Club record and trophies during the tenure | Team records, `season_team_snapshots`, honours |
| 6.6 | Competition (archived) | Winner and runner-up header, top scorer and assists, link to the final | `season_awards`, `player_competition_stats` |
| 6.7 | Stats leaderboard | Crest, goals per match, assists, MOTM | `player_season_stats`, `teams`, matches MOTM |
| 6.8 | Records | Links on biggest win and highest-scoring match | match ids already in the query |
| 6.9 | Search | Club and crest for players, crest thumbnails for news | `players.team_id` → `teams` |
| 6.10 | News article | Linked player and club names (exact-name matcher on the client against a cached names index), an S08 stats card | `players`, `teams` |

**Acceptance:** every addition renders in both shells at the matrix; no added route loses static rendering (`○`/`◐` kept in `npm run build` output); TTFB not regressed.

---

# Phase 7: Visual identity (task level; code steps go in `docs/17-phase-7.md`)

About 1–2 days.

| # | Task | Behaviour |
|---|---|---|
| 7.1 | Competition identity | `CompetitionSurface` and the competition logos on competition pages, match cards, fixture headers and `CompetitionBadge` |
| 7.2 | Gold and numerals | Gold only for honours and money (grep audit); Sora tabular figures on all scores, points and stats |
| 7.3 | Crests everywhere | `ClubBadge` in the auction clubs table, bid history, leaders, honours and records |
| 7.4 | One auction look | Finish D5: `auc-*` removed where core tokens fit; `board-grid` and `hatch` become global textures; a "SOLD" stamp with `auc-pulse-ring`, gated by reduced motion |
| 7.5 | Bangla toggle for key labels | Shared `useLang()` on the auction's `vfa-s9-lang` key; Bangla for nav, tab bar, empty states and section headers (client strings only) |

**Phase 7 gate:** final full sweep, both shells; the owner signs off on the visual review at 390, 834, 1440 and 2560 in both shells.

---

## Self-review (done while writing)

- **Spec coverage:**
  - Every P0 and P1 ID in spec §3 maps to a task: C1→0.3; A1, A2→0.1; D1→0.4; G1→0.4; A7→0.2; M1–M6, M8→1.2–1.5; A1p→1.6; A2p→1.8; D3→1.7; A9, A22→1.9; G3 auction→1.10; D2, D4, D6–D9→2.x; R1–R7→2.4, 2.5, 3.x; A3–A13→4.x; E1, S1, MA1, MA2, N1, T1, P1p→5.x; G2, G3 remaining→5.10.
  - P2 items are grouped in 2.x, 4.9–4.11, 5.7–5.9 and 7.x.
  - Spec §4 (two shells)→Phase 3; §5 (responsive)→2.4, 2.6, 2.8, 1.10, 3.16, 5.x; §7 gate→the phase gates.
- **Decisions applied:** bottom tabs with Auction replacing Clubs while open (3.3); offline notice only, no service worker (3.10, constraints).
- **Type consistency:** `leadStatus`/`LeadStatus` (1.1) used in 1.3; `friendlyBidError`, `fill` and new `L` keys (1.2) used in 1.3 and 1.9; `announcement` (1.4); `useOpenAuction` (1.5) reused in 3.3 and 3.12; `DeleteButton` props (0.1) reimplemented on `ConfirmAction` in 2.12 with the same props.
- **Placeholders:** none. The bid-refusal sentences in Task 1.2 are copied from `supabase/migrations/0051_auction_live.sql`.

# 14 · Season 09 live auction — specification

> **Status:** spec only. Nothing here is built yet.
> **Branch:** `dev`. PRs go from `dev` to `main`.
> **Relates to:** the rules explainer at `/auction-rule` (`src/features/auction`), which stays as the
> public rules page, unchanged; player identity (`docs/player-identity.md` §5, §7); roles
> (`docs/02-roles-permissions.md`).

---

## 0 · Summary

A live, in-app auction for Season 09.

- **The admin** builds a player pool, assigns the players clubs keep (retention and direct
  signing), starts the auction and can pause it.
- **Club managers** bid from their phones.
- **Anyone** can watch.

Players come up in a fixed order, and a timer closes each sale. After the admin finishes the
auction and confirms the result, the auction squads become the Season 09 squads.

The live part runs on **Supabase**, not Vercel:
- Bids are database functions, called from the browser.
- Live updates arrive over Supabase Realtime.

So the auction costs almost no Vercel server time. That matters on the Hobby plan, which was
paused once in November 2026 for using more server time than the plan allows.

### Decisions on record

| # | Decision |
|---|---|
| D1 | No fixed date. The admin starts the auction. The 10 November date on `/auction-rule` is text only. |
| D2 | A **new pool** for Season 09. Each person has **one profile**: pool entries link to existing players and never duplicate them. The owner supplies the list; Claude imports it and reports matches, near-matches and new players before anything is written. |
| D3 | Every pool player has one of the app's four positions: **GK, DF, MF, FW**. The goalkeeper rule reads GK from here. |
| D4 | The **admin assigns** retained and directly signed players from the pool before the auction. Managers send their picks outside the app. At most 2 per club, costing 6 CR and 12 CR. |
| D5 | The **admin selects the clubs** taking part, from the clubs already in the system. |
| D6 | **The timer closes each sale automatically.** The admin can pause at any time. |
| D7 | Timer rule: each player gets **T** seconds, set by the admin. A bid with **more than T/2** left resets the timer to **T**; a bid with **T/2 or less** left resets it to **T/2**; the **5th such late bid in a row** resets it to **T** and the count starts again (owner decision 2026-11-15, migration 0055). |
| D8 | Bids: one main **Bid** button adds the **step** (default **0.2 CR**, editable by the admin). Three quick buttons add **+1, +2, +5**. The opening bid is 1.0 CR. |
| D9 | If the timer runs out with no bid, the player is **unsold**. The admin can bring an unsold player back at any time. |
| D10 | Players come up in a **fixed order**. While paused, the admin can bring up any player out of order. The auction then carries on in the fixed order from where it left off. |
| D11 | **Only manager accounts bid**, each for its own club. The owner creates any missing logins beforehand. |
| D12 | The admin can **undo the last sale** only. |
| D13 | **Anyone can watch**, without logging in. |
| D14 | **Finish auction**, then a review screen, then **Confirm**. Only Confirm writes the Season 09 squads. No news is written automatically. |
| D15 | Money is in **decimals**. Prices and budgets are stored as **whole tenths of a CR** and shown with one decimal place, for example 58.6 CR. |
| D16 | On screen for each player: **name**, the **photo** if the profile already has one (no new uploads), and the **Season 08 club**, or *Didn't play last season*. |

---

## 1 · Roles

| Role | Can |
|---|---|
| **Admin** with the new `auction.run` capability (owner and super admins hold it automatically) | Everything in §4.1 to §4.4: set up, start, pause, pick a player out of order, re-queue unsold players, undo the last sale, finish, confirm. |
| **Manager** | Bid for **their own club**, and only while the auction is live and a player is up. Their club is resolved by `current_manager_id()`, as on the dashboard. |
| **Anyone** | Watch the live page. No writes. |

An admin can also **bid on behalf of a club**, for a manager who has dropped out. The bid is
logged as made by that admin, and the public page marks it.

---

## 2 · The rules engine

### 2.1 · The budget rules

These are the same rules as `src/features/auction/lib/auction.ts`, with every amount held as
**integer tenths of a CR**:

| Symbol | Meaning | In tenths |
|---|---|---|
| Total | starting money | 1000 |
| Keep cost | 1st kept player / 2nd kept player | 60 / 120 |
| Reserve per open slot | 1.0 CR | 10 |
| MIN_SQUAD | minimum squad size | 24 |
| **S** | open slots = max(0, 24 − players in the squad, kept players included) | |
| **B** | the club's remaining auction money above its reserve | |

- **Start:** budget = 1000 − keep costs. B = budget − 10 × S.
- **Max bid:** S > 0 → **B + 10**. S = 0 → **B**.
- **On a win at price P:** S > 0 → B = B − (P − 10), S = S − 1. S = 0 → B = B − P.
- There's **no maximum squad size**.

The TypeScript engine and the SQL engine must agree. Both are tested against the same cases
as `auction.test.ts`: 77 / 27, 20 + 15 + 10 → 34 left / 35 max, and every scenario card, in
tenths.

### 2.2 · The goalkeeper rule

- **G** = goalkeepers still needed = max(0, 2 − GKs in the squad, kept players included).
- **When S ≤ G**, the club's remaining reserved slots are **goalkeeper-only**:
  - it may bid on a GK at the normal max bid;
  - it **may not bid on DF, MF or FW**, and its button says *"Your last slots are for
    goalkeepers"*.
- When S > G there's no restriction. Buying an outfield player leaves S − 1 ≥ G, so the rule
  can never become impossible to meet.
- At S = 0 the rule has already forced G = 0, so a squad of 24 always has 2 goalkeepers.

### 2.3 · A valid bid

A manager's bid of amount **A** on the player up for sale is accepted only if **all** of these
hold, checked inside the database under a lock on that sale:

1. The auction is live, not paused, and this player is the one up for sale.
2. The database clock is still before the sale's closing time.
3. The bidder is the manager of a club taking part, or an admin bidding on behalf of one.
4. A is a whole number of tenths.
5. A ≥ 10 (1.0 CR) and A ≥ current bid + step. The quick buttons send current bid + 10 / 20 / 50.
6. A ≤ the club's max bid (§2.1).
7. The goalkeeper rule (§2.2) allows this club to buy this player's position.
8. The club isn't already the highest bidder. A club can't bid against itself.

The step is the main button's increment. Quick buttons always beat it, since +1 ≥ 0.2.

### 2.4 · The timer

- The admin sets **T**, for example 20 seconds, and can change it between players.
- When a player comes up: `ends_at = now + T`.
- On an accepted bid (migration 0055): if `ends_at − now > T/2`, then `ends_at = now + T` and the
  run of late bids is cleared. Otherwise the bid is late: `ends_at = now + T/2` and the run goes up
  by one, except that the **5th late bid in a row** sets `ends_at = now + T` and clears the run.
  The run (`late_bids`) is cleared whenever a player comes up.
- **Pause:** saves the time left and stops the clock. **Resume:** `ends_at = now + time left`.
- **Close:** at `now ≥ ends_at`, the highest bid wins (**sold**). With no bids, the player is
  **unsold**.
- **The database clock is the only clock that counts.** Screens show the countdown corrected
  for their own clock's difference from the server's (§6.3).

---

## 3 · States

### 3.1 · The auction

```
setup ──start──▶ live ⇄ paused ──finish──▶ finished ──confirm──▶ confirmed
                   │                          │
                   └──────── (finish) ────────┘      (finished → back to paused: "reopen", before confirm only)
```

- **setup:** pool, clubs, kept players, order and settings are editable. Nothing can be bid.
- **live / paused:** see §4.2.
- **finished:** bidding has stopped and the review screen is shown. The admin can go back to
  paused to sell more, but only before confirming.
- **confirmed:** the squads are written (§4.4). Read-only for good.

### 3.2 · One player for sale

```
queued ─▶ live ─▶ sold
   ▲        │
   │        └──▶ unsold ──(admin re-queues / picks)──▶ queued
kept (assigned before start, never auctioned)
withdrawn (removed from the pool by the admin before being sold)
```

- **sold** can be undone only while it's the most recent sale (§4.3). It then returns to
  **queued** at the front of the queue.

---

## 4 · Flows

### 4.1 · Setup (admin, before the day)

1. **Create the auction** for Season 09. The Season 09 season row must exist.
2. **Choose the clubs** taking part, from the existing clubs (D5).
3. **Import the pool:**
   - The owner provides the list: name and position, and optionally the Season 08 club.
   - It goes through the existing identity matcher (`docs/player-identity.md` §5, §7.2). Each
     line is classed as:
     - **Matched**: exactly one existing player, who is linked;
     - **Near-match**: one dropdown to choose, or "new person";
     - **New**: a player profile is created.
   - **Nothing is written until the preview is approved.**
   - Claude runs this import and reports the three groups to the owner first (D2).
4. **Order the pool.** By default this is the order the list arrived in. The admin can
   drag to reorder, or shuffle within position groups.
5. **Assign kept players:** up to 2 per club, from the pool (D4).
   - The 1st costs 6.0 and the 2nd 12.0.
   - They leave the queue and count towards the 24, and towards G if they're goalkeepers.
6. **Settings:** timer T, step (0.2), and the pause between sales (default 4 s, so the
   SOLD banner can be seen).
7. **Pre-flight check:** every club has a manager login, every club can still afford the
   minimum squad, and every pool player has a position. **Start** is disabled until it passes.

### 4.2 · Live (the day)

- **Start:** the first queued player goes live and the timer runs.
- **Each sale:**
  1. Managers bid (§2.3).
  2. The timer closes the sale as sold or unsold (§2.4).
  3. After the pause between sales, the **next player in order** comes up automatically,
     unless the auction is paused.
- **Pause:** the timer stops for everyone. While paused the admin can:
  - **pick any player**, queued or unsold, to be next. On Resume that player comes up; after
    the sale, the order continues from where it left off (D10);
  - **re-queue an unsold player** to the end of the order (D9);
  - **undo the last sale** (§4.3);
  - **change T or the step**, applying from the next player;
  - **bid on behalf** of a club whose manager has dropped out (§1).
- **End of queue:** if unsold players remain, the auction pauses and the admin decides.
  They can bring players back individually or re-queue them all, or **Finish**.

### 4.3 · Undo the last sale

- Available only for the **most recent** sale, while paused or between players.
- **It reverses the sale in full:**
  - the club gets back its budget, open slot and goalkeeper count;
  - the player becomes **queued** and is next up.
- It's written as an event. The original bids stay in the log, marked void.
- Only one undo is possible. Earlier sales are final.

### 4.4 · Finish and confirm

1. **Finish auction** stops bidding and opens the **review screen**. For each club it shows
   the squad (kept players marked), squad size, number of GKs and money left, with warnings for:
   - **below 24** players;
   - **fewer than 2 GK**;
   - **players still unsold** in the pool.
2. The admin can **go back** (paused) to sell more, or **Confirm**.
3. **Confirm** asks for a typed phrase, the same pattern as closing a season. Warnings must be
   ticked as acknowledged. Then, in one transaction:
   - each sold and kept player gets a **Season 09 `roster_memberships` row** for their club,
     with their pool position, and `players.team_id` is set;
   - the auction becomes **confirmed**, and an audit row records the counts;
   - the same squad-writing code as the admin squad tools is used, so the
     history (`docs/player-identity.md` §2) is unchanged.
4. **No news article** is generated (D14).

### 4.5 · A manager's flow

1. Logs in, opens **Auction**, and sees their own club's panel:
   - money left, max bid, squad n/24, GK count;
   - the goalkeeper notice when it applies.
2. Sees the player up for sale: photo, name, position, Season 08 club, current bid and
   leading club, and the countdown.
3. Taps **Bid (+0.2)** or **+1 / +2 / +5**. The button shows the exact amount it will bid.
   - A disabled button says why: *above your max (58.6)*, *your last slots are for
     goalkeepers*, *you are the highest bidder*, *paused*.
4. When outbid, the panel flashes and shows the new amount. When it wins, the squad and
   budget update straight away.

### 4.6 · A viewer's flow

`/auction` shows:
- the player up for sale (photo, name, position, Season 08 club), the current bid, the leading
  club and a large countdown;
- a SOLD or UNSOLD banner between players;
- the latest bids;
- a table of all clubs: money left, max bid, squad n/24, GKs.

It works on a phone and on a projector. It's read-only and needs no login.

---

## 5 · Data model

All new tables are prefixed `auction_`. Bids and events are **append-only**: an undo is a new
event, not an edit.

| Table | Columns (main) |
|---|---|
| `auctions` | id, season_id, status (§3.1), timer_seconds, step_tenths (default 2), gap_seconds, current_lot_id, cursor (position in the fixed order), paused_remaining_ms, started_at, finished_at, confirmed_at, created_by |
| `auction_clubs` | auction_id, team_id, start_budget_tenths (1000 / 940 / 820), **unique (auction_id, team_id)** |
| `auction_lots` | id, auction_id, player_id → `players`, position (GK/DF/MF/FW), prev_club_name (Season 08 club or null), order_no, status (§3.2), kept_by_team_id + keep_rank (1 or 2) when kept, live_started_at, ends_at, top_bid_tenths, top_team_id, sold_team_id, sold_price_tenths, sold_at, **unique (auction_id, player_id)**, so a player can be in the pool only once |
| `auction_bids` | id, lot_id, team_id, amount_tenths, placed_by (profile), on_behalf (bool), placed_at (database clock), void (true after undo) |
| `auction_events` | id, auction_id, kind (start, pause, resume, pick, requeue, sold, unsold, undo, settings, finish, reopen, confirm), lot_id, team_id, payload jsonb, actor, at |

A club's live state (B, S, G, max bid) is **calculated from the lots and the kept rows**,
never stored in a way that could drift. A view, `auction_club_state`, gives every screen the
same numbers.

**Access rules (RLS):**
- **Reads:** anyone can read `auctions`, `auction_clubs`, `auction_lots`, non-void bids and
  events, because the public page needs them.
- **Writes:** none directly. All writes go through security-definer functions (§6.1), which
  check the caller.

---

## 6 · Server logic

### 6.1 · Database functions (RPC)

| Function | Who | What |
|---|---|---|
| `auction_place_bid(lot, amount_tenths, team default null)` | manager; admin with a team id to bid on a club's behalf | Locks the sale (`select … for update`), checks §2.3, adds the bid, updates the top bid and `ends_at` (§2.4). Returns the new state, or a plain-language reason. |
| `auction_close_lot(lot)` | anyone | **Idempotent.** Does nothing before `ends_at` or once the sale is closed. Otherwise marks it sold or unsold, records the event, and brings up the next player after the pause unless paused. |
| `auction_start`, `auction_pause`, `auction_resume`, `auction_pick(lot)`, `auction_requeue(lot)`, `auction_undo_last`, `auction_set(settings)`, `auction_finish`, `auction_reopen`, `auction_confirm(phrase)` | admin (`auction.run`) | As in §4. Each one writes an event and an audit row. |
| `auction_setup_*` (clubs, lots, kept players, order) | admin | Only allowed in **setup**. |

### 6.2 · Who closes a sale when the timer ends

There's no server process running the clock:

- **Every open screen** calls `auction_close_lot` when its countdown reaches zero, and again
  a second later as a safety net. The function is idempotent, so one call wins and the rest
  do nothing.
- **Backstop:** if the project's `pg_cron` supports sub-minute schedules, a job sweeps
  overdue sales every few seconds. If it doesn't, the admin desk's own calls are enough. The
  admin desk is always open during an auction.
- A bid arriving at the same moment as the close is serialised by the same row lock. The
  database clock decides which came first.

### 6.3 · Live updates

- The auction tables are added to the Supabase Realtime publication. Screens subscribe to row
  changes for the current auction.
- **After a reconnect, a screen reloads its full state** before applying new changes. A
  dropped phone therefore never shows stale numbers.
- **Clock correction:** each screen measures its clock's difference from the database's once
  on load, using `now()` from a lightweight RPC, and again every minute, so every countdown
  matches the server's.

### 6.4 · Vercel usage

- The pages are static shells with client components.
- **All reads and writes go from the browser straight to Supabase.**
- Vercel serves no API calls during the auction, so its server time stays near zero.

---

## 7 · Screens

| Route | For | Content |
|---|---|---|
| `/auction` | everyone | the live view (§4.6), in English and বাংলা, reusing the explainer's language toggle |
| `/dashboard/auction` | managers | the bid panel (§4.5), phone-first, in English and বাংলা |
| `/admin/auction` | admins | **Setup** tabs (clubs, pool import, order, kept players, settings, pre-flight); the **Live desk** (player up for sale, queue, unsold list, Pause/Resume/Pick/Re-queue/Undo, bid on behalf, event log); **Review and Confirm** |

- Navigation: an **Auction** entry in the **More** menu and the phone menu while an auction
  exists, using the same on/off switch as the `/auction-rule` promo.
- A button on the homepage banner is live only while the auction is.

---

## 8 · Quality

- **Correctness:**
  - the TypeScript and SQL engines are tested against the same cases (§2.1), plus the
    goalkeeper rule and timer cases;
  - the SQL functions are tested in the PGlite harness (`test/db`). That includes two bids at
    the same moment: exactly one wins, and the loser gets "outbid";
  - an undo restores a club to its exact prior state.
- **Load:** Supabase's free plan allows **200 concurrent Realtime connections**. 12 managers,
  the admin and up to ~185 viewers fit.
  - **If more viewers are expected,** the public page falls back to refreshing every few
    seconds from a cached read, or use Supabase Pro for that month.
- **Rehearsal:** a test auction on a test season with real managers on real phones, before the
  real day. The test data is deleted afterwards. It never touches Season 08 or real squads.
- **Accessibility:** buttons at least 44 px, countdown and outbid announced to screen readers,
  reduced-motion respected.
- **Safety:**
  - nothing writes squads until Confirm;
  - Season 08 and all other existing data are never changed by the auction;
  - the pool import only adds new players or links to existing ones.

---

## 9 · Edge cases

| Case | Behaviour |
|---|---|
| A manager loses connection mid-sale | The sale carries on. On reconnect they see the current state. The admin can pause, or bid on their behalf. |
| The admin loses connection | Managers' screens still close sales (§6.2). The auction keeps running until the admin pauses it. |
| Two clubs bid the same amount at once | The first saved is the top bid. The second fails with *"outbid: 12.4 by Star Vipers CF"*. |
| A bid with T/2 or less left | The timer resets to T/2; the 5th in a row resets it to T (§2.4). |
| A club can't afford even 1.0 | Can't happen while S > 0: the reserve guarantees 1.0 per open slot. At S = 0 its max bid may be 0, and its buttons are disabled. |
| The goalkeeper rule blocks a club | The button says why. The club can still bid on goalkeepers. |
| A player both kept and in the queue | Impossible: a kept player's status is `kept`, and the pool holds each player once. |
| The same person twice in the pool | Blocked by `unique (auction_id, player_id)` and by the identity matcher at import. |
| Undo after the next player received bids | Not allowed. Undo is only available between players or while paused, before the next player gets a bid. |
| Confirm with warnings | Allowed only after each warning is ticked. Squads can still be adjusted afterwards with the normal squad tools. |

---

## 10 · Build plan and estimate

| Phase | Work | Build time (Claude) |
|---|---|---|
| 1 | Schema, RLS, the `auction_club_state` view, the SQL engine and §2 rules, all RPCs; PGlite tests including concurrency | 2–3 h |
| 2 | Admin setup: clubs, pool import through the identity matcher with preview, order, kept players, settings, pre-flight | ~2 h |
| 3 | Live desk: controls, pick, re-queue, undo, bid on behalf, event log | 1.5–2 h |
| 4 | Manager bid panel and public live page, Realtime, clock correction, EN/বাংলা | 2–3 h |
| 5 | Finish, review and confirm into Season 09 squads | ~1 h |
| 6 | Full review, plus fixes from it and from the test auction | 2–3 h |
| | **Total** | **about 11–14 hours of build time** |

**In calendar time, that's about 2–3 days.** What sets the pace isn't the coding:
- **Merges:** Claude can't merge to `main`, so each PR waits for the owner.
- **The live database:** the new tables are applied to the single production database. It's
  additive only, with the existing data fingerprinted before and after.
- **The test auction:** it needs the managers on real phones, at a time the owner arranges.

Each phase is a PR from `dev` to `main` behind the promo switch, so nothing is visible to the
public until it's switched on.

**Not part of the build,** needed before the auction:
- the pool list;
- the list of clubs taking part;
- a manager login for every club.

The import itself takes about an hour once the list arrives, including the duplicate report.

---

## 11 · Still to come from the owner

1. **The player pool:** name and position, plus the Season 08 club where it isn't obvious.
2. **The clubs taking part.**
3. **Manager logins** for every club taking part.
4. **When to rehearse:** a date for the test auction with the managers.

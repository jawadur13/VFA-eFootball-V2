# VFA Platform — Product Requirements

> Part of the VFA project blueprint. See [00-overview.md](./00-overview.md) for the index.

## 1. Vision

The Virtual Football Association (VFA) website is the **central platform** for a
competitive eFootball organization. It serves three audiences from one product:

- **Public visitors** — browse all competition information without an account.
- **Managers** — logged-in team owners with a private dashboard.
- **Admins** — operators who control all competition data.

## 2. Core Domain Model (locked decisions)

| Concept | Definition |
|---|---|
| **Team / Club** | A competing club. Has exactly **one Manager** and a **roster of in-game players**. |
| **Manager** | A real human who owns/represents one team. **Admin-provisioned account.** Owns exactly one team. |
| **Player** | An **in-game footballer** (data record, e.g. a player on the roster). **Not a user, never logs in.** |
| **Competition** | One of four fixed VFA competitions (VPL, VCL, VCC, VSS). |
| **Season** | **Single active season only.** No multi-season support — competition data resets when a season ends. Teams/players/managers **persist** across the reset. |
| **Match** | A single fixture between two teams. Supports score, extra time, penalties, and **two-legged (aggregate) ties** (away-goals rule configurable). |
| **Competition Week** | A unified weekly bucket with a start date and deadline; admin assigns matches from any competition to it. |

### Key scope constraints
- **Stats = match results + player goals/assists only.** No cards, clean sheets, ratings, or other advanced player-event stats in scope.
- **Leaderboards** in scope: top scorers, top assisters, and goal involvement (`goals + assists`), derived from player goal/assist data. These must be available **per competition** and as one **combined all-competitions leaderboard** with filtering.
- **No multi-season / historical archive.** One live season; reset on completion.
- Player stats reset with the competition/season data when the season is reset.
- **Season reset preserves** teams, players, and managers; only competition-scoped data is cleared. Rosters can be **added/edited/deleted at the start of a new season**.
- Before or during season reset, admins can **download/export the ending season's data** as a backup.
- **No trophy/champion record** in the platform for now (kept separately by the admin, added later).
- **Managers are admin-created.** No public signup.

## 3. The Four Competitions

Reference specs: [references/tournaments/](./references/tournaments/00-index.md) — one file per competition.

### 3.1 VFA Premier League (VPL)
- **Format:** Double round-robin (each club plays every other twice, home & away).
- **Teams:** Configurable (typically 10–20).
- **Automation:** System **auto-generates rounds** — balanced home/away, one match per club per round, BYE if odd team count.
- **Table tie-breakers (in order):** Points → Goal Difference → Goals Scored → Head-to-Head → additional admin-defined tie-breakers.
- **Outcome:** Final standings determine the League Champion.

### 3.2 VFA Champions League (VCL)
Admin selects **one of two formats** when creating the competition:
- **Option 1 — Swiss League + Knockout:** Admin **manually defines all league-stage matchups** (system does NOT generate them). System records results, updates a single Swiss table, applies tie-breakers. Knockout stage is a **fully admin-controlled bracket**.
- **Option 2 — Groups + Knockout:** Admin creates groups manually (name, size, member clubs). System **auto-generates group-stage fixtures** and rounds, updates per-group standings. Knockout stage is a **fully admin-controlled bracket**.

### 3.3 VFA Crown Cup (VCC)
- **Format:** Single-elimination knockout.
- **Automation:** None. Admin has **complete control** — selects teams, creates any rounds, places teams, defines every matchup. System displays the bracket, records results, advances winners.

### 3.4 VFA Super Shield (VSS)
- **Format:** Knockout curtain-raiser (traditionally 4 clubs, configurable).
- **Automation:** None. Fully admin-controlled bracket, same as VCC. System stores competition history for the current season.

> **Automation summary:** Only two auto-generators exist — **round-robin** (VPL) and **group-stage round-robin** (VCL Option 2). All Swiss and knockout structures are **admin-authored**.

## 4. Feature Inventory

### 4.1 Public (no account)
- Homepage (hero, latest news, upcoming fixtures, recent results, standings snapshot)
- News & announcements (list + article)
- Competitions overview + per-competition pages (VPL, VCL, VCC, VSS)
- Match schedule / fixtures
- Results
- League & group standings, knockout brackets
- Team profiles (info + roster + fixtures/results)
- Player profiles (in-game footballers)
- Manager profiles
- Statistics (team/competition level + player goals/assists leaderboards, both per competition and combined)
- Rules & regulations
- **Weekly schedule** — unified competition-week view (name, dates, deadline, assigned matches + status) across all competitions

### 4.2 Manager (authenticated)
- Log in / log out
- Private team dashboard (own team only)
- Edit **bio/branding only** — team bio, socials, logo. (No roster or competition editing in MVP.)
- View squad / roster status (read-only)
- *(Phase 2)* Transfer features — requirements TBD

### 4.3 Admin (authenticated)
- Manage the four competitions (create, configure format, set participants, close/reset)
- Manage teams, players (rosters), managers (accounts)
- Generate VPL rounds; generate VCL group fixtures; build brackets manually
- Enter & edit match results (score, ET, penalties, aggregate legs; away-goals rule configurable)
- Standings auto-recompute from results; configure tie-breakers
- Enter player goals and assists for played matches; system calculates top scorers, top assisters, and goal involvement
- **Weekly Deadline Management** — create competition weeks (start date + deadline), assign/reassign matches from any competition to a week, update deadlines, mark a week completed
- Publish & manage news
- Reset the season (clears competition data; preserves teams/players/managers), **export/download the ending season's data first**, and edit rosters at season start
- Full control over all competition-related data

## 5. User Stories (MVP)

### Public
- As a visitor, I can view the current standings for each competition so I know who is winning.
- As a visitor, I can see upcoming fixtures and past results.
- As a visitor, I can open a team profile to see its manager, roster, and matches.
- As a visitor, I can read news/announcements.
- As a visitor, I can view the knockout bracket for VCC/VSS/VCL.
- As a visitor, I can view the weekly schedule and each week's deadline and matches.
- As a visitor, I can view top scorers, top assisters, and goal involvement leaderboards for a competition.
- As a visitor, I can switch to an overall combined leaderboard across all competitions and filter it.

### Manager
- As a manager, I can log in with credentials given by an admin.
- As a manager, I can view my team's private dashboard.
- As a manager, I can edit my team's bio, social links, and logo.
- As a manager, I can view my squad (read-only).
- As a manager, I **cannot** see or edit any other team's private data.

### Admin
- As an admin, I can create a competition and choose its format.
- As an admin, I can assign participating teams to a competition.
- As an admin, I can auto-generate VPL rounds.
- As an admin, I can define VCL groups and auto-generate their fixtures.
- As an admin, I can manually build a knockout bracket and place teams.
- As an admin, I can enter/edit a match result and see standings update automatically.
- As an admin, I can record which players scored goals and made assists in a match.
- As an admin, I can create a manager account and link it to a team.
- As an admin, I can create competition weeks with a start date and deadline, and assign matches from any competition to a week.
- As an admin, I can reassign a match to a different week and mark a week completed.
- As an admin, I can publish news.
- As an admin, I can export the ending season's data before reset, then reset the season (teams/players/managers persist), and add/edit/delete rosters at the start of a new season.

## 6. Out of Scope (MVP)
- Player-level statistics beyond **goals and assists** (cards, clean sheets, ratings, awards, etc.)
- Multi-season support, promotion/relegation, historical archives
- Automatic cross-competition qualification (admin selects participants manually)
- Transfer system (Phase 2)
- Community features, comments, notifications
- Public user accounts / fan registration

## 7. Non-Functional Requirements
- **SEO:** Public pages server-rendered and indexable.
- **Performance:** Public content cached; fast first load.
- **Security:** Role-based access enforced at app + database (RLS) layers.
- **Responsive:** Mobile-first; usable on phone and desktop.
- **Data integrity:** Standings derived from results, never hand-edited.

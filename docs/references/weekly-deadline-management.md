# Weekly Deadline Management

> The VFA's own rules, not a description of the software. See
> [the folder README](./README.md) for how these relate to what was built.

## Overview

The system should support a **Weekly Deadline** feature to help organize matches across all VFA competitions.

Each tournament consists of multiple rounds (League Matchdays, Group Matchdays, Knockout Rounds, etc.), and administrators can assign matches to a specific **competition week**.

## Admin Features

The administrator can:
- Create a new competition week (e.g., Week 1, Week 2, Week 3).
- Set a start date and deadline for the week.
- Assign one or multiple matches from any tournament round to that week — either one match at a time from a match's page, or an entire round at once from the competition's Fixtures tab.
- Edit or change the assigned week of any match at any time.
- Update the week's deadline if necessary.
- Mark a week as completed once all scheduled matches are finished.

## System Behavior

For each competition week, the system should display:
- Week name/number.
- Start date.
- Deadline.
- All assigned matches.
- Match status (Not Played, Completed, Postponed, etc.).

A single competition week may contain matches from **different tournaments** (VPL, VCL, VCC, and VSS), allowing administrators to manage the season using one unified weekly schedule.

---

## As built

The feature shipped as specified, under the name the league actually uses:
a competition week is a **Gameweek**.

| Rule here | As built |
|---|---|
| Create a week with a start date and deadline | `gameweeks`, season-scoped, numbered and unique per season |
| Assign matches from any tournament | `matches.gameweek_id` — one Gameweek genuinely spans VPL, VCL, VCC and VSS |
| Assign one match, or a whole round at once | Both: from a match page, and from the competition's Fixtures tab |
| Change a match's week at any time | Yes, and it needs the `gameweeks.manage` capability specifically |
| Edit the deadline | Yes |
| Mark a week completed | `gameweeks.status = 'completed'` |
| Show name, dates, matches and status | `/schedule` publicly, `/admin/gameweeks` for admins |

Two things the original wording left open, settled by decision:

- **Exactly one Gameweek is "current"** (D26/D32), and an admin says which. It is
  never derived from today's date, because a league does not stop being in
  Gameweek 4 because the calendar moved on.
- **A deadline is informational** (D6). A result submitted after it is still
  recorded; the admins may mark a match postponed at their discretion. The
  system does not lock anything at the deadline.

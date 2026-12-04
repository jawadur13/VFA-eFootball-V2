# Priority time, 4 Dec 2026

Priority time is the last minutes before a Gameweek deadline, 25 for now. A match that has not been played by then is decided by it. The owner set the rule.

## The rule
With a deadline of 23:59 and 25 minutes, priority time is 23:34 to 23:59.

| Match not played when priority time begins | Result |
|---|---|
| Both managers active | They play it. It must start before the deadline, and may finish after it |
| One manager active | 3–0 to the active manager |
| Neither active | 0–0. In a knockout match the admins decide |
| Both active, but the match never started | The admins decide |

A manager is active by posting in the official group during priority time, mentioning the opponent, and being ready to play. Earlier messages do not count.

The deadline is therefore the latest time to **start** a match. The rulebook says the same in 10.8, "Priority Time".

Three older rules did not fit and were changed on 5 Dec, at the owner's request:
- **Final Day Scheduling** is gone. It asked for an exact time to be agreed the day before, which a match played in priority time does not have.
- **Failure to Appear:** missing an agreed time no longer decides a result. The match stays open until the deadline, and then priority time decides.
- **Inactive Managers:** the lines about earlier efforts to arrange the match are gone, since only activity in priority time counts.

## On the site
- **Nothing is enforced.** The site shows the time and enters no result, as with the deadline itself (D6). An admin enters forfeits by hand.
- **Countdown** (home, Matchday): shows the priority time under the numbers. When it begins, the countdown turns amber and says what a manager with an unplayed match has to do. It switches by itself, without a reload.
- **Gameweek lists** (`/schedule`, `/admin/gameweeks`): each deadline says when its priority time begins.
- **Chatbot:** its data has the current Gameweek's deadline and priority time.

## Changing the length
Admin → Gameweeks → "Priority time" → Edit. One number covers every Gameweek of the season, from 0 (off) to 240 minutes. It needs the "Create & export seasons" permission (`season.manage`), because the number is a column of the season: `seasons.priority_minutes` (migration 0058). The change is in the audit log.

A new season starts at 25.

## Code
`src/lib/priority-time.ts` has the times and the phases. `DeadlineCountdown` shows them, and `test/db/priority-time.db.test.ts` checks the column and who may change it.

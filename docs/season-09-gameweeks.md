# Season 09: fixtures in Gameweeks 1 to 9, 2 Dec 2026

The VPL first leg (55), the VCL league phase (33) and the Crown Cup's Round 1 (3) are spread over Gameweeks 1 to 9. The owner set the rules and approved the list before it went into the database.

## Rules
- Every club plays in every Gameweek, and never more than two matches.
- A club has at most one VCL match in a Gameweek, and never a VCL and a VCC match in the same one.
- Two clubs do not meet twice in the same Gameweek. The plan also keeps them from meeting in two Gameweeks in a row.
- Home and away stay balanced: a club with two matches has one at home and one away.
- Clubs stay level on matches played. From Gameweek 2 on, no club is more than one ahead of another at the end of a Gameweek, in the VPL or in the VCL.

## Result
| Gameweek | Dates | VPL | VCL | VCC | VSS | Total |
|---|---|---|---|---|---|---|
| 1 | 1–4 Dec | 9 | | | 1 | 10 |
| 2 | 5–8 Dec | 6 | 4 | | | 10 |
| 3 | 9–12 Dec | 4 | 5 | | | 9 |
| 4 | 13–16 Dec | 6 | 4 | | | 10 |
| 5 | 17–20 Dec | 6 | 5 | | | 11 |
| 6 | 21–24 Dec | 6 | 5 | | | 11 |
| 7 | 25–28 Dec | 5 | 5 | | | 10 |
| 8 | 29 Dec–1 Jan | 7 | | 3 | | 10 |
| 9 | 2–5 Jan | 6 | 5 | | | 11 |

- **Gameweek 1** was already under way and did not change.
- **Two exceptions in Gameweek 2:** Wretchedly Terrible FC plays twice at home and The Destroyers FC twice away. Gameweek 1 gave them two away and two home matches, so this evens them out.
- **The Crown Cup's Round 1 is in Gameweek 8** because the Quarter-finals cannot fit before Gameweek 10. An earlier Round 1 would only make its winners wait.
- **VPL rounds are mixed.** A match keeps its round number, so one Gameweek holds matches of several rounds.

## Moving a match
Check the rules above for both clubs in both Gameweeks. Most clubs already have two matches in every Gameweek, so moving one match usually means swapping it with another.

## Not scheduled yet
The VPL second leg (Rounds 12 to 22), the VCL knockout matches (not created yet), and the Crown Cup from the Quarter-finals.

A script set the Gameweeks in one transaction, after a dry run in `begin … rollback`. It is in the audit log, one entry per Gameweek.

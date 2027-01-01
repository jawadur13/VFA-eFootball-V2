# VCC Season 09: the Crown Cup bracket, 2 Dec 2026

The Crown Cup has no draw. Rulebook 4.6 fixes the seeding and the bracket, so the line-up follows from the Season 08 VPL table. At the owner's request it was set up in the database on 2 Dec 2026, and the site explains it step by step at `/competitions/vfa-crown-cup/bracket`.

Unlike the Champions League draw ([vcl-season-09-draw.md](vcl-season-09-draw.md)), nothing here is kept behind the scenes: the rulebook publishes the seeding.

## Seeding
Clubs are seeded by the Season 08 VPL final table. Clubs that are not in Season 09 are skipped, and a club that was not in that table goes last.

| Seed | Club | Season 08 |
|---|---|---|
| 1 | Blaze Dominion FC | 1st |
| 2 | NR Elite | 2nd |
| 3 | Astral Warriors | 3rd |
| 4 | Invincible Gunners | 5th |
| 5 | FC Vengeance | 6th |
| 6 | Mystic Spyder | 7th |
| 7 | Scarlet Shield XI | 8th |
| 8 | Wretchedly Terrible FC | 9th |
| 9 | Beast Era FC | 10th |
| 10 | The Destroyers FC | 12th |
| 11 | RAVENIX | not in it |

## Bracket
| Round | Match | Home | Away |
|---|---|---|---|
| Round 1 | R1-1 | Mystic Spyder (6) | RAVENIX (11) |
| | R1-2 | Scarlet Shield XI (7) | The Destroyers FC (10) |
| | R1-3 | Wretchedly Terrible FC (8) | Beast Era FC (9) |
| Quarter-finals | QF1 | Blaze Dominion FC (1) | winner of R1-3 |
| | QF2 | NR Elite (2) | winner of R1-2 |
| | QF3 | Astral Warriors (3) | winner of R1-1 |
| | QF4 | Invincible Gunners (4) | FC Vengeance (5) |
| Semi-finals | SF1 | winner of QF1 | winner of QF4 |
| | SF2 | winner of QF2 | winner of QF3 |
| Final | Final | winner of SF1 | winner of SF2 |

Every tie is one match. A match that is level at full time goes to extra time, then penalties.

## Home club in the Semi-finals and the Final
The higher seed is at home (4.6.5). Up to the Quarter-finals the home side is always the higher seed. After that it depends on the results, but the bracket sends each winner to a fixed side. **When both clubs of SF1, SF2 or the Final are known, compare their seeds, and swap home and away if the lower seed is at home.** For example, if seed 8 wins QF1 and seed 4 wins QF4, seed 4 must be the home club of SF1.

To swap, change the match's two clubs and the `next_slot` of the two matches that feed it. If only the clubs change, correcting an earlier result later puts a club on the wrong side.

## Database
A script made the setup in one transaction, after a dry run in `begin … rollback`. It is in the audit log.
- The 11 clubs were added to the VCC, with their seeds in `competition_teams.seed`.
- A "Knockout" stage was added with four rounds: Round 1, Quarter Final, Semi Final and Final.
- The 10 matches were added and wired to each other (`next_match_id`, `next_slot`), so a winner moves on by itself. The dry run proved this with a test result.
- Round 1 is in Gameweek 8 ([season-09-gameweeks.md](season-09-gameweeks.md)). The Quarter-finals are in Gameweek 12, the Semi-finals in Gameweek 15 and the Final in Gameweek 18. Until both clubs of a tie are known, the site shows who can still arrive ("Winner of QF1").
- The competition went from draft to active.

## The page
- **Walk-through:** it plays like the VCL replay, with the same controls (`ReplayPlayer`). It goes through the seeding, the byes, and then each round tie by tie, with the reason for each step. On a phone it shows one round at a time, and the whole bracket at the end.
- **How it works:** the same process in words, in six points.
- **Every club's road to the Final:** who each club can meet in each round, and whether it would be home or away.
- **Links:** the Crown Cup page, the home page, the menus and the app's More screen.

The code is in `src/features/bracket`. `record.ts` reads the seeding from `data/season-09-vcc.json`, and `structure.ts` holds the bracket from rulebook 4.6.4. `structure.test.ts` checks both against the rulebook. The page does not change as matches are played; results show on the Crown Cup page.

The bracket tab on every cup's page now has one column per round. Before, all the rounds of a cup stood in one column.

# Season 09: fixtures by Gameweek

Gameweeks 1 to 9 were set on 2 Dec 2026, and Gameweeks 10 to 19 on 1 Jan 2027. The VPL first leg (55), the VCL league phase (33) and the Crown Cup's Round 1 (3) are spread over Gameweeks 1 to 9. The owner set the rules and approved the list before it went into the database.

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

## Second half: Gameweeks 10 to 19, 1 Jan 2027
The Mid-Season Transfer Window is 6–9 January 2027. Gameweek 10 starts the day after it closes. If the window moves, the dates of Gameweeks 10 to 19 move with it; the matches in them do not change.

| Gameweek | Dates | VPL | Cup matches |
|---|---|---|---|
| 10 | 10–13 Jan | 6 | VCL Playoff, leg 1 |
| 11 | 14–17 Jan | 6 | VCL Playoff, leg 2 |
| 12 | 18–21 Jan | 5 | VCC Quarter-finals (4) |
| 13 | 22–25 Jan | 6 | VCL Quarter-finals, leg 1 |
| 14 | 26–29 Jan | 6 | VCL Quarter-finals, leg 2 |
| 15 | 30 Jan–2 Feb | 5 | VCC Semi-finals (2) |
| 16 | 3–6 Feb | 5 | VCL Semi-finals, leg 1 |
| 17 | 7–10 Feb | 5 | VCL Semi-finals, leg 2 |
| 18 | 11–14 Feb | 5 | VCC Final |
| 19 | 15–18 Feb | 6 | VCL Final and Third Place Playoff |

| Gameweek | VPL matches (home club first) |
|---|---|
| 10 | Mystic–Invincible, Wretchedly–Blaze, Beast Era–Vengeance, Scarlet–Destroyers, NR Elite–RAVENIX, Astral–Mystic |
| 11 | Beast Era–NR Elite, Mystic–Scarlet, RAVENIX–Wretchedly, NR Elite–Astral, Invincible–Vengeance, Blaze–Destroyers |
| 12 | Scarlet–Invincible, Blaze–RAVENIX, Astral–Beast Era, Vengeance–Mystic, Destroyers–Wretchedly |
| 13 | Astral–Vengeance, Invincible–Destroyers, Scarlet–Blaze, Wretchedly–Mystic, RAVENIX–Beast Era, Vengeance–NR Elite |
| 14 | RAVENIX–Destroyers, Beast Era–Scarlet, Mystic–NR Elite, Destroyers–Astral, Wretchedly–Vengeance, Blaze–Invincible |
| 15 | Beast Era–Blaze, Vengeance–Scarlet, Astral–Wretchedly, Mystic–RAVENIX, NR Elite–Invincible |
| 16 | NR Elite–Wretchedly, Destroyers–Vengeance, Scarlet–RAVENIX, Blaze–Astral, Invincible–Beast Era |
| 17 | Destroyers–Mystic, Wretchedly–Beast Era, Blaze–NR Elite, RAVENIX–Invincible, Astral–Scarlet |
| 18 | Vengeance–Blaze, RAVENIX–Astral, Scarlet–NR Elite, Beast Era–Mystic, Invincible–Wretchedly |
| 19 | Invincible–Astral, Destroyers–Beast Era, Wretchedly–Scarlet, NR Elite–Destroyers, Vengeance–RAVENIX, Mystic–Blaze |

- **Why ten Gameweeks:** a club that goes from the VCL Playoff Round to all three finals plays 20 matches, and no club plays more than two in a Gameweek.
- **The first-half rules hold whoever qualifies.** The plan was checked against 20,000 random cup outcomes: nobody gets a third match, and no club is ever more than one VPL match ahead of another. A club's two VPL matches against the same opponent are at least five Gameweeks apart.
- **A Gameweek without a match** is possible for The Destroyers FC in Gameweeks 15 and 18 (if they are out of the Crown Cup) and for Mystic Spyder in Gameweek 16 (if they miss the VCL Semi-finals). With eleven clubs, the VPL alone cannot give everyone a match.
- **A cup tie can repeat a VPL match of the same Gameweek.** When the cup pairings are known, check this, and swap that VPL match with another one.
- **Crown Cup ties without both clubs** already have their Gameweek. The site shows who can still arrive, such as "Mystic Spyder / RAVENIX" or "Winner of QF1" (`src/lib/slot-source.ts`), and the club itself once it is known. It reads `next_match_id`, `next_slot` and `bracket_slot`, so **every knockout match needs all three**. The VCL Third Place Playoff has no link in the database: it shows the losers of the matches named SF1 and SF2 when its round is called "Third Place Playoff".

## Not scheduled yet
The VCL knockout matches. They are created after Gameweek 9 from the final League Phase table: 5th v 8th and 6th v 7th in the Playoff Round (rulebook 7.1), two legs each, with the higher club at home in the second leg.

A script set each half in one transaction, after a dry run in `begin … rollback`. It is in the audit log, one entry per Gameweek.

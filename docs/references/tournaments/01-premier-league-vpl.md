# VFA Premier League (VPL)

> Source reference for the VFA blueprint. See [../../00-overview.md](../../00-overview.md).

## Overview

The VFA Premier League (VPL) is the primary domestic league competition and determines the league champion.

## Participants
- All registered VPL clubs.
- Number of clubs may change between seasons (typically 10 to 20).
- The system should support a **configurable number of teams**.

## Competition Format
- **Double Round Robin.**
- Every club plays every other club twice.
- One Home match.
- One Away match.

**Example:** 12 teams → each club plays 22 matches.

## League Table
Rankings are determined by (in order):
1. Points
2. Goal Difference
3. Goals Scored
4. Head-to-Head Record
5. Additional tie-breakers if required by administrators

## Round Generation
The system should **automatically generate Rounds**.

Requirements:
- Balanced Home/Away schedule.
- Every club plays only one match per round.
- If the number of teams is odd, one club receives a **BYE**.

## Final Outcome
The final league standings determine:
- League Champion

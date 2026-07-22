# VFA Super Shield (VSS)

> Source reference for the VFA blueprint. See [../../00-overview.md](../../00-overview.md).

## Overview

The VFA Super Shield (VSS) is VFA's official season-opening competition.

It is typically played before the start of a new season, although the administrator may schedule it at any time.

## Participants
- The participating clubs are determined by the **administrator**.
- While the competition is traditionally contested by four clubs, the system should allow the administrator to configure the participants as needed.

## Competition Format

The VFA Super Shield is managed entirely by the administrator, who has full control to:
- Select participating clubs.
- Define the tournament structure.
- Create knockout rounds.
- Place teams anywhere in the bracket.
- Decide every matchup.
- Customize the tournament path.

The system will:
- Display the tournament bracket.
- Record match results.
- Advance winners according to the configured bracket.
- Store the competition history (for the current season).

## Notes
- Ties may be single-leg or **two-legged** (aggregate), configurable per competition.
- Away-goals rule for two-legged ties is **configurable** via `competitions.config`.

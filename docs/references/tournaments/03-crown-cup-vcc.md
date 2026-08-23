# VFA Crown Cup (VCC)

> The VFA's own rules, not a description of the software. See
> [the folder README](../README.md) for how these relate to what was built.

## Overview

The VFA Crown Cup (VCC) is VFA's domestic knockout competition, where clubs compete in a single-elimination tournament.

## Participants
- Participating clubs are **selected by the administrator**.
- The number of participating teams is fully configurable.

## Competition Format

The tournament follows a **knockout format**. The administrator has **complete control** over the entire bracket.

The administrator can:
- Select participating teams.
- Decide the tournament structure.
- Create any knockout round (Preliminary Round, Round of 16, Quarter-finals, Semi-finals, Final, etc.).
- Place teams anywhere in the bracket.
- Define every matchup.
- Customize the tournament path as required.

The system will:
- Display the knockout bracket.
- Record match results.
- Advance winners according to the configured bracket.

## Notes
- Ties may be single-leg or **two-legged** (aggregate), configurable per competition.
- Away-goals rule for two-legged ties is **configurable** via `competitions.config`.

---

## As built

`competitions.format = 'knockout'`. The bracket is admin-authored end to end;
the system records results, advances winners, and retracts an advance when a
result changes. Ties may be single-leg or two-legged per competition config.

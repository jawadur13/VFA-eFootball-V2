# VFA Champions League (VCL)

> The VFA's own rules, not a description of the software. See
> [the folder README](../README.md) for how these relate to what was built.

## Overview

The VFA Champions League (VCL) is VFA's premier continental club competition, featuring qualified clubs competing for the highest honor in the association.

The competition supports **two tournament formats**, selectable by the administrator when creating the competition.

---

## Option 1: Swiss League + Knockout

### League Stage
- All participating teams compete in a **single Swiss league table**.
- The administrator **manually defines all league-stage matchups** before the tournament begins.
- The system does **not** generate fixtures.
- The system's responsibility is to:
  - Record match results.
  - Update the league table after every match.
  - Calculate standings based on the configured tie-breakers.
  - Display the complete league table containing every participating club.

### Knockout Stage
After the league stage, the tournament proceeds to the knockout rounds.

The administrator has full control over the knockout bracket, including:
- Selecting which teams qualify.
- Placing qualified teams into any position within the bracket.
- Defining every matchup.
- Determining the tournament path.

The system should simply display the bracket, record results, and progress winners according to the configured bracket.

---

## Option 2: Group Stage + Knockout

### Group Stage
The administrator creates the groups manually. For each group, the administrator specifies:
- Group name (A, B, C, etc.)
- Number of teams
- Which clubs belong to each group

Once the groups are configured, the system automatically:
- Generates all group-stage fixtures.
- Creates rounds.
- Updates group standings after each match.
- Calculates rankings using the configured tie-breakers.

### Knockout Stage
After the group stage, the administrator has complete control over the knockout bracket. The administrator can:
- Select which teams qualify.
- Place teams into any position in the bracket.
- Define every knockout matchup.
- Customize the tournament path as needed.

The system is responsible for:
- Displaying the knockout bracket.
- Recording match results.
- Advancing winners according to the configured bracket.

---

## Notes
- Format (Option 1 vs Option 2) is chosen by the admin at competition creation and stored as `competitions.format` (`swiss_ko` / `groups_ko`).
- Knockout ties may be single-leg or **two-legged** (aggregate), configurable per competition.
- Away-goals rule for two-legged ties is **configurable** via `competitions.config`.

---

## As built

- Both options exist as `competitions.format`: `swiss_ko` and `groups_ko`.
- Swiss league-stage matchups are admin-authored, as specified — the system
  records results and maintains the table but generates no fixtures.
- Group fixtures **are** generated once the groups are configured.
- The knockout bracket is fully admin-authored. The system displays it, records
  results, advances the winner — and **retracts** that advance if the result is
  later corrected or cleared, which the original wording did not ask for but
  which any bracket needs.
- Two-legged ties and the away-goals rule are per-competition config, and the
  aggregate is derived in the database rather than typed in.

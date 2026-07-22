# Virtual Football Association (VFA)

## Competition Formats

The Virtual Football Association (VFA) consists of four official competitions held each season. Although each competition has its own format and rules, they share the same clubs, players, managers, and statistics database.

---

# 1. VFA Premier League (VPL)

## Overview

The VFA Premier League (VPL) is the primary domestic league competition and determines the league champion.

## Participants

* All registered VPL clubs.
* Number of clubs may change between seasons (typically 10 to 20).
* The system should support a configurable number of teams.

## Competition Format

* Double Round Robin.
* Every club plays every other club twice.
* One Home match.
* One Away match.

Example:

* 12 teams
* Each club plays 22 matches.

## League Table

Rankings are determined by:

1. Points
2. Goal Difference
3. Goals Scored
4. Head-to-Head Record
5. Additional tie-breakers if required by administrators

## Round Generation

The system should automatically generate Rounds.

Requirements:

* Balanced Home/Away schedule.
* Every club plays only one match per round.
* If the number of teams is odd, one club receives a BYE.

## Final Outcome

The final league standings determine:

* League Champion


---

2. VFA Champions League (VCL)
Overview

The VFA Champions League (VCL) is VFA's premier continental club competition, featuring qualified clubs competing for the highest honor in the association.

The competition supports two tournament formats, selectable by the administrator when creating a season.

Option 1: Swiss League + Knockout
League Stage
All participating teams compete in a single Swiss league table.
The administrator manually defines all league-stage matchups before the tournament begins.
The system does not generate fixtures.
The system's responsibility is to:
Record match results.
Update the league table after every match.
Calculate standings based on the configured tie-breakers.
Display the complete league table containing every participating club.
Knockout Stage

After the league stage, the tournament proceeds to the knockout rounds.

The administrator has full control over the knockout bracket, including:

Selecting which teams qualify.
Placing qualified teams into any position within the bracket.
Defining every matchup.
Determining the tournament path.

The system should simply display the bracket, record results, and progress winners according to the configured bracket.

Option 2: Group Stage + Knockout
Group Stage

The administrator creates the groups manually.

For each group, the administrator specifies:

Group name (A, B, C, etc.)
Number of teams
Which clubs belong to each group

Once the groups are configured, the system automatically:

Generates all group-stage fixtures.
Creates rounds.
Updates group standings after each match.
Calculates rankings using the configured tie-breakers.
Knockout Stage

After the group stage, the administrator has complete control over the knockout bracket.

The administrator can:

Select which teams qualify.
Place teams into any position in the bracket.
Define every knockout matchup.
Customize the tournament path as needed.

The system is responsible for:

Displaying the knockout bracket.
Recording match results.
Advancing winners according to the configured bracket.

---

# 3. VFA Crown Cup (VCC)

## Overview

The VFA Crown Cup (VCC) is VFA's domestic knockout competition, where clubs compete in a single-elimination tournament.

## Participants

* Participating clubs are selected by the administrator.
* The number of participating teams is fully configurable.

---

## Competition Format

The tournament follows a knockout format.

The administrator has **complete control** over the entire bracket.

The administrator can:

* Select participating teams.
* Decide the tournament structure.
* Create any knockout round (Preliminary Round, Round of 16, Quarter-finals, Semi-finals, Final, etc.).
* Place teams anywhere in the bracket.
* Define every matchup.
* Customize the tournament path as required.

The system will:

* Display the knockout bracket.
* Record match results.
* Advance winners according to the configured bracket.


---

## General Features

---

# 4. VFA Super Shield (VSS)

## Overview

The VFA Super Shield (VSS) is VFA's official season-opening competition.

It is typically played before the start of a new season, although the administrator may schedule it at any time.

## Participants

The participating clubs are determined by the administrator.

While the competition is traditionally contested by four clubs, the system should allow the administrator to configure the participants as needed.

---

## Competition Format

The VFA Super Shield is managed entirely by the administrator.

The administrator has full control to:

* Select participating clubs.
* Define the tournament structure.
* Create knockout rounds.
* Place teams anywhere in the bracket.
* Decide every matchup.
* Customize the tournament path.

The system will:

* Display the tournament bracket.
* Record match results.
* Advance winners according to the configured bracket.
* Store the competition history.

---


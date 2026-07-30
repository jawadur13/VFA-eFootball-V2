# Weekly Deadline Management

> Source reference for the VFA blueprint. See [../00-overview.md](../00-overview.md).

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

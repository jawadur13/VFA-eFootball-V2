# References — the competition rules themselves

This folder is different from the rest of `docs/`.

Everything else describes **the software**. These are **the VFA's own rules** —
what the four competitions are, how they are run, and how a Gameweek works.
They came from the organization, not from the build, and they are still the
authority on *what the platform is supposed to organize*.

So they were kept and checked rather than rewritten. Each one now carries an
**As built** note saying how the software implements it, and flagging the one or
two places where a decision (D1–D50) refined the original wording.

| Document | Covers |
|---|---|
| [tournaments/](./tournaments/00-index.md) | The four competitions and their formats |
| [weekly-deadline-management.md](./weekly-deadline-management.md) | Gameweeks and deadlines |

Where these and the software disagree, it is a bug in the software — unless a
decision in [`docs/audit/06`](../audit/06-decisions-and-revised-plan.md)
deliberately changed the rule, in which case the **As built** note says so.

# VFA Tournament Formats — Reference Index

> The VFA's own rules, not a description of the software. See
> [the folder README](../README.md) for how these relate to what was built.

The Virtual Football Association (VFA) runs **four official competitions** each
season. Each has its own format and rules, but they share the same clubs,
players, managers, and statistics database.

| # | Competition | Format | Auto-generated fixtures? |
|---|---|---|---|
| 1 | [VFA Premier League (VPL)](./01-premier-league-vpl.md) | Double round-robin | **Yes** — rounds auto-generated |
| 2 | [VFA Champions League (VCL)](./02-champions-league-vcl.md) | Swiss+KO **or** Groups+KO (admin picks) | Group fixtures auto; Swiss & knockout manual |
| 3 | [VFA Crown Cup (VCC)](./03-crown-cup-vcc.md) | Single-elimination knockout | No — fully admin-authored bracket |
| 4 | [VFA Super Shield (VSS)](./04-super-shield-vss.md) | Knockout curtain-raiser | No — fully admin-authored bracket |

## Shared System Behavior
Each competition remains independent while sharing the same clubs, managers,
players, and statistical database. All support:
- Match scheduling & fixtures
- Live standings (league/group stages)
- Match results
- Team statistics (results-derived)
- Player goals and assists
- Derived leaderboards: top scorers, top assisters, goal involvement, available per competition and combined overall

> **Scope note:** Player-level stats are limited to **goals and assists** in
> the MVP. Multi-season support and trophy archives are still out of scope. The
> season is single and resets on completion, with export available before reset.

# VFA Tournament Formats — Reference Index

> Source reference for the VFA blueprint. See [../../00-overview.md](../../00-overview.md).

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

> **Scope note:** Player-level statistics, multi-season support, and trophy
> archives are **out of scope** for the MVP (see requirements). The season is
> single and resets on completion.

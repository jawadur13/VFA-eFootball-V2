/**
 * Cache tags for the public read layer.
 *
 * Deliberately not `server-only`: this file is data, not behaviour, and
 * `cache.test.ts` asserts invariants over it.
 *
 * Every function in `src/server/public/*` is a `use cache` scope tagged with
 * one or more of these, and every admin action expires exactly the tags it
 * touched. Coarse on purpose: a handful of tags an admin action can name
 * correctly beats per-row tags nobody remembers to invalidate, and the cost of
 * over-expiring a tag is one extra query.
 *
 * Correctness rule: if an action writes a table, it must expire every tag whose
 * reads touch that table. `TAGS_FOR_TABLE` below is the map to keep honest.
 */
export const TAG = {
  seasons: "seasons",
  competitions: "competitions",
  matches: "matches",
  standings: "standings",
  gameweeks: "gameweeks",
  teams: "teams",
  players: "players",
  managers: "managers",
  stats: "stats",
  news: "news",
  rules: "rules",
  honours: "honours",
} as const;

export type CacheTag = (typeof TAG)[keyof typeof TAG];

/**
 * Which tags a write to each table invalidates.
 *
 * Reading this table is the fastest way to answer "what else did I just make
 * stale?" — the answer is rarely only the obvious one. A result, for instance,
 * moves the match, the table and the leaderboards at once.
 */
export const TAGS_FOR_TABLE: Record<string, CacheTag[]> = {
  seasons: [TAG.seasons, TAG.competitions, TAG.honours],
  competitions: [TAG.competitions, TAG.matches, TAG.standings],
  competition_teams: [TAG.competitions],
  stages: [TAG.competitions, TAG.standings],
  groups: [TAG.competitions, TAG.standings],
  group_teams: [TAG.competitions, TAG.standings],
  rounds: [TAG.competitions, TAG.matches],
  gameweeks: [TAG.gameweeks, TAG.matches],
  matches: [TAG.matches, TAG.standings, TAG.stats],
  match_legs: [TAG.matches, TAG.standings],
  player_match_stats: [TAG.stats],
  standings: [TAG.standings],
  standings_overrides: [TAG.standings],
  standings_adjustments: [TAG.standings],
  teams: [TAG.teams, TAG.matches, TAG.standings],
  players: [TAG.players, TAG.teams, TAG.stats],
  managers: [TAG.managers, TAG.teams],
  news: [TAG.news],
  rule_nodes: [TAG.rules],
  rule_publications: [TAG.rules],
  season_awards: [TAG.honours],
  // A player award shows on the Gameweek, on the honours board and on the
  // player — three tags for one small table.
  player_awards: [TAG.honours, TAG.gameweeks, TAG.players],
  season_team_snapshots: [TAG.honours],
  roster_memberships: [TAG.teams, TAG.players],
};

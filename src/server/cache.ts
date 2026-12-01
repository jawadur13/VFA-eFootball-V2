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
 * reads touch that table. `TAGS_FOR_TABLE` below is the map to keep honest. *
 * Lifetime: every public read is `cacheLife("days")` (fresh for a day, gone
 * after a week unread). The tags do the real work — an edit expires them at
 * once — so a short lifetime buys nothing but rebuilds. On Vercel each rebuild
 * of a page is ISR "Write Units", capped at 200,000 a month on Hobby: with
 * "minutes"/"hours" every page rebuilt itself hourly and a crawler visiting
 * pages idle for an hour rebuilt each one, which spent the allowance (Nov
 * 2026). The cost is the rule above: a write that skips `invalidate` (a hand
 * edit in the database, a script) shows up to a day late. A script clears it
 * with `scripts/refresh-cache.mjs`, which calls `/api/revalidate`.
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
  /*
    The assistant's log. Not read by any page the public sees — only by
    /admin/chat — but it is a cached read like any other, and a tag it can be
    expired under is what lets a new message show up there without a reload.
  */
  chat: "chat",
  /** The auction recap (/auction/recap); the live auction screens read Realtime, not this. */
  auction: "auction",
  /** Friendly matches (/friendlies, and the club, player, manager and match pages that add them in). */
  friendlies: "friendlies",
} as const;

export type CacheTag = (typeof TAG)[keyof typeof TAG];

/**
 * Which tags a write to each table invalidates.
 *
 * Reading this table is the fastest way to answer "what else did I just make
 * stale?" — the answer is rarely only the obvious one. A result, for instance,
 * moves the match, the table and the leaderboards at once.
 */
export const TAGS_FOR_TABLE = {
  seasons: [TAG.seasons, TAG.competitions, TAG.honours],
  competitions: [TAG.competitions, TAG.matches, TAG.standings],
  competition_teams: [TAG.competitions],
  stages: [TAG.competitions, TAG.standings],
  groups: [TAG.competitions, TAG.standings],
  group_teams: [TAG.competitions, TAG.standings],
  rounds: [TAG.competitions, TAG.matches],
  gameweeks: [TAG.gameweeks, TAG.matches],
  matches: [TAG.matches, TAG.standings, TAG.stats],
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
  /*
    Written by the chat route rather than by a Server Action, so `expire()`
    never runs for it — a route handler cannot call `updateTag`. The entry is
    here so the mapping stays complete and so the admin page has a tag to hang
    its read on; the page's own `cacheLife` is what keeps it current.
  */
  chat_messages: [TAG.chat],
  /*
    Written only through the auction RPCs. The admin actions expire this after
    every desk action except a bid, and the confirm, so the recap follows an
    undo, a re-queue or a finish.
  */
  auction_lots: [TAG.auction],
  friendly_matches: [TAG.friendlies],
  friendly_player_stats: [TAG.friendlies],
} as const satisfies Record<string, readonly CacheTag[]>;

/** A table name `TAGS_FOR_TABLE` knows — so a typo fails typecheck. */
export type TableName = keyof typeof TAGS_FOR_TABLE;

/** Every tag a write to these tables makes stale, each once. */
export function tagsForTables(tables: readonly TableName[]): CacheTag[] {
  const tags = new Set<CacheTag>();
  for (const table of tables) {
    for (const tag of TAGS_FOR_TABLE[table]) tags.add(tag);
  }
  return [...tags];
}

/**
 * Narrows an untrusted value (a request body) to a table the map knows. An own
 * key only, so "constructor" or "__proto__" never pass.
 */
export function isTableName(value: unknown): value is TableName {
  return typeof value === "string" && Object.hasOwn(TAGS_FOR_TABLE, value);
}

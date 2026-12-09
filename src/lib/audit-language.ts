import { formatCalendarDate, formatLeague } from "./league-time";
/**
 * Turning the audit log into sentences.
 *
 * The log stores what the code needed to write it: `team.update`, `teams`,
 * `short_name`, a UUID. That is the right thing to store — it never has to be
 * re-guessed later — but it is the wrong thing to read. The question anyone
 * opens this page with is "who changed that, and to what", and the answer
 * should look like an answer.
 *
 * Everything here is pure, so the wording is testable and there is exactly one
 * place to fix a phrase that reads badly.
 */

/**
 * What each action did, as a verb phrase that follows a name.
 *
 * "Rafid **added a club**." Written in the past tense because that is what a
 * log is: a record of things that already happened.
 */
const ACTIONS: Record<string, string> = {
  "admin.create": "added an admin",
  "admin.capabilities.update": "changed what an admin can do",
  "admin.promote": "made someone a super admin",
  "admin.demote": "removed someone's super admin status",
  "admin.delete": "removed an admin",

  "gameweek.create": "created a Gameweek",
  "gameweek.update": "edited a Gameweek",
  "gameweek.set_current": "made this the current Gameweek",
  "gameweek.delete": "deleted a Gameweek",
  "gameweek.priority_time": "changed the priority time",

  "manager.create": "added a manager",
  "manager.update": "edited a manager",
  "manager.retire": "retired a manager",
  "manager.reinstate": "brought a manager back",

  "match.result.save": "entered a match result",
  "match.supermatch.add": "added the supermatch for a level tie",
  "match.leg.save": "entered the score for one leg of a tie",
  "match.player_stat.save": "recorded goals and assists",
  "match.player_stat.delete": "removed a player's goals and assists",
  "match.motm.save": "chose the man of the match",
  "award.player.save": "chose a player of the week or of the tournament",
  "award.player.clear": "took back a player award",
  "match.gameweek.assign": "moved a match to a Gameweek",

  "news.publish": "published an article",
  "news.draft": "moved an article back to draft",
  "news.update": "edited an article",
  "news.delete": "deleted an article",

  "player.create": "added a player",
  "player.update": "edited a player",
  "player.release": "released a player — they are a free agent now",
  "player.merge": "merged two duplicate players into one",
  "squads.release_all": "released every squad — the start of a draft",
  "squad.add": "added a player to a squad",
  "squad.create": "created a player and signed them",
  "squad.remove": "took a player out of a squad",
  "squad.update": "changed a player's position or shirt number",
  "squad.import": "imported a squad from a pasted list",
  "player.retire": "retired a player, out of the league",
  "player.reinstate": "brought a retired player back into the pool",
  "player.delete": "deleted a player",
  "team.roster.clear": "cleared a club's squad",

  "rules.add": "added a rule",
  "rules.update": "edited a rule",
  "rules.move": "moved a rule",
  "rules.indent": "nested a rule under the one above",
  "rules.outdent": "moved a rule up a level",
  "rules.drag": "dragged a rule to a new place",
  "rules.delete": "deleted a rule",
  "rules.publish": "published the rulebook",

  "season.create": "created a season",
  "season.activate": "made a season the live one",
  "season.close": "closed a season",
  "season.reopen": "reopened a closed season",
  "season.export": "exported a season",

  "standings.tie.resolve": "decided the order of clubs that were level",
  "standings.tie.clear": "undid a decision about clubs that were level",
  "standings.adjustment.add": "adjusted a club's points",
  "standings.adjustment.remove": "undid a points adjustment",

  "team.create": "added a club",
  "team.update": "edited a club",
  "team.retire": "made a club inactive",
  "team.reinstate": "made a club active again",
  "team.logo_thumb": "made the small copy of a club's crest",

  "competition.update": "changed a competition's settings",
  "competition.participants.set": "changed which clubs are taking part",
  "competition.stage.create": "added a stage to a competition",
  "competition.stage.delete": "removed a stage from a competition",
  "competition.group.create": "created a group",
  "competition.group.assign": "put a club in a group",
  "competition.group.remove": "took a club out of a group",

  "fixtures.regenerate": "regenerated a stage's fixtures",
  "fixtures.match.create": "added a match or a knockout tie",
  "fixtures.match.delete": "deleted a match",
  "fixtures.bracket.wire": "changed where a bracket winner goes next",
  "fixtures.round.create": "added a round",
  "fixtures.round.update": "edited a round",
  "fixtures.round.delete": "deleted a round",
  "fixtures.round.assign": "moved a match to another round",
  "fixtures.round.gameweek": "gave a whole round a Gameweek",

  "team.branding.update": "updated their club's bio, links or crest",
  "manager.profile.update": "updated their own profile",
};

/**
 * A fallback for an action nobody has written a phrase for yet.
 *
 * `team.roster.clear` becomes "team roster clear" — clumsy, but readable, and
 * far better than a blank space or the raw token. A new action shipping
 * without its phrase should look slightly wrong, not invisible.
 */
export function actionPhrase(action: string): string {
  return ACTIONS[action] ?? action.replace(/[._]/g, " ");
}

/** The kind of record, in the singular, for the chip beside the sentence. */
const ENTITIES: Record<string, string> = {
  profiles: "Admin",
  teams: "Club",
  players: "Player",
  managers: "Manager",
  matches: "Match",
  rounds: "Competition",
  player_match_stats: "Match",
  // Kept after 0025 retired the table: the audit log is history, and the rows
  // written while legs lived in their own table still name it.
  match_legs: "Match",
  gameweeks: "Gameweek",
  player_awards: "Player award",
  news: "Article",
  rule_nodes: "Rule",
  rule_publications: "Rulebook",
  seasons: "Season",
  competitions: "Competition",
  competition_teams: "Competition",
  stages: "Competition",
  groups: "Competition",
  group_teams: "Competition",
  standings_overrides: "Standings",
  standings_adjustments: "Standings",
};

export function recordLabel(entity: string): string {
  return ENTITIES[entity] ?? entity.replace(/_/g, " ");
}

/**
 * Column names as a person would say them.
 *
 * Only where the plain name differs from a tidied-up column name — everything
 * else goes through `humanise`, so adding a column does not mean adding a line
 * here.
 */
const FIELDS: Record<string, string> = {
  short_name: "Short name",
  logo_url: "Crest",
  photo_url: "Photo",
  cover_url: "Cover image",
  jersey_no: "Shirt number",
  home_score: "Home score",
  away_score: "Away score",
  // Some actions record the pair under shorter keys.
  home: "Home score",
  away: "Away score",
  order: "Order decided",
  group_id: "Group",
  stage_id: "Stage",
  home_pens: "Home penalties",
  away_pens: "Away penalties",
  is_two_legged: "Two-legged tie",
  extra_time: "Extra time",
  gameweek_id: "Gameweek",
  motm_player_id: "Man of the match",
  subject_name: "Name at the time",
  note: "Note",
  team_id: "Club",
  manager_id: "Manager",
  competition_id: "Competition",
  season_id: "Season",
  profile_id: "Login",
  is_current: "Current Gameweek",
  is_owner: "Owner",
  is_super_admin: "Super admin",
  display_name: "Name",
  published_at: "Published",
  created_at: "Created",
  parent_id: "Sits under",
  entity_id: "Record",
  bio: "Biography",
  socials: "Social links",
  founded: "Founded",
  deduction: "Points deducted",
  adjustment: "Points adjustment",
};

/** `short_name` → "Short name" when there is no hand-written label. */
function humanise(field: string): string {
  const words = field.replace(/_/g, " ").trim();
  return words.charAt(0).toUpperCase() + words.slice(1);
}

export function fieldLabel(field: string): string {
  return FIELDS[field] ?? humanise(field);
}

/**
 * Stored codes that are shorthand, not words.
 *
 * These are the values the database keeps for its own sake — a position is
 * "FW" because four tables agree on that, and a status is lower case because
 * it is an enum. Neither is how anyone says it.
 */
const CODES: Record<string, string> = {
  GK: "Goalkeeper",
  DF: "Defender",
  MF: "Midfielder",
  FW: "Forward",
  scheduled: "Scheduled",
  live: "Live",
  played: "Played",
  postponed: "Postponed",
  bye: "Bye",
  draft: "Draft",
  published: "Published",
  active: "Active",
  retired: "Retired",
  completed: "Completed",
  upcoming: "Upcoming",
  closed: "Closed",
  round_robin: "Round robin",
  swiss_ko: "Swiss then knockout",
  groups_ko: "Groups then knockout",
  knockout: "Knockout",
  league: "League",
  group: "Group",
  swiss: "Swiss",
};

/** Anything that looks like a database id rather than something to read. */
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const ISO_DATE = /^\d{4}-\d{2}-\d{2}(T|$)/;

/**
 * A stored value, as something worth reading.
 *
 * The three that matter: `null` is "nothing" rather than a blank cell that
 * could be mistaken for a rendering bug; a boolean is Yes/No rather than
 * "true"; and a UUID says so instead of showing 36 characters nobody can
 * check. A date becomes a date.
 */
export function formatValue(value: unknown, names?: ReadonlyMap<string, string>): string {
  if (value === null || value === undefined || value === "") return "nothing";
  if (typeof value === "boolean") return value ? "Yes" : "No";
  if (typeof value === "number") return String(value);

  if (typeof value === "string") {
    if (UUID.test(value)) return names?.get(value) ?? "a linked record";
    if (CODES[value]) return CODES[value];
    if (ISO_DATE.test(value)) {
      // A date-only value is a calendar day, not an instant: no time, no shift.
      if (!value.includes("T")) return formatCalendarDate(value);
      const date = new Date(value);
      if (!Number.isNaN(date.getTime())) {
        return formatLeague(date, "datetime");
      }
    }
    return value;
  }

  if (Array.isArray(value)) {
    if (value.length === 0) return "nothing";
    return value.map((item) => formatValue(item, names)).join(", ");
  }

  if (typeof value === "object") {
    const entries = Object.entries(value as Record<string, unknown>).filter(
      ([, item]) => item !== null && item !== "",
    );
    if (entries.length === 0) return "nothing";
    return entries
      .map(([key, item]) => `${fieldLabel(key)}: ${formatValue(item, names)}`)
      .join(", ");
  }

  return String(value);
}

/**
 * Which club, player or article this was — pulled out of the record itself.
 *
 * The log stores an id, which identifies the row perfectly and tells a reader
 * nothing. Nearly every row also carries the name, so the entry can say
 * "edited a club — Real Madrid" instead of quoting a UUID.
 */
const NAME_FIELDS = ["name", "title", "display_name", "short_name", "label", "heading"];

export function subjectName(before: unknown, after: unknown): string | null {
  const isRecord = (value: unknown): value is Record<string, unknown> =>
    typeof value === "object" && value !== null && !Array.isArray(value);

  // After first: a rename should read as the name it has now.
  for (const source of [after, before]) {
    if (!isRecord(source)) continue;
    for (const field of NAME_FIELDS) {
      const value = source[field];
      if (typeof value === "string" && value.trim()) return value.trim();
    }
  }
  return null;
}

/** "Jawadur Rafid edited a club" — the whole line, ready to read. */
export function describeEntry(entry: {
  actorName: string;
  action: string;
  before: unknown;
  after: unknown;
}): { sentence: string; subject: string | null } {
  return {
    sentence: `${entry.actorName} ${actionPhrase(entry.action)}`,
    subject: subjectName(entry.before, entry.after),
  };
}

/**
 * Every id mentioned in a record, so the page can look their names up.
 *
 * Without this a change reads "Club: nothing → a linked record", which names
 * neither the club nor the change. The ids are the only thing the log stores,
 * so the names have to be fetched — and to fetch them you first have to know
 * which ids are in front of you.
 */
export function collectIds(value: unknown, into: Set<string> = new Set()): Set<string> {
  if (typeof value === "string") {
    if (UUID.test(value)) into.add(value);
    return into;
  }
  if (Array.isArray(value)) {
    for (const item of value) collectIds(item, into);
    return into;
  }
  if (typeof value === "object" && value !== null) {
    for (const item of Object.values(value)) collectIds(item, into);
  }
  return into;
}

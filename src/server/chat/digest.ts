import "server-only";

import { cacheLife, cacheTag } from "next/cache";
import { TAG } from "@/server/cache";
import { publicClient } from "@/server/db";
import { getRecords } from "@/server/public/records";
import { getAllResults } from "@/server/public/matches";
import { listSeasonHonours, getTitleTable } from "@/server/public/honours";
import { listTeams, listPlayers, listManagers } from "@/server/public/teams";
import { getCompetitionTables } from "@/server/public/standings";
import { listCompetitions } from "@/server/public/competitions";
import { getCurrentSeason, listSeasons } from "@/server/public/seasons";
import { listGameweeks } from "@/server/public/gameweeks";
import { getPublishedRulebook, listNews } from "@/server/public/content";
import { buildRulebook, flattenRulebook, isPublication } from "@/lib/rulebook";
import { markdownToText } from "@/lib/markdown";
import { formatLeague, leagueDate, leagueToday } from "@/lib/league-time";
import { priorityWindow } from "@/lib/priority-time";
import { digestTokenBudget, estimateTokens, fitResultsToBudget, type SeasonRows } from "./digest-budget";

/**
 * The whole league, as text a model can read.
 *
 * **Why there is no retrieval step.** Everything the VFA has ever recorded —
 * 780 played matches, 847 goal and assist rows, 338 players, the rulebook, all
 * 54 news articles — comes to about 74,000 tokens as Gemini counts them.
 * Its context window is a million. The entire league uses seven per cent of it.
 *
 * So every question is answered with every fact in front of it. That is not a
 * shortcut taken to avoid building retrieval; it is better than retrieval here.
 * "Which club has the best win rate" cannot be answered from the chunks that
 * look most like the question — it needs all of them — and a retrieval step
 * would confidently answer it from the three it happened to fetch.
 *
 * **Freshness.** `cacheTag` names every tag whose data this reads, so an admin
 * saving a result calls `expire("matches", …)`, which invalidates this along
 * with the standings page. The assistant cannot know less than the site does.
 * `cacheLife("minutes")` is not the guarantee — the tags are — it is the
 * ceiling for the one case tags miss: a script that writes straight to the
 * database never runs `expire()`, so the digest lags until it ages out.
 *
 * The shape is chosen for a reader that has never seen the site: every section
 * is labelled, every row is a line, and every club, player and match carries
 * the path to its page so an answer can cite something checkable.
 */

export type Digest = {
  text: string;
  /** Changes whenever the text does. What a cached answer is keyed on. */
  version: string;
  /**
   * A rough size, for logging and for noticing if this ever doubles.
   *
   * Four characters to a token, which **under-counts here by about a third**:
   * measured against Gemini, 185 kb of digest bills as 74,000 tokens, not the
   * 46,000 this reports. Bengali is why — the news and the rulebook carry a
   * lot of it, and Bengali script costs several tokens per word where English
   * costs one. Treat this as a floor, and `chat_messages.tokens_in` as the
   * truth: that column holds what Google actually charged.
   */
  approxTokens: number;
};

/** A stable short hash. Not a checksum — an identity for a cache key. */
function hash(text: string): string {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return (h >>> 0).toString(36);
}

/** One row of a table, pipe-separated. Compact, and unambiguous to read. */
const row = (...cells: (string | number | null | undefined)[]) =>
  cells.map((c) => (c === null || c === undefined ? "-" : String(c))).join(" | ");

export async function getLeagueDigest(): Promise<Digest> {
  "use cache";
  cacheLife("minutes");
  cacheTag(
    TAG.seasons,
    TAG.competitions,
    TAG.matches,
    TAG.standings,
    TAG.gameweeks,
    TAG.teams,
    TAG.players,
    TAG.managers,
    TAG.stats,
    TAG.news,
    TAG.rules,
    TAG.honours,
    // Not read here; listed because the digest names every league tag (digest.test.ts).
    TAG.auction,
    TAG.friendlies,
  );

  const supabase = publicClient();
  const [records, results, honours, titles, teams, players, managers, seasons, live, news, rulebook] =
    await Promise.all([
      getRecords(),
      getAllResults(),
      listSeasonHonours(),
      getTitleTable(),
      listTeams(),
      listPlayers(),
      listManagers(),
      listSeasons(),
      getCurrentSeason(),
      listNews(),
      getPublishedRulebook(),
    ]);

  const out: string[] = [];
  const section = (title: string, body: string[]) => {
    if (body.length === 0) return;
    out.push(`\n## ${title}\n`, ...body);
  };

  // --- what this is ---------------------------------------------------------
  out.push(
    "# VFA — Virtual Football Alliance",
    "",
    `An eFootball league. ${records.coverage.seasons} seasons on record, ` +
      `${records.coverage.clubs} clubs, ${records.coverage.matches} matches played, ` +
      `${records.coverage.goals} goals — ${records.coverage.goalsPerMatch.toFixed(2)} a game.`,
    live ? `Season ${live.number} is being played now.` : "No season is live.",
    `Today is ${leagueToday()}.`,
  );

  if (records.gaps.length > 0) {
    out.push(
      "",
      "**Seasons whose results did not survive**: " +
        records.gaps.map((g) => g.name).join(", ") +
        ". The champion is known; not one scoreline is. Never invent one.",
    );
  }

  // --- the calendar ---------------------------------------------------------
  if (live) {
    const gameweeks = await listGameweeks(live.id);
    const done = gameweeks.filter((g) => g.status === "completed").length;
    const current = gameweeks.find((g) => g.is_current);
    const priority = current ? priorityWindow(current.deadline, live.priority_minutes) : null;
    section(`SEASON ${live.number} CALENDAR`, [
      `${gameweeks.length} Gameweeks, ${done} completed.`,
      ...gameweeks.map((g) =>
        row(`GW${g.number}`, g.start_date, leagueDate(g.deadline), g.status),
      ),
      "",
      "There are no kickoff times anywhere in this league — a Gameweek is the",
      "smallest unit of time. Never state a time of day for a match.",
      ...(current
        ? ["", `GW${current.number} is the current Gameweek. Its deadline is ${formatLeague(current.deadline, "datetime")}, Dhaka time.`]
        : []),
      ...(priority
        ? [
            `Priority Time is the last ${live.priority_minutes} minutes before every Gameweek deadline. ` +
              `For GW${current?.number} it is ${priority.day}, ${priority.from} to ${priority.to}, and at no other time. The rulebook section "Priority Time" says what it decides.`,
          ]
        : []),
    ]);
  }

  // --- clubs ----------------------------------------------------------------
  const managerOf = new Map(
    teams.map((t) => [t.slug, t.managerName ?? null] as const),
  );
  section("CLUBS — all-time", [
    row(
      "club",
      "short name",
      "status",
      "played",
      "won",
      "drawn",
      "lost",
      "goals scored",
      "goals conceded",
      "win rate",
      "titles won",
      "runner-up finishes",
      "manager",
      "page",
    ),
    ...records.clubs.map((c) =>
      row(
        c.name,
        teams.find((t) => t.slug === c.slug)?.shortName,
        teams.find((t) => t.slug === c.slug)?.retired ? "retired" : "active",
        c.played,
        c.won,
        c.drawn,
        c.lost,
        c.goalsFor,
        c.goalsAgainst,
        `${Math.round(c.winRate * 100)}%`,
        c.trophies,
        c.runnerUps,
        managerOf.get(c.slug ?? "") ?? "-",
        c.slug ? `/teams/${c.slug}` : "-",
      ),
    ),
  ]);

  // --- honours --------------------------------------------------------------
  section("HONOURS — every champion and runner-up", [
    ...honours.flatMap((s) =>
      s.competitions.map((c) =>
        row(
          `S${s.seasonNumber}`,
          c.competitionCode ?? c.competitionName,
          `champion: ${c.champion?.subjectName ?? "none"}`,
          `runner-up: ${c.runnerUp?.subjectName ?? "none"}`,
          c.topScorers.length > 0
            ? `top scorer: ${c.topScorers.map((h) => `${h.subjectName} ${h.value ?? ""}`.trim()).join(", ")}`
            : null,
          c.topAssisters.length > 0
            ? `most assists: ${c.topAssisters.map((h) => `${h.subjectName} ${h.value ?? ""}`.trim()).join(", ")}`
            : null,
        ),
      ),
    ),
    "",
    "Trophy count by club:",
    ...titles.map((t) => row(t.teamName, `${t.titles} titles`, `${t.runnersUp} runner-up`)),
  ]);

  // --- the live season ------------------------------------------------------
  if (live) {
    const competitions = await listCompetitions(live.id);
    const tables = await Promise.all(
      competitions.map(async (c) => ({ code: c.code, name: c.name, tables: await getCompetitionTables(c.id) })),
    );
    section(`SEASON ${live.number} STANDINGS`, [
      ...tables.flatMap(({ code, name, tables: groups }) =>
        groups.flatMap((g) => [
          `${code} — ${name}${g.label ? ` · ${g.label}` : ""}`,
          /*
            Spelled out, and with no goal-difference column at all.

            Asked how many The Destroyers had conceded, the model read the goal
            *difference* and answered "seventy-four"; they had conceded
            ninety-five, and -74 was the difference. Spelling the headers out
            fixed that table and it made the same mistake on the next one — so
            the column is gone rather than merely relabelled.

            Nothing is lost. Goal difference is goals scored minus goals
            conceded, both of which are right there in the row, and working it
            out from two numbers in front of it is exactly the arithmetic the
            assistant is allowed to do. What is gained is that there is no
            longer a third, similar-looking number sitting between them waiting
            to be misread.
          */
          row(
            "position",
            "club",
            "played",
            "won",
            "drawn",
            "lost",
            "goals scored",
            "goals conceded",
            "points",
            "recent form",
          ),
          ...g.rows.map((r) =>
            row(
              r.rank,
              r.teamName,
              r.played,
              r.won,
              r.drawn,
              r.lost,
              r.goalsFor,
              r.goalsAgainst,
              r.totalPoints,
              r.form.join(""),
            ),
          ),
          ...(g.adjustments.length > 0
            ? [`points adjustments: ${g.adjustments.map((a) => `${a.teamName} ${a.points > 0 ? "+" : ""}${a.points} (${a.reason})`).join("; ")}`]
            : []),
          "",
        ]),
      ),
    ]);
  }

  // --- every result ---------------------------------------------------------
  /*
    No match page link on the historical rows.

    A `/matches/<uuid>` on all 780 of them came to 36 kb — nine thousand tokens
    of identifier, paid on every question, to link matches nobody asks to see.
    The live season keeps its links, because "show me that match" is a question
    people actually ask about a game played this week; for everything older the
    club pages are the better landing anyway.
  */
  const liveNumber = live?.number ?? null;
  /*
    Held back and placed last, because the token budget (audit CHAT-3) decides
    how much of it fits only once everything else has been written. Oldest
    seasons lose their match rows first; their summaries stay in the sections
    above and below.
  */
  const resultsHeader = row("season", "comp", "gameweek", "round", "home", "score", "away", "page");
  const rowsBySeason = new Map<number, string[]>();
  for (const m of results) {
    const seasonOf = m.seasonNumber ?? 0;
    const list = rowsBySeason.get(seasonOf) ?? [];
    list.push(
      row(
        `S${m.seasonNumber}`,
        m.competitionCode,
        m.gameweekNumber ? `GW${m.gameweekNumber}` : "-",
        m.roundLabel ?? "-",
        m.homeName,
        `${m.homeScore}-${m.awayScore}`,
        m.awayName,
        m.seasonNumber === liveNumber ? `/matches/${m.id}` : null,
      ),
    );
    rowsBySeason.set(seasonOf, list);
  }
  const RESULTS_AT = "<<results>>";
  out.push(RESULTS_AT);

  if (records.biggestWin || records.highestScoring) {
    section("RECORD MATCHES", [
      records.biggestWin
        ? `Biggest win: ${records.biggestWin.homeName} ${records.biggestWin.homeScore}-${records.biggestWin.awayScore} ${records.biggestWin.awayName} (Season ${records.biggestWin.seasonNumber})`
        : "",
      records.highestScoring
        ? `Most goals in a match: ${records.highestScoring.homeName} ${records.highestScoring.homeScore}-${records.highestScoring.awayScore} ${records.highestScoring.awayName} (Season ${records.highestScoring.seasonNumber})`
        : "",
    ].filter(Boolean));
  }

  /*
    The dates are here because leaving them out invited invention.

    Without them the model was asked when the biggest win happened and answered
    "November 2023" — a date that exists nowhere, for a season whose `started_on`
    is null. It had nothing, and nothing is exactly what gets filled in.

    Most seasons have no dates recorded, and saying so in the row turns that
    silence into a stated fact the model can repeat. An absence it has been told
    about is one it will report; an absence it has to infer from a missing column
    is one it will paper over.
  */
  const seasonDates = new Map(
    seasons.map((s) => [s.number, { start: s.started_on, end: s.ended_on }] as const),
  );
  section("SEASON BY SEASON", [
    row("season", "matches", "goals", "goals per match", "started", "ended"),
    ...records.seasons.map((s) => {
      const dates = seasonDates.get(s.number);
      return row(
        s.name,
        s.matches,
        s.goals,
        s.goalsPerMatch.toFixed(2),
        dates?.start ?? "not recorded",
        dates?.end ?? "not recorded",
      );
    }),
    "",
    "Where a date says 'not recorded' there is no date in the records at all —",
    "not an approximate one, not a year. Never state or guess when such a season",
    "was played; say that the record does not have it.",
  ]);

  // --- people ---------------------------------------------------------------
  /*
    Goals and assists come from `player_season_stats`, a view that has existed
    since migration 0004 and that nothing else in the app uses — the pages
    aggregate in JavaScript instead. Here the whole league is wanted at once,
    which is exactly what the view is for.
  */
  const { data: seasonStats } = await supabase
    .from("player_season_stats")
    .select("player_id, season_id, goals, assists");
  const seasonNumber = new Map(seasons.map((s) => [s.id, s.number]));
  const career = new Map<string, { goals: number; assists: number; bySeason: string[] }>();
  for (const s of seasonStats ?? []) {
    if (!s.player_id) continue;
    const entry = career.get(s.player_id) ?? { goals: 0, assists: 0, bySeason: [] };
    entry.goals += s.goals ?? 0;
    entry.assists += s.assists ?? 0;
    entry.bySeason.push(`S${seasonNumber.get(s.season_id ?? "") ?? "?"}:${s.goals ?? 0}g/${s.assists ?? 0}a`);
    career.set(s.player_id, entry);
  }

  section("PLAYERS", [
    "Goals and assists are recorded from Season 8 onwards only. For Seasons 1-7",
    "the league kept results and not scorers, so a player's totals below cover",
    "Season 8 alone. Never present them as a career total across all seasons.",
    "",
    row("player", "position", "club", "goals", "assists", "by season", "page"),
    ...players.map((p) => {
      const c = career.get(p.id);
      return row(
        p.name,
        p.position,
        p.clubName ?? "no club",
        c?.goals ?? 0,
        c?.assists ?? 0,
        c?.bySeason.join(" ") ?? "-",
        `/players/${p.id}`,
      );
    }),
  ]);

  section("MANAGERS", [
    row("manager", "club now", "status", "page"),
    ...managers.map((m) =>
      row(m.name, m.clubName ?? "none", m.retired ? "retired" : "active", `/managers/${m.id}`),
    ),
    "",
    "There is no record of a manager's own results — only of which club they ran",
    "and when. Never rank managers as individuals; give their clubs' records and",
    "say that is what the data measures.",
  ]);

  // --- the rulebook ---------------------------------------------------------
  if (rulebook && isPublication(rulebook.content)) {
    const tree = buildRulebook(rulebook.content.nodes);
    section("RULEBOOK", [
      `Published ${leagueDate(rulebook.publishedAt)}. Page: /rules`,
      "",
      /*
        `node.number` — not `ruleLabel()`, which returns a *display* name (the
        heading, or the body's first line) and printed every point twice here.
        The number is what somebody quotes when they say "rule 4.2", so it is
        the one thing this section cannot do without.
      */
      ...flattenRulebook(tree).map((node) =>
        [node.number, node.heading, node.body]
          .filter(Boolean)
          .filter((part, i, all) => all.indexOf(part) === i)
          .join(" · "),
      ),
    ]);
  }

  // --- news -----------------------------------------------------------------
  /*
    The whole article, not the excerpt. `listNews()` returns summaries because
    that is what a card needs; here the body is the point — half of these pieces
    are the only prose account of a season, and "what did the news say about
    Ginger FC" cannot be answered from a one-line summary. `markdownToText`
    strips the markup, which the model does not need and would be paid for.
  */
  const { data: articles } = await supabase
    .from("news")
    .select("slug, body")
    .eq("status", "published");
  const bodyOf = new Map((articles ?? []).map((a) => [a.slug, a.body]));

  section("NEWS", [
    ...news.map((n) =>
      [
        `### ${n.title}  (${n.publishedAt ? leagueDate(n.publishedAt) : ""}, /news/${n.slug})`,
        markdownToText(bodyOf.get(n.slug) ?? n.excerpt ?? "", true),
      ].join("\n"),
    ),
  ]);

  const seasonRows: SeasonRows[] = [...rowsBySeason].map(([season, rows]) => ({ season, rows }));
  const others = out.filter((chunk) => chunk !== RESULTS_AT).join("\n");
  const fitted = fitResultsToBudget(seasonRows, others.length, digestTokenBudget());
  const resultsBody =
    fitted.lines.length === 0 && fitted.notice === null
      ? []
      : [
          "\n## RESULTS — every match ever played\n",
          ...(fitted.notice ? [fitted.notice] : []),
          resultsHeader,
          ...fitted.lines,
        ];
  const text = out.flatMap((chunk) => (chunk === RESULTS_AT ? resultsBody : [chunk])).join("\n");
  return { text, version: hash(text), approxTokens: estimateTokens(text) };
}

import Link from "next/link";
import { TeamCrest } from "./team-crest";
import { PendingCrest, PendingName } from "./pending-club";
import { CompetitionBadge } from "./competition-badge";
import { Badge } from "@/components/ui/badge";
import { Surface } from "@/components/ui/surface";
import { COMPETITION_META } from "@/lib/competitions";
import { sideLabel, type SlotSource } from "@/lib/slot-source";
import { aggregateSummary, roundWithLeg, showsAggregate } from "@/lib/tie";
import type { PublicMatch } from "@/server/public/matches";
import { MyClubTag } from "./my-club";

const STATUS_LABEL: Record<PublicMatch["status"], string> = {
  scheduled: "Scheduled",
  live: "Live",
  played: "FT",
  postponed: "Postponed",
  bye: "BYE",
};

function TeamRow({
  name,
  from,
  slug,
  logo,
  score,
  bold,
  showScore,
}: {
  name: string | null;
  from: SlotSource | null;
  slug: string | null;
  logo: string | null;
  score: number | null;
  bold: boolean;
  showScore: boolean;
}) {
  const inner = (
    <span className="flex min-w-0 items-center gap-2">
      {name ? <TeamCrest name={name} logoUrl={logo} size={26} /> : <PendingCrest size={26} />}
      {name ? (
        <span className={bold ? "truncate font-semibold text-fg" : "truncate text-fg-body"}>
          {name}
        </span>
      ) : (
        // Two club names can need a second line; cutting one off would lose it.
        <span className="line-clamp-2 min-w-0 text-fg-muted">
          <PendingName source={from} />
        </span>
      )}
    </span>
  );

  return (
    <>
      {slug ? (
        <Link href={`/teams/${slug}`} className="relative z-10 min-w-0 hover:underline">
          {inner}
        </Link>
      ) : (
        inner
      )}
      {/* The score is the element on this card, not a cell beside the name. */}
      <span className="text-score text-right text-fg">{showScore ? score : ""}</span>
    </>
  );
}

/**
 * Compact match card: competition, round, Gameweek, both clubs and the score.
 *
 * Two things the old card got wrong and this one handles:
 *   * a leg of a two-legged tie says which leg it is, and the second leg says
 *     what the tie finished and who went through (0025)
 *   * a supermatch says which tie it settled, so a level semi-final does not
 *     read as a semi-final somebody played three times
 *   * a BYE is rendered as a bye, not as "Team vs TBD" (defect B9)
 */
export function MatchCard({
  match,
  hideGameweek = false,
  contextClub,
}: {
  match: PublicMatch;
  /** Under a Gameweek heading the label would repeat on every card. */
  hideGameweek?: boolean;
  /**
   * The club whose page this is. A manager's own club's matches are ringed
   * everywhere else, but not on their own club's page, where every match is one.
   */
  contextClub?: string;
}) {
  const played = match.status === "played";
  const isBye = match.status === "bye";

  const homeWins = played && match.winnerTeamId === match.homeTeamId;
  const awayWins = played && match.winnerTeamId === match.awayTeamId;

  // "Quarter Final · Leg 2 of 2" — a leg is an ordinary match everywhere else
  // on the site, so the card is where it says what it is part of. A supermatch
  // is the same problem from the other end: nothing on it looks unusual.
  const context = [
    roundWithLeg(match.roundLabel, match),
    match.decides ? "Supermatch" : null,
    match.groupName,
  ]
    .filter(Boolean)
    .join(" · ");

  return (
    <Surface
      data-slot="match-card"
      pad="none"
      style={{ ["--comp" as string]: COMPETITION_META[match.competitionCode].accentVar }}
      // `min-w-0`: the card is a grid item on every page that lists matches, and
      // a grid item refuses to shrink below its content unless told it may.
      // Without it the widest card pushed the whole page sideways — 14px on
      // /fixtures, 35px on /schedule, at 390px.
      className="comp-edge relative flex min-w-0 flex-col gap-3 p-4 transition-colors focus-within:bg-bg-raised/60 hover:bg-bg-raised/60"
    >
      {/*
        The whole card opens the match.

        It used to be the status pill in the corner and nothing else — a
        five-character target that nobody would guess was a link, which meant
        match pages existed and were effectively unreachable. This link is laid
        over the card; the club names sit above it on their own z-index, so
        they still go to the clubs. A link inside a link is invalid HTML, which
        is why it is an overlay rather than a wrapper.
      */}
      <Link
        href={`/matches/${match.id}`}
        aria-label={`Match details: ${sideLabel(match.homeName, match.homeFrom)} versus ${sideLabel(match.awayName, match.awayFrom)}`}
        className="absolute inset-0 rounded-xl focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
      />
      <div className="flex items-center justify-between gap-2">
        <div className="flex min-w-0 items-center gap-2">
          <CompetitionBadge code={match.competitionCode} slug={match.competitionSlug} />
          {context ? (
            <span className="truncate text-small text-fg-subtle">{context}</span>
          ) : null}
        </div>
        <div className="flex shrink-0 items-center gap-2">
          {match.gameweekLabel && !hideGameweek ? (
            <span className="text-small text-fg-subtle">{match.gameweekLabel}</span>
          ) : null}
          <Badge variant={played ? "default" : "secondary"}>
            {STATUS_LABEL[match.status]}
          </Badge>
        </div>
      </div>

      {isBye ? (
        <div className="flex items-center gap-2">
          <TeamCrest name={match.homeName ?? "TBD"} logoUrl={match.homeLogo} size={22} />
          <span className="text-fg-body">
            {match.homeSlug ? (
              <Link
                href={`/teams/${match.homeSlug}`}
                className="relative z-10 hover:underline"
              >
                {match.homeName}
              </Link>
            ) : (
              (match.homeName ?? "TBD")
            )}
          </span>
          <span className="text-small text-fg-subtle">— rests this round</span>
        </div>
      ) : (
        /*
          `minmax(0,1fr)` rather than `1fr`. A grid track sized `1fr` still
          carries `min-width: auto`, so it refuses to go below the widest
          unbreakable thing in it — and the `truncate` on the team name inside
          never gets the chance to do its job. On a 390px phone the two cards
          holding "Wretchedly Terrible FC" pushed the whole page 14px sideways.
        */
        <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 gap-y-2">
          <TeamRow
            name={match.homeName}
            from={match.homeFrom}
            slug={match.homeSlug}
            logo={match.homeLogo}
            score={match.homeScore}
            bold={homeWins}
            showScore={played}
          />
          <TeamRow
            name={match.awayName}
            from={match.awayFrom}
            slug={match.awaySlug}
            logo={match.awayLogo}
            score={match.awayScore}
            bold={awayWins}
            showScore={played}
          />
        </div>
      )}

      {/*
        The tie, under its second leg. Not under the first: at that point the
        aggregate is just this match's own score written twice.
      */}
      {showsAggregate(match) && match.tie ? (
        <p className="text-right text-small text-fg-subtle">
          {aggregateSummary({
            home: match.tie.homeScore,
            away: match.tie.awayScore,
            winnerName: match.tie.winnerName,
            settledBySupermatch: match.tie.deciderMatchId !== null,
          })}
        </p>
      ) : null}

      {/* An aggregate that is its own card: the tie, seen in a bracket. */}
      {played && match.isTwoLegged ? (
        <p className="text-right text-small text-fg-subtle">
          Aggregate over two legs
          {match.deciderMatchId ? ", settled by a supermatch" : ""}
        </p>
      ) : null}

      {/*
        And the supermatch itself, which needs the opposite sentence: it looks
        like an ordinary knockout match, and the only thing that explains why
        two clubs met a third time is the tie it settled.
      */}
      {match.decides ? (
        <p className="text-right text-small text-fg-subtle">
          Settled {match.decides.homeName} {match.decides.homeScore}–
          {match.decides.awayScore} {match.decides.awayName}
          {match.decides.roundLabel ? ` in the ${match.decides.roundLabel}` : ""}
        </p>
      ) : null}

      {played && match.penalties && match.homePens !== null ? (
        <p className="text-right text-small text-fg-subtle">
          Penalties {match.homePens}–{match.awayPens}
        </p>
      ) : null}
      <MyClubTag clubs={[match.homeTeamId, match.awayTeamId]} label="Your club's match" except={contextClub} />
    </Surface>
  );
}

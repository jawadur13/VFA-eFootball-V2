import Link from "next/link";
import { TeamCrest } from "./team-crest";
import { EmptyState } from "./empty-state";
import { Surface } from "@/components/ui/surface";
import { tally, type SidedMatch } from "@/lib/head-to-head";
import { meetingCaption } from "@/app/(public)/matches/[id]/hero";
import type { PublicMatch } from "@/server/public/matches";

/**
 * What these two have done to each other before.
 *
 * On the match page rather than behind two dropdowns on an archive page: both
 * clubs are already named here, so the question "who usually wins this" is
 * already being asked and can simply be answered. It is worth showing only
 * because the archive exists — before the import there was rarely a second
 * meeting to count.
 */

export type Club = {
  teamId: string;
  name: string;
  slug: string | null;
  logo: string | null;
};

/** How the meetings split, as a bar you can read before the sentence. */
function Split({
  home,
  away,
  homeWins,
  draws,
  awayWins,
}: {
  home: Club;
  away: Club;
  homeWins: number;
  draws: number;
  awayWins: number;
}) {
  const total = homeWins + draws + awayWins;
  if (total === 0) return null;

  const share = (part: number) => `${(part / total) * 100}%`;

  return (
    <div className="flex h-2 overflow-hidden rounded-full bg-bg-hover">
      <span
        style={{ width: share(homeWins) }}
        className="bg-success"
        title={`${home.name} ${homeWins}`}
      />
      <span
        style={{ width: share(draws) }}
        className="bg-fg-subtle"
        title={`${draws} drawn`}
      />
      <span
        style={{ width: share(awayWins) }}
        className="bg-info"
        title={`${away.name} ${awayWins}`}
      />
    </div>
  );
}

/**
 * One past meeting: a three-column grid (home | score | away) so the scores
 * line up down the list, with the date and competition beneath. The whole row
 * is the link.
 */
function Score({ match }: { match: PublicMatch }) {
  return (
    <Link
      href={`/matches/${match.id}`}
      className="flex flex-col gap-0.5 rounded-lg px-2 py-2 transition-colors hover:bg-bg-hover focus-visible:outline-2 focus-visible:outline-ring pointer-coarse:min-h-11"
    >
      <span className="grid grid-cols-[minmax(0,1fr)_4.5rem_minmax(0,1fr)] items-center gap-2">
        <span className="line-clamp-2 text-right text-body break-words text-fg-body">
          {match.homeName ?? "TBD"}
        </span>
        <span className="rounded-md bg-bg-raised px-2 py-0.5 text-center text-body font-display tabular-nums text-fg">
          {match.homeScore}–{match.awayScore}
        </span>
        <span className="line-clamp-2 text-body break-words text-fg-body">
          {match.awayName ?? "TBD"}
        </span>
      </span>
      <span className="text-center text-small text-fg-subtle">
        {meetingCaption({
          date: match.gameweekDate,
          seasonName: match.seasonName,
          competitionName: match.competitionName,
        })}
      </span>
    </Link>
  );
}

export function HeadToHead({
  home,
  away,
  meetings,
  exclude,
  limit = 5,
}: {
  home: Club;
  away: Club;
  /** Every meeting between the two, newest first. */
  meetings: PublicMatch[];
  /** The match being looked at, which is not part of its own history. */
  exclude?: string;
  limit?: number;
}) {
  const previous = meetings.filter((match) => match.id !== exclude);
  const record = tally(previous as SidedMatch[], home.teamId);

  if (record.played === 0) {
    return (
      <section className="flex flex-col gap-3">
        <h2 className="text-subtitle font-display text-fg">Head to head</h2>
        <EmptyState className="p-4 text-left">
          The first meeting between {home.name} and {away.name} on record.
        </EmptyState>
      </section>
    );
  }

  const shown = previous.slice(0, limit);

  return (
    <section className="flex flex-col gap-3">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="text-subtitle font-display text-fg">Head to head</h2>
        <span className="text-small text-fg-subtle">
          {record.played} previous {record.played === 1 ? "meeting" : "meetings"}, all
          competitions
        </span>
      </div>

      <Surface pad="none" className="flex flex-col gap-4 p-4">
        <div className="grid grid-cols-3 gap-3">
          {[
            { club: home, value: record.won, label: "won" },
            { club: null, value: record.drawn, label: "drawn" },
            { club: away, value: record.lost, label: "won" },
          ].map((column, index) => (
            <div
              key={index}
              className={`flex min-w-0 flex-1 flex-col items-center gap-1 ${
                index === 0 ? "sm:items-start" : index === 2 ? "sm:items-end" : ""
              }`}
            >
              <span className="flex min-w-0 items-center gap-2">
                {column.club ? (
                  <TeamCrest
                    name={column.club.name}
                    logoUrl={column.club.logo}
                    size={20}
                  />
                ) : null}
                <span className="truncate text-small text-fg-subtle">
                  {column.club ? column.club.name : "Drawn"}
                </span>
              </span>
              <span className="text-stat font-display tabular-nums text-fg">
                {column.value}
              </span>
              {column.club ? (
                <span className="text-small text-fg-subtle">{column.label}</span>
              ) : (
                <span className="text-small text-fg-subtle">&nbsp;</span>
              )}
            </div>
          ))}
        </div>

        <Split
          home={home}
          away={away}
          homeWins={record.won}
          draws={record.drawn}
          awayWins={record.lost}
        />

        <p className="text-small text-fg-muted">
          {record.goalsFor}–{record.goalsAgainst} on goals. A tie settled on penalties
          counts as a draw here, as it does in every all-time record on the site.
        </p>
      </Surface>

      {shown.length > 0 ? (
        <Surface pad="none" className="flex flex-col p-2">
          <span className="px-2 py-1 text-small tracking-wide text-fg-subtle uppercase">
            {shown.length === previous.length
              ? "Every meeting"
              : `Last ${shown.length} meetings`}
          </span>
          {shown.map((match) => (
            <Score key={match.id} match={match} />
          ))}
          {home.slug ? (
            <Link
              href={`/teams/${home.slug}?tab=opponents`}
              className="px-2 py-2 text-small text-fg-subtle transition-colors hover:text-fg"
            >
              {home.name}&rsquo;s record against every club →
            </Link>
          ) : null}
        </Surface>
      ) : null}
    </section>
  );
}

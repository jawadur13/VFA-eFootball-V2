import Link from "next/link";
import { Medal, Trophy } from "lucide-react";
import { TeamCrest } from "@/components/public/team-crest";
import { PlayerAvatar } from "@/components/public/player-avatar";
import { Surface } from "@/components/ui/surface";
import { finalFor, finalLinkLabel, finalScoreLabel, type SeasonFinal } from "@/lib/season-finals";
import type { Honour } from "@/server/public/honours";

function ClubLine({
  honour,
  icon,
  label,
}: {
  honour: Honour;
  icon: React.ReactNode;
  label: string;
}) {
  const body = (
    <>
      <TeamCrest name={honour.subjectName} logoUrl={honour.teamLogo} size={40} />
      <span className="flex min-w-0 flex-col">
        <span className="flex items-center gap-1.5 text-small text-fg-subtle">
          {icon}
          {label}
        </span>
        <span className="truncate text-subtitle font-display text-fg">{honour.subjectName}</span>
      </span>
    </>
  );
  return honour.teamSlug ? (
    <Link
      href={`/teams/${honour.teamSlug}`}
      className="flex min-h-11 min-w-0 items-center gap-3 hover:underline focus-visible:outline-2 focus-visible:outline-ring"
    >
      {body}
    </Link>
  ) : (
    <div className="flex min-h-11 min-w-0 items-center gap-3">{body}</div>
  );
}

function PlayerLine({ honours, label }: { honours: Honour[]; label: string }) {
  if (honours.length === 0) return null;
  return (
    <div className="flex min-w-0 flex-col gap-1">
      <span className="text-small text-fg-subtle">{label}</span>
      <ul className="flex flex-col">
        {honours.map((honour, index) => {
          const body = (
            <>
              <PlayerAvatar name={honour.subjectName} photoUrl={honour.playerPhoto} size={32} />
              <span className="min-w-0 truncate text-fg">{honour.subjectName}</span>
              {honour.value !== null ? (
                <span className="tnum shrink-0 text-fg-muted">{honour.value}</span>
              ) : null}
            </>
          );
          return (
            <li key={`${honour.playerId ?? honour.subjectName}-${index}`}>
              {honour.playerId ? (
                <Link
                  href={`/players/${honour.playerId}`}
                  className="flex min-h-11 items-center gap-2 hover:underline focus-visible:outline-2 focus-visible:outline-ring"
                >
                  {body}
                </Link>
              ) : (
                <div className="flex min-h-11 items-center gap-2">{body}</div>
              )}
            </li>
          );
        })}
      </ul>
    </div>
  );
}

/**
 * Who won a finished competition: the champion and runner-up with their
 * crests, the top scorer and top assists, and a link to the final.
 *
 * All of it comes from the honours written when the season closed, so a
 * competition still being played has none of it and this renders nothing.
 */
export function CompetitionWinners({
  champion,
  runnerUp,
  topScorers,
  topAssisters,
  final: rawFinal,
  league,
}: {
  champion: Honour | null;
  runnerUp: Honour | null;
  topScorers: Honour[];
  topAssisters: Honour[];
  final: SeasonFinal | null;
  /** A league whose knockout is a playoff. */
  league: boolean;
}) {
  if (!champion && !runnerUp && topScorers.length === 0 && topAssisters.length === 0) {
    return null;
  }
  // Only a played final the champion won; otherwise the link would contradict the card.
  const final = finalFor(rawFinal, champion?.teamId ?? null);
  /*
    Home v away here, so the score reads in the same order as the names beside
    it. The home page cards write it champion-first ("Final 5-0" under the
    winner's name), which would mislead beside two named clubs.
  */
  const score = final ? finalScoreLabel(final, null) : null;

  return (
    <Surface className="flex flex-col gap-4" aria-label="Competition result">
      <div className="grid grid-cols-1 gap-x-6 gap-y-3 sm:grid-cols-2">
        {champion ? (
          <ClubLine
            honour={champion}
            label="Champion"
            icon={<Trophy className="size-4 shrink-0 text-gold" aria-hidden="true" />}
          />
        ) : null}
        {runnerUp ? (
          <ClubLine
            honour={runnerUp}
            label="Runner-up"
            icon={<Medal className="size-4 shrink-0 text-fg-subtle" aria-hidden="true" />}
          />
        ) : null}
      </div>
      {topScorers.length > 0 || topAssisters.length > 0 ? (
        <div className="grid grid-cols-1 gap-x-6 gap-y-3 sm:grid-cols-2">
          <PlayerLine honours={topScorers} label="Top scorer" />
          <PlayerLine honours={topAssisters} label="Most assists" />
        </div>
      ) : null}
      {final && score ? (
        <Link
          href={`/matches/${final.matchId}`}
          className="inline-flex min-h-11 w-fit items-center text-accent-blue hover:underline focus-visible:outline-2 focus-visible:outline-ring"
        >
          {finalLinkLabel(league)}: {final.homeName ?? "TBD"} v {final.awayName ?? "TBD"}, {score} →
        </Link>
      ) : null}
    </Surface>
  );
}

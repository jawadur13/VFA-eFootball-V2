import Link from "next/link";
import { TeamCrest } from "./team-crest";
import { CompetitionBadge } from "./competition-badge";
import { Badge } from "@/components/ui/badge";
import type { Database } from "@/lib/database.types";

type Code = Database["public"]["Enums"]["competition_code"];
type Status = Database["public"]["Enums"]["match_status"];

export type PublicMatch = {
  id: string;
  status: Status;
  homeName: string | null;
  awayName: string | null;
  homeSlug: string | null;
  awaySlug: string | null;
  homeLogo: string | null;
  awayLogo: string | null;
  homeScore: number | null;
  awayScore: number | null;
  competitionCode: Code;
  competitionSlug: string;
  competitionName: string;
  roundLabel: string | null;
  stageName: string | null;
  weekLabel: string | null;
  isTwoLegged: boolean;
  penalties: boolean;
  homePens: number | null;
  awayPens: number | null;
};

const STATUS_LABEL: Record<Status, string> = {
  scheduled: "Scheduled",
  live: "Live",
  played: "FT",
  postponed: "Postponed",
  bye: "Bye",
};

function TeamRow({
  name,
  slug,
  logo,
  bold,
}: {
  name: string | null;
  slug: string | null;
  logo: string | null;
  bold?: boolean;
}) {
  const label = name ?? "TBD";
  const inner = (
    <span className="flex items-center gap-2">
      <TeamCrest name={label} logoUrl={logo} size={22} />
      <span className={bold ? "font-semibold text-fg" : "text-fg-body"}>
        {label}
      </span>
    </span>
  );
  return slug ? (
    <Link href={`/teams/${slug}`} className="hover:underline">
      {inner}
    </Link>
  ) : (
    inner
  );
}

/**
 * Compact match card: competition chip, both teams with crests, score (or "vs"),
 * status, and optional week label. Score is bold on the winning side.
 */
export function MatchCard({ match }: { match: PublicMatch }) {
  const played = match.status === "played";
  const homeWin =
    played &&
    match.homeScore !== null &&
    match.awayScore !== null &&
    match.homeScore > match.awayScore;
  const awayWin =
    played &&
    match.homeScore !== null &&
    match.awayScore !== null &&
    match.awayScore > match.homeScore;

  return (
    <div className="flex flex-col gap-2 rounded-lg border border-border bg-bg-elev p-3">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <CompetitionBadge
            code={match.competitionCode}
            slug={match.competitionSlug}
          />
          {match.roundLabel ? (
            <span className="text-xs text-fg-subtle">{match.roundLabel}</span>
          ) : null}
        </div>
        <div className="flex items-center gap-2">
          {match.weekLabel ? (
            <span className="text-xs text-fg-subtle">{match.weekLabel}</span>
          ) : null}
          <Badge variant={played ? "default" : "secondary"}>
            {STATUS_LABEL[match.status]}
          </Badge>
        </div>
      </div>

      <div className="grid grid-cols-[1fr_auto] items-center gap-2">
        <TeamRow
          name={match.homeName}
          slug={match.homeSlug}
          logo={match.homeLogo}
          bold={homeWin}
        />
        <span className="tnum text-right font-semibold text-fg">
          {played ? match.homeScore : ""}
        </span>
        <TeamRow
          name={match.awayName}
          slug={match.awaySlug}
          logo={match.awayLogo}
          bold={awayWin}
        />
        <span className="tnum text-right font-semibold text-fg">
          {played ? match.awayScore : ""}
        </span>
      </div>

      {played && match.penalties ? (
        <p className="text-right text-xs text-fg-subtle">
          Pens {match.homePens}–{match.awayPens}
        </p>
      ) : null}
    </div>
  );
}

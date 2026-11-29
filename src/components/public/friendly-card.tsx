import Link from "next/link";
import { Handshake } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Surface } from "@/components/ui/surface";
import { formatLeague } from "@/lib/league-time";
import { isPlayed, type Friendly } from "@/lib/friendlies";
import { TeamCrest } from "./team-crest";

/** The "Friendly" label, everywhere a friendly is shown beside official matches. */
export function FriendlyBadge({ className }: { className?: string }) {
  return (
    <Badge variant="success" className={className}>
      <Handshake aria-hidden="true" />
      Friendly
    </Badge>
  );
}

function Side({ club, score, bold, showScore }: { club: Friendly["home"]; score: number | null; bold: boolean; showScore: boolean }) {
  const inner = (
    <span className="flex min-w-0 items-center gap-2">
      <TeamCrest name={club.name} logoUrl={club.logoUrl} size={26} />
      <span className={bold ? "truncate font-semibold text-fg" : "truncate text-fg-body"}>{club.name}</span>
    </span>
  );
  return (
    <>
      {club.slug ? (
        <Link href={`/teams/${club.slug}`} className="relative z-10 min-w-0 hover:underline">{inner}</Link>
      ) : (
        inner
      )}
      <span className="text-score text-right text-fg">{showScore ? score : ""}</span>
    </>
  );
}

/** A friendly in a list: like a match card, with a green edge and the Friendly badge. */
export function FriendlyCard({ friendly: f }: { friendly: Friendly }) {
  const played = isPlayed(f);
  const homeWins = played && (f.homeScore ?? 0) > (f.awayScore ?? 0);
  const awayWins = played && (f.awayScore ?? 0) > (f.homeScore ?? 0);
  const status = played ? "FT" : f.status === "postponed" ? "Postponed" : "Scheduled";
  return (
    <Surface
      data-slot="friendly-card"
      pad="none"
      style={{ ["--comp" as string]: "var(--success)" }}
      className="comp-edge relative flex min-w-0 flex-col gap-3 p-4 transition-colors focus-within:bg-bg-raised/60 hover:bg-bg-raised/60"
    >
      <Link
        href={`/friendlies/${f.id}`}
        aria-label={`Friendly: ${f.home.name} versus ${f.away.name}`}
        className="absolute inset-0 rounded-xl focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
      />
      <div className="flex items-center justify-between gap-2">
        <div className="flex min-w-0 items-center gap-2">
          <FriendlyBadge />
          <span className="truncate text-small text-fg-subtle">
            {f.kickoffAt ? formatLeague(f.kickoffAt, "datetime") : "Date to be set"}
          </span>
        </div>
        <Badge variant={played ? "default" : "secondary"} className="shrink-0">{status}</Badge>
      </div>
      <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 gap-y-2">
        <Side club={f.home} score={f.homeScore} bold={homeWins} showScore={played} />
        <Side club={f.away} score={f.awayScore} bold={awayWins} showScore={played} />
      </div>
    </Surface>
  );
}

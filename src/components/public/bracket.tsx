import { TeamCrest } from "./team-crest";
import { cn } from "@/lib/utils";

export type BracketMatch = {
  id: string;
  bracketSlot: string | null;
  stageName: string;
  homeName: string | null;
  awayName: string | null;
  homeLogo: string | null;
  awayLogo: string | null;
  homeScore: number | null;
  awayScore: number | null;
  winnerTeamId: string | null;
  homeTeamId: string | null;
  awayTeamId: string | null;
  status: string;
};

function Side({
  name,
  logo,
  score,
  isWinner,
  played,
}: {
  name: string | null;
  logo: string | null;
  score: number | null;
  isWinner: boolean;
  played: boolean;
}) {
  return (
    <div
      className={cn(
        "flex items-center justify-between gap-2 px-2 py-1.5",
        isWinner ? "text-fg" : "text-fg-muted",
      )}
    >
      <span className="flex items-center gap-2 truncate">
        <TeamCrest name={name ?? "TBD"} logoUrl={logo} size={18} />
        <span className={cn("truncate text-sm", isWinner && "font-semibold")}>
          {name ?? "TBD"}
        </span>
      </span>
      <span className="tnum text-sm">{played ? score : "–"}</span>
    </div>
  );
}

/**
 * Knockout bracket rendered as columns of ties grouped by stage order. Ties
 * scroll horizontally on mobile. Winner side is highlighted.
 */
export function Bracket({
  stages,
}: {
  stages: { name: string; matches: BracketMatch[] }[];
}) {
  if (stages.every((s) => s.matches.length === 0)) {
    return (
      <p className="rounded-lg border border-border bg-bg-elev p-6 text-center text-sm text-fg-muted">
        The bracket will appear once knockout ties are created.
      </p>
    );
  }

  return (
    <div className="flex gap-6 overflow-x-auto pb-4">
      {stages.map((stage) => (
        <div key={stage.name} className="flex min-w-56 flex-col gap-3">
          <h3 className="font-display text-sm font-bold text-fg-body">
            {stage.name}
          </h3>
          <div className="flex flex-1 flex-col justify-around gap-4">
            {stage.matches.map((m) => {
              const played = m.status === "played";
              return (
                <div
                  key={m.id}
                  className="divide-y divide-border rounded-lg border border-border bg-bg-elev"
                >
                  {m.bracketSlot ? (
                    <p className="px-2 py-1 text-[10px] uppercase tracking-wide text-fg-subtle">
                      {m.bracketSlot}
                    </p>
                  ) : null}
                  <Side
                    name={m.homeName}
                    logo={m.homeLogo}
                    score={m.homeScore}
                    played={played}
                    isWinner={
                      m.winnerTeamId !== null && m.winnerTeamId === m.homeTeamId
                    }
                  />
                  <Side
                    name={m.awayName}
                    logo={m.awayLogo}
                    score={m.awayScore}
                    played={played}
                    isWinner={
                      m.winnerTeamId !== null && m.winnerTeamId === m.awayTeamId
                    }
                  />
                </div>
              );
            })}
          </div>
        </div>
      ))}
    </div>
  );
}

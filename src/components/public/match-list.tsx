import { MatchCard } from "./match-card";
import { EmptyState } from "./empty-state";
import type { PublicMatch } from "@/server/public/matches";
import { groupByGameweek } from "@/lib/match-groups";
import { JumpChips } from "@/components/ui/jump-chips";
import { JUMP_TARGET, gameweekChip, jumpId } from "@/components/ui/jump-chips.logic";

/**
 * Matches grouped by Gameweek — the season's only unit of time (D1), so this is
 * what "grouped by date" would have been on a site with kickoff times. A list
 * that spans seasons groups by season plus Gameweek and names the season.
 */
export function MatchList({
  matches,
  empty,
  noMatches,
  grouped = true,
  hideGameweek = false,
  contextClub,
  jumpChips = false,
}: {
  matches: PublicMatch[];
  /** What to say when there is nothing — a sentence, or one with a way out of it. */
  empty: React.ReactNode;
  /** Shown instead of `empty` when a search found nothing: the shared `SearchNoMatches`. */
  noMatches?: React.ReactNode;
  grouped?: boolean;
  /** Drop the per-card Gameweek label; the group heading already says it. */
  hideGameweek?: boolean;
  /** The club whose page lists these, passed on to `MatchCard`. */
  contextClub?: string;
  /** A row of "GW1 … GW19" chips over the groups that scroll to each (one list per page). */
  jumpChips?: boolean;
}) {
  if (matches.length === 0) return noMatches ?? <EmptyState>{empty}</EmptyState>;

  if (!grouped) {
    return (
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        {matches.map((m) => (
          <MatchCard key={m.id} match={m} contextClub={contextClub} />
        ))}
      </div>
    );
  }

  const groups = groupByGameweek(matches);

  const anchor = (key: string) => (jumpChips ? jumpId("gw", key) : undefined);

  return (
    <div className="flex flex-col gap-8">
      {jumpChips ? (
        <JumpChips
          label="Jump to gameweek"
          className="-mb-4"
          targets={groups.map(({ key, label }) => ({ id: jumpId("gw", key), label: gameweekChip(label) }))}
        />
      ) : null}
      {groups.map(({ key, label, matches: list }) => (
        <section key={key} id={anchor(key)} className={`flex flex-col gap-3 ${jumpChips ? JUMP_TARGET : ""}`}>
          <h2 className="sticky top-(--sticky-top) z-10 bg-bg/90 py-1 text-subtitle font-display text-fg-body backdrop-blur">{label}</h2>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {list.map((m) => (
              <MatchCard key={m.id} match={m} hideGameweek={hideGameweek && grouped} contextClub={contextClub} />
            ))}
          </div>
        </section>
      ))}
    </div>
  );
}

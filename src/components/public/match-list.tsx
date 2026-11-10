import { MatchCard } from "./match-card";
import { EmptyState } from "./empty-state";
import type { PublicMatch } from "@/server/public/matches";

/**
 * Matches grouped by Gameweek — the season's only unit of time (D1), so this is
 * what "grouped by date" would have been on a site with kickoff times.
 */
export function MatchList({
  matches,
  empty,
  grouped = true,
  hideGameweek = false,
}: {
  matches: PublicMatch[];
  /** What to say when there is nothing — a sentence, or one with a way out of it. */
  empty: React.ReactNode;
  grouped?: boolean;
  /** Drop the per-card Gameweek label; the group heading already says it. */
  hideGameweek?: boolean;
}) {
  if (matches.length === 0) return <EmptyState>{empty}</EmptyState>;

  if (!grouped) {
    return (
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        {matches.map((m) => (
          <MatchCard key={m.id} match={m} />
        ))}
      </div>
    );
  }

  const groups = new Map<string, PublicMatch[]>();
  for (const match of matches) {
    const key = match.gameweekLabel ?? "Not yet in a Gameweek";
    const list = groups.get(key) ?? [];
    list.push(match);
    groups.set(key, list);
  }

  return (
    <div className="flex flex-col gap-8">
      {[...groups.entries()].map(([label, list]) => (
        <section key={label} className="flex flex-col gap-3">
          <h2 className="sticky top-14 z-10 bg-bg/90 py-1 text-subtitle font-display text-fg-body backdrop-blur">{label}</h2>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {list.map((m) => (
              <MatchCard key={m.id} match={m} hideGameweek={hideGameweek && grouped} />
            ))}
          </div>
        </section>
      ))}
    </div>
  );
}

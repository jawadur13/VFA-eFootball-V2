import Link from "next/link";
import { Suspense } from "react";
import { Handshake } from "lucide-react";
import { PageContainer } from "@/components/ui/page-container";
import { PageHeader, SectionHeader } from "@/components/ui/page-header";
import { Surface } from "@/components/ui/surface";
import { FilterBar, FilterSelect } from "@/components/ui/filters";
import { ListSkeleton } from "@/components/public/list-skeleton";
import { EmptyState } from "@/components/public/empty-state";
import { FriendlyCard } from "@/components/public/friendly-card";
import { TeamCrest } from "@/components/public/team-crest";
import { PlayerAvatar } from "@/components/public/player-avatar";
import { getFriendlyData } from "@/server/public/friendlies";
import {
  friendlyLeaders, friendlyTally, involving, splitFriendlies, type Friendly, type FriendlyClub,
} from "@/lib/friendlies";

export const metadata = {
  title: "Friendlies",
  description: "Friendly matches between VFA clubs: what is coming up, the results, and who scores in them.",
};

type Search = Promise<{ club?: string }>;

export default function FriendliesPage({ searchParams }: { searchParams: Search }) {
  return (
    <PageContainer kind="data">
      <div className="flex flex-col gap-8 py-6 sm:py-8">
        <PageHeader
          title="Friendlies"
          description="Matches between VFA clubs outside the competitions. They count in each club's, player's and manager's record (with a switch to leave them out), never in a table or a competition's leaderboard."
        />
        <Suspense fallback={<ListSkeleton />}>
          <FriendlyLists searchParams={searchParams} />
        </Suspense>
      </div>
    </PageContainer>
  );
}

function Grid({ items }: { items: Friendly[] }) {
  return (
    <ul className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3">
      {items.map((f) => <li key={f.id} className="min-w-0"><FriendlyCard friendly={f} /></li>)}
    </ul>
  );
}

async function FriendlyLists({ searchParams }: { searchParams: Search }) {
  const params = await searchParams;
  const data = await getFriendlyData();

  // Every club that has had a friendly, for the filter and the records table.
  const clubs = new Map<string, FriendlyClub>();
  for (const f of data.friendlies) {
    clubs.set(f.home.teamId, f.home);
    clubs.set(f.away.teamId, f.away);
  }
  const clubList = [...clubs.values()].sort((a, b) => a.name.localeCompare(b.name));
  const chosen = clubList.find((c) => c.slug === params.club) ?? null;

  const list = chosen ? involving(data.friendlies, chosen.teamId) : data.friendlies;
  const { upcoming, results } = splitFriendlies(list);
  const playedIds = new Set(results.map((f) => f.id));
  const leaders = friendlyLeaders(
    data.stats.filter((s) => playedIds.has(s.friendlyId) && (!chosen || s.teamId === chosen.teamId)),
  );
  const scorers = leaders.filter((l) => l.goals > 0).slice(0, 10);
  const assisters = [...leaders].filter((l) => l.assists > 0).sort((a, b) => b.assists - a.assists || b.goals - a.goals).slice(0, 10);
  const records = clubList
    .map((c) => ({ club: c, t: friendlyTally(data.friendlies, c.teamId) }))
    .filter((r) => r.t.played > 0)
    .sort((a, b) => b.t.won - a.t.won || b.t.played - a.t.played || a.club.name.localeCompare(b.club.name));

  if (data.friendlies.length === 0) {
    return <EmptyState icon={Handshake} title="No friendlies yet">When clubs play a friendly, it appears here with its result and scorers.</EmptyState>;
  }

  return (
    <div className="flex flex-col gap-10">
      <FilterBar params={["club"]}>
        <FilterSelect
          param="club"
          allLabel="All clubs"
          label="Club"
          options={clubList.filter((c) => c.slug).map((c) => ({ value: c.slug as string, label: c.name }))}
        />
      </FilterBar>

      <section className="flex flex-col gap-4">
        <SectionHeader title="Coming up" description={upcoming.length ? undefined : "No friendly is scheduled right now."} />
        {upcoming.length ? <Grid items={upcoming} /> : null}
      </section>

      <section className="flex flex-col gap-4">
        <SectionHeader title="Results" description={results.length ? undefined : "No friendly has been played yet."} />
        {results.length ? <Grid items={results} /> : null}
      </section>

      {scorers.length || assisters.length ? (
        <section className="flex flex-col gap-4">
          <SectionHeader title="Friendly leaders" description={chosen ? `${chosen.name}'s players, in friendlies only.` : "In friendlies only."} />
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            {[{ title: "Goals", rows: scorers, key: "goals" as const }, { title: "Assists", rows: assisters, key: "assists" as const }].map((board) => (
              <Surface key={board.title} pad="none">
                <h3 className="px-4 pt-4 pb-2 font-display text-subtitle text-fg">{board.title}</h3>
                {board.rows.length ? (
                  <ol>
                    {board.rows.map((l, i) => {
                      const club = clubs.get(l.teamId);
                      return (
                        <li key={l.playerId}>
                          <Link href={`/players/${l.playerId}`} className="flex min-h-12 items-center gap-3 border-t border-border px-4 py-2 hover:bg-bg-hover">
                            <span className="w-5 text-center text-small text-fg-subtle tabular-nums">{i + 1}</span>
                            <PlayerAvatar name={l.playerName} photoUrl={l.photoUrl} size={32} />
                            <span className="flex min-w-0 flex-1 flex-col">
                              <span className="truncate font-medium text-fg">{l.playerName}</span>
                              <span className="truncate text-small text-fg-muted">{club?.name}</span>
                            </span>
                            <span className="font-display text-subtitle text-fg tabular-nums">{l[board.key]}</span>
                          </Link>
                        </li>
                      );
                    })}
                  </ol>
                ) : (
                  <p className="px-4 pb-4 text-body text-fg-muted">None yet.</p>
                )}
              </Surface>
            ))}
          </div>
        </section>
      ) : null}

      {records.length ? (
        <section className="flex flex-col gap-4">
          <SectionHeader title="Club records in friendlies" />
          <Surface pad="none" className="overflow-x-auto">
            <table className="w-full min-w-[30rem] text-left text-body tabular-nums">
              <caption className="sr-only">Each club&rsquo;s friendly record</caption>
              <thead className="bg-(--table-header) text-small text-fg-subtle">
                <tr>
                  <th scope="col" className="px-4 py-2 font-medium">Club</th>
                  {["P", "W", "D", "L", "GF", "GA"].map((h) => <th key={h} scope="col" className="px-3 py-2 text-right font-medium">{h}</th>)}
                </tr>
              </thead>
              <tbody>
                {records.map(({ club, t }) => (
                  <tr key={club.teamId} className={chosen?.teamId === club.teamId ? "border-t border-border bg-bg-hover" : "border-t border-border"}>
                    <th scope="row" className="px-4 py-2 font-medium text-fg">
                      <span className="flex items-center gap-2">
                        <TeamCrest name={club.name} logoUrl={club.logoUrl} size={20} />
                        {club.slug ? <Link href={`/teams/${club.slug}`} className="hover:underline">{club.name}</Link> : club.name}
                      </span>
                    </th>
                    {[t.played, t.won, t.drawn, t.lost, t.goalsFor, t.goalsAgainst].map((v, i) => (
                      <td key={i} className="px-3 py-2 text-right text-fg-body">{v}</td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </Surface>
        </section>
      ) : null}
    </div>
  );
}

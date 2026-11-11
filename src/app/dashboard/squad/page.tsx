import { getManagerContext, getManagerSquad } from "@/server/manager";
import { EmptyState } from "@/components/public/empty-state";
import { PageHeader } from "@/components/ui/page-header";
import { FilterBar, SearchInput } from "@/components/ui/filters";
import { matchesText } from "@/lib/filter";
import { jerseyWarning, sharedNumbers } from "@/lib/squad-warnings";
import { NoClub } from "../no-club";
import { SquadEditor, SquadLegend } from "./squad-editor";
import { SearchNoMatches } from "@/components/ui/no-matches";

export const metadata = { title: "Squad" };

export default async function DashboardSquadPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string }>;
}) {
  const q = ((await searchParams).q ?? "").trim();
  const { team } = await getManagerContext();

  if (!team) {
    return (
      <div className="flex flex-col gap-6">
        <PageHeader title="Squad" />
        <NoClub />
      </div>
    );
  }

  const all = await getManagerSquad(team.id);
  const squad = all.filter((player) => matchesText([player.name, player.position], q));

  /*
    The warning is about the whole squad, not the filtered view — a clash you
    searched past is still a clash, and a message that disappeared when you
    typed would be worse than no message at all.
  */
  const warning = jerseyWarning(all);
  const shared = sharedNumbers(all);

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Squad"
        description={
          <>
            {all.length} player{all.length === 1 ? "" : "s"}. Shirt numbers and the
            armband are yours to set — signing and releasing stay with an admin. Edit as
            many as you like, then save them together.
          </>
        }
      />

      {warning ? (
        <p
          role="status"
          className="rounded-lg border border-warning/40 bg-warning/10 px-4 py-3 text-body text-fg"
        >
          {warning} That is allowed — two shirts can share a number here — but worth a
          look before matchday.
        </p>
      ) : null}

      <FilterBar params={["q"]} search={<SearchInput placeholder="Search your squad" />} />

      {all.length > 0 ? <SquadLegend /> : null}

      {all.length === 0 ? (
        <EmptyState>No players on your roster yet.</EmptyState>
      ) : (
        <>
          {squad.length === 0 && q ? <SearchNoMatches query={q} noun="players" /> : null}
          {/*
            Mounted even when the search hides every row, and given the whole
            squad: an unsaved edit survives a search, and the search only
            decides which rows are shown.
          */}
          <SquadEditor
            players={all}
            visibleIds={squad.map((player) => player.id)}
            shared={shared}
          />
        </>
      )}
    </div>
  );
}

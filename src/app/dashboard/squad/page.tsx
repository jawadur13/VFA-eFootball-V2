import { getManagerContext, getManagerSquad } from "@/server/manager";
import { EmptyState } from "@/components/public/empty-state";
import { PageHeader } from "@/components/ui/page-header";
import { FilterBar, SearchInput } from "@/components/ui/filters";
import { matchesText } from "@/lib/filter";
import { jerseyWarning, sharedNumbers } from "@/lib/squad-warnings";
import { SquadEditor } from "./squad-editor";

export const metadata = { title: "Squad — VFA Manager" };

export default async function DashboardSquadPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string }>;
}) {
  const q = ((await searchParams).q ?? "").trim();
  const { team } = await getManagerContext();

  if (!team) {
    return (
      <p className="text-fg-muted">
        You do not have a club assigned yet. An admin will link your account to one
        shortly.
      </p>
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
            armband are yours to set — signing and releasing stay with an admin. G goals,
            A assists, ★ man of the match, ◆ player of the week or tournament, this
            season.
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

      <FilterBar params={["q"]}>
        <SearchInput placeholder="Search your squad" />
      </FilterBar>

      {squad.length === 0 ? (
        <EmptyState>
          {q ? `No player matches "${q}".` : "No players on your roster yet."}
        </EmptyState>
      ) : (
        <SquadEditor players={squad} shared={shared} />
      )}
    </div>
  );
}

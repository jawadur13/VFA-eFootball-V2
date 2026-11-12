import { requireAdmin, can } from "@/server/auth";
import { loadDraft, loadPublished } from "@/server/admin/rulebook";
import {
  buildRulebook,
  countRules,
  countUnpublishedChanges,
  filterRulebook,
} from "@/lib/rulebook";
import { formatLeague } from "@/lib/league-time";
import { NoAccess } from "@/components/admin/no-access";
import { RulebookView } from "@/components/public/rulebook-view";
import { EmptyState } from "@/components/public/empty-state";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { RuleTree } from "./rule-tree";
import { PublishButton } from "./publish-controls";
import { FilterBar, FilterSelect, SearchInput } from "@/components/ui/filters";
import { SearchNoMatches } from "@/components/ui/no-matches";

export const metadata = { title: "Rulebook" };

export default async function AdminRulesPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; part?: string }>;
}) {
  const actor = await requireAdmin();
  if (!can(actor, "rules.manage")) return <NoAccess capability="rules.manage" />;

  const params = await searchParams;
  const q = (params.q ?? "").trim();
  const [draft, published] = await Promise.all([loadDraft(), loadPublished()]);
  const full = buildRulebook(draft);
  const changes = countUnpublishedChanges(draft, published.nodes);

  /*
    One part at a time, by default.

    The whole draft is 922 points with a row of controls on each, which came to
    6.8MB of payload for a page where an admin is almost always working inside
    one section. Rendering a part cuts that to what is being edited.

    "All parts" is still there, and it is what you pick to move a section
    relative to another — that is the one thing a part view cannot offer,
    because the other parts are not on screen to move it past.
  */
  const parts = full.map((node) => ({
    id: node.id,
    label: `${node.number ?? "•"} ${node.heading ?? "Untitled"}`,
  }));

  const showAll = params.part === "all" || q.length > 0;
  const selected = showAll
    ? null
    : (parts.find((part) => part.id === params.part) ?? parts[0] ?? null);

  const searched = filterRulebook(full, q);
  const tree = selected ? searched.filter((node) => node.id === selected.id) : searched;

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="flex flex-wrap items-center gap-2 text-title font-display text-fg">
            Rulebook
            {changes > 0 ? (
              <Badge variant="default">
                Draft — {changes} unpublished change{changes === 1 ? "" : "s"}
              </Badge>
            ) : published.publishedAt ? (
              <Badge variant="outline">Published</Badge>
            ) : (
              <Badge variant="outline">Never published</Badge>
            )}
          </h1>
          <p className="max-w-2xl text-body text-fg-muted">
            Numbers are worked out from where a point sits, so there is never one to type
            — move a section and everything below it renumbers. Nothing here is visible on
            the site until you publish.
            {published.publishedAt
              ? ` Last published ${formatLeague(published.publishedAt, "date")}.`
              : ""}
          </p>
        </div>
        <PublishButton changes={changes} />
      </div>

      <FilterBar
        params={["q", "part"]}
        search={<SearchInput placeholder="Search the draft" className="sm:w-96" />}
        aside={
          <span className="text-small text-fg-subtle">
            {countRules(tree)} of {countRules(full)} points
          </span>
        }
      >
        {/* A search spans the book, so the part picker steps aside for it. */}
        {q ? null : (
          <FilterSelect
            param="part"
            allLabel="All parts (slower)"
            label="Part"
            options={parts.map((part) => ({ value: part.id, label: part.label }))}
            className="sm:w-72"
          />
        )}
      </FilterBar>

      <Tabs defaultValue="edit">
        <TabsList>
          <TabsTrigger value="edit">Edit</TabsTrigger>
          <TabsTrigger value="preview">Preview</TabsTrigger>
        </TabsList>

        <TabsContent value="edit" className="flex flex-col gap-4">
          {tree.length === 0 && q && full.length > 0 ? (
            <SearchNoMatches query={q} noun="rules" />
          ) : tree.length === 0 ? (
            <EmptyState>The rulebook is empty. Add a section to begin — it becomes point 1.</EmptyState>
          ) : null}

          {/*
            Reordering is off while a search is on. A move is defined against a
            point's siblings, and a filtered tree is missing some of them — so
            "move down" would mean one thing on screen and another to the
            planner. Editing and deleting stay: those act on one point by id.
          */}
          {selected && parts.length > 1 ? (
            <p className="rounded-xl bg-bg-raised p-3 text-small text-fg-muted">
              Showing one part. Everything inside it can be edited and reordered; moving
              the part itself needs “All parts”, since the sections it would move past are
              not on screen.
            </p>
          ) : null}

          {q ? (
            <p className="rounded-xl bg-bg-raised p-3 text-small text-fg-muted">
              Showing what matches “{q}”. Editing and deleting work as usual; reordering
              is off until you clear the search, because a point can only be moved
              relative to siblings you can see.
            </p>
          ) : null}

          <RuleTree tree={tree} reorderable={!q} rootMovable={showAll} />
        </TabsContent>

        <TabsContent value="preview">
          {tree.length === 0 && q && full.length > 0 ? (
            <SearchNoMatches query={q} noun="rules" />
          ) : tree.length === 0 ? (
            <EmptyState>Nothing to preview yet.</EmptyState>
          ) : (
            <div className="rounded-xl bg-bg-elev shadow-e1 p-4 sm:p-6">
              <RulebookView tree={tree} />
            </div>
          )}
        </TabsContent>
      </Tabs>
    </div>
  );
}

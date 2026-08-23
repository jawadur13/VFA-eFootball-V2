import { requireAdmin, can } from "@/server/auth";
import { loadDraft, loadPublished } from "@/server/admin/rulebook";
import {
  buildRulebook,
  countRules,
  countUnpublishedChanges,
  filterRulebook,
} from "@/lib/rulebook";
import { NoAccess } from "@/components/admin/no-access";
import { RulebookView } from "@/components/public/rulebook-view";
import { EmptyState } from "@/components/public/empty-state";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { RuleTree } from "./rule-tree";
import { PublishButton } from "./publish-controls";
import { FilterBar, SearchInput } from "@/components/ui/filters";

export const metadata = { title: "Rulebook — VFA Admin" };

export default async function AdminRulesPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string }>;
}) {
  const actor = await requireAdmin();
  if (!can(actor, "rules.manage")) return <NoAccess capability="rules.manage" />;

  const q = ((await searchParams).q ?? "").trim();
  const [draft, published] = await Promise.all([loadDraft(), loadPublished()]);
  const full = buildRulebook(draft);
  const tree = filterRulebook(full, q);
  const changes = countUnpublishedChanges(draft, published.nodes);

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
              ? ` Last published ${new Date(published.publishedAt).toLocaleDateString()}.`
              : ""}
          </p>
        </div>
        <PublishButton changes={changes} />
      </div>

      <FilterBar params={["q"]}>
        <SearchInput placeholder="Search the draft" className="sm:w-96" />
        {q ? (
          <span className="text-small text-fg-subtle">
            {countRules(tree)} of {countRules(full)} points
          </span>
        ) : null}
      </FilterBar>

      <Tabs defaultValue="edit">
        <TabsList>
          <TabsTrigger value="edit">Edit</TabsTrigger>
          <TabsTrigger value="preview">Preview</TabsTrigger>
        </TabsList>

        <TabsContent value="edit" className="flex flex-col gap-4">
          {tree.length === 0 ? (
            <EmptyState>
              {q
                ? `No point in the draft mentions "${q}".`
                : "The rulebook is empty. Add a section to begin — it becomes point 1."}
            </EmptyState>
          ) : null}

          {/*
            Reordering is off while a search is on. A move is defined against a
            point's siblings, and a filtered tree is missing some of them — so
            "move down" would mean one thing on screen and another to the
            planner. Editing and deleting stay: those act on one point by id.
          */}
          {q ? (
            <p className="rounded-xl bg-bg-raised p-3 text-small text-fg-muted">
              Showing what matches “{q}”. Editing and deleting work as usual; reordering
              is off until you clear the search, because a point can only be moved
              relative to siblings you can see.
            </p>
          ) : null}

          <RuleTree tree={tree} reorderable={!q} />
        </TabsContent>

        <TabsContent value="preview">
          {tree.length === 0 ? (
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

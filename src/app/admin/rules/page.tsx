import { requireAdmin, can } from "@/server/auth";
import { loadDraft, loadPublished } from "@/server/admin/rulebook";
import { buildRulebook, countUnpublishedChanges } from "@/lib/rulebook";
import { NoAccess } from "@/components/admin/no-access";
import { RulebookView } from "@/components/public/rulebook-view";
import { EmptyState } from "@/components/public/empty-state";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { RuleTree } from "./rule-tree";
import { PublishButton } from "./publish-controls";

export const metadata = { title: "Rulebook — VFA Admin" };

export default async function AdminRulesPage() {
  const actor = await requireAdmin();
  if (!can(actor, "rules.manage")) return <NoAccess capability="rules.manage" />;

  const [draft, published] = await Promise.all([loadDraft(), loadPublished()]);
  const tree = buildRulebook(draft);
  const changes = countUnpublishedChanges(draft, published.nodes);

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="flex flex-wrap items-center gap-2 font-display text-2xl font-bold text-fg">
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
          <p className="max-w-2xl text-sm text-fg-muted">
            Numbers are worked out from where a point sits, so there is never one
            to type — move a section and everything below it renumbers. Nothing
            here is visible on the site until you publish.
            {published.publishedAt
              ? ` Last published ${new Date(published.publishedAt).toLocaleDateString()}.`
              : ""}
          </p>
        </div>
        <PublishButton changes={changes} />
      </div>

      <Tabs defaultValue="edit">
        <TabsList>
          <TabsTrigger value="edit">Edit</TabsTrigger>
          <TabsTrigger value="preview">Preview</TabsTrigger>
        </TabsList>

        <TabsContent value="edit" className="flex flex-col gap-4">
          {tree.length === 0 ? (
            <EmptyState>
              The rulebook is empty. Add a section to begin — it becomes point 1.
            </EmptyState>
          ) : null}
          <RuleTree tree={tree} />
        </TabsContent>

        <TabsContent value="preview">
          {tree.length === 0 ? (
            <EmptyState>Nothing to preview yet.</EmptyState>
          ) : (
            <div className="rounded-lg border border-border bg-bg-elev p-4 sm:p-6">
              <RulebookView tree={tree} />
            </div>
          )}
        </TabsContent>
      </Tabs>
    </div>
  );
}

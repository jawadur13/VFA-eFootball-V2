import Link from "next/link";
import { loadPublished } from "@/server/admin/rulebook";
import { buildRulebook } from "@/lib/rulebook";
import { COMPETITION_META } from "@/lib/competitions";
import { RulebookView, RulebookContents } from "@/components/public/rulebook-view";
import { EmptyState } from "@/components/public/empty-state";
import { PageHeader } from "@/components/ui/page-header";

export const metadata = {
  title: "Rules & Regulations — VFA",
  description: "How VFA competitions are run, scored and decided.",
};

export default async function RulesPage() {
  const published = await loadPublished();
  const tree = buildRulebook(published.nodes);

  return (
    <div className="flex flex-col gap-8">
      <PageHeader
        title="Rules &amp; Regulations"
        description={
          <>
            How VFA competitions are run, scored and decided.{" "}
            {published.publishedAt
              ? ` Last updated ${new Date(published.publishedAt).toLocaleDateString()}.`
              : ""}
          </>
        }
      />

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {(
          Object.entries(COMPETITION_META) as [
            keyof typeof COMPETITION_META,
            (typeof COMPETITION_META)[keyof typeof COMPETITION_META],
          ][]
        ).map(([code, meta]) => (
          <div
            key={code}
            className="flex flex-col gap-1 rounded-xl bg-bg-elev shadow-e1 p-4"
          >
            <span
              style={{ color: meta.accentVar }}
              className="font-display text-lg font-bold"
            >
              {code}
            </span>
            <span className="text-body text-fg-muted">{meta.short}</span>
          </div>
        ))}
      </div>

      {tree.length === 0 ? (
        <EmptyState>
          The rulebook has not been published yet. Competition formats are described on
          each competition page in the meantime.
        </EmptyState>
      ) : (
        <div className="flex flex-col gap-8 lg:flex-row lg:items-start">
          <aside className="lg:sticky lg:top-20 lg:w-56 lg:shrink-0">
            <RulebookContents tree={tree} />
          </aside>
          <div className="min-w-0 flex-1">
            <RulebookView tree={tree} />
          </div>
        </div>
      )}

      <p className="text-body text-fg-muted">
        Full competition formats are described on each{" "}
        <Link href="/competitions" className="text-accent-blue hover:underline">
          competition page
        </Link>
        .
      </p>
    </div>
  );
}

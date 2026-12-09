import Link from "next/link";
import { PageContainer } from "@/components/ui/page-container";
import { getPublishedRulebook } from "@/server/public/content";
import { buildRulebook, countRules, filterRulebook, isPublication } from "@/lib/rulebook";
import { COMPETITION_META } from "@/lib/competitions";
import { RulebookView, RulebookContents } from "@/components/public/rulebook-view";
import { RulebookContentsPill } from "@/components/public/rulebook-nav";
import { BackToTop } from "@/components/ui/back-to-top";
import { formatDate } from "@/lib/labels";
import { EmptyState } from "@/components/public/empty-state";
import { PageHeader } from "@/components/ui/page-header";
import { FilterBar, SearchInput } from "@/components/ui/filters";
import { SearchNoMatches } from "@/components/ui/no-matches";

export const metadata = {
  title: "Rules & Regulations",
  description: "How VFA competitions are run, scored and decided.",
};

export async function RulesPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string }>;
}) {
  const q = ((await searchParams).q ?? "").trim();
  /*
    The cached read (tag `rules`), not the admin's `loadPublished`: an uncached
    read made this page render on every view (docs/18, "CPU first").
  */
  const row = await getPublishedRulebook();
  const published =
    row && isPublication(row.content)
      ? { nodes: row.content.nodes, publishedAt: row.publishedAt }
      : { nodes: [], publishedAt: null };
  const full = buildRulebook(published.nodes);

  /*
    Filtered on the server, not in the browser.

    The whole rulebook is over a megabyte of text, so shipping it to the
    browser to search it would double the page for a feature most visitors
    never touch. The read is cached, so a search is a filter over data
    already in memory — and the *response* to a search is small, because it
    only carries the rules that matched.

    It also means a search is a link: "the substitution rules" is a URL you
    can send someone.
  */
  const tree = filterRulebook(full, q);
  const found = countRules(tree);
  const total = countRules(full);

  return (
    <PageContainer kind="data">
      {/* As tall as the loading screen (web:min-h-dvh), so the footer does not jump when the rulebook streams in. */}
      <div className="flex flex-col gap-8 web:min-h-dvh">
        <PageHeader
          title="Rules &amp; Regulations"
          description={
            q ? (
              `${found} of ${total} rules match "${q}".`
            ) : (
              <>
                How VFA competitions are run, scored and decided.{" "}
                {published.publishedAt
                  ? ` Last updated ${formatDate(published.publishedAt)}.`
                  : ""}
              </>
            )
          }
        />

        <FilterBar params={["q"]} search={<SearchInput placeholder="Search the rulebook" className="sm:w-96" />} />

        {q ? null : (
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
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
                  className="text-subtitle font-display"
                >
                  {code}
                </span>
                <span className="text-body text-fg-muted">{meta.short}</span>
              </div>
            ))}
          </div>
        )}

        {tree.length === 0 && q && full.length > 0 ? (
          <SearchNoMatches query={q} noun="rules" />
        ) : tree.length === 0 ? (
          <EmptyState>
            The rulebook has not been published yet. Competition formats are described on each
            competition page in the meantime.
          </EmptyState>
        ) : (
          <div className="flex flex-col xl:flex-row xl:items-start xl:gap-12">
            {/*
              The contents twice, for two kinds of screen: a sticky pill that
              opens a sheet below `xl`, and a sticky side panel from `xl`,
              where the 45rem text column leaves room beside it.
            */}
            <RulebookContentsPill tree={tree} />
            <aside className="hidden xl:sticky xl:top-24 xl:flex xl:w-64 xl:shrink-0 xl:flex-col xl:gap-3">
              <RulebookContents tree={tree} />
              <BackToTop className="self-start" />
            </aside>
            <div className="min-w-0 max-w-[45rem] flex-1">
              <RulebookView tree={tree} />
            </div>
          </div>
        )}

        <p className="text-body text-fg-muted">
          Full competition formats are described on each{" "}
          <Link href="/competitions" className="items-center text-accent-blue hover:underline pointer-coarse:inline-flex pointer-coarse:min-h-11">
            competition page
          </Link>
          .
        </p>
      </div>
    </PageContainer>
  );
}

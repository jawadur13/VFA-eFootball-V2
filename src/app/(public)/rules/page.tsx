import Link from "next/link";
import { PageContainer } from "@/components/ui/page-container";
import { loadPublished } from "@/server/admin/rulebook";
import { buildRulebook, countRules, filterRulebook } from "@/lib/rulebook";
import { COMPETITION_META } from "@/lib/competitions";
import {
  RulebookView,
  RulebookContents,
  RulebookContentsFold,
} from "@/components/public/rulebook-view";
import { formatLeague } from "@/lib/league-time";
import { EmptyState } from "@/components/public/empty-state";
import { PageHeader } from "@/components/ui/page-header";
import { FilterBar, SearchInput } from "@/components/ui/filters";

export const metadata = {
  title: "Rules & Regulations",
  description: "How VFA competitions are run, scored and decided.",
};

export default async function RulesPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string }>;
}) {
  const q = ((await searchParams).q ?? "").trim();
  const published = await loadPublished();
  const full = buildRulebook(published.nodes);

  /*
    Filtered on the server, not in the browser.

    The whole rulebook is over a megabyte of text, so shipping it to the
    browser to search it would double the page for a feature most visitors
    never touch. `loadPublished` is cached, so a search is a filter over data
    already in memory — and the *response* to a search is small, because it
    only carries the rules that matched.

    It also means a search is a link: "the substitution rules" is a URL you
    can send someone.
  */
  const tree = filterRulebook(full, q);
  const found = countRules(tree);
  const total = countRules(full);

  return (
    <PageContainer kind="reading">
      <div className="flex flex-col gap-8">
        <PageHeader
          title="Rules &amp; Regulations"
          description={
            q ? (
              `${found} of ${total} rules match "${q}".`
            ) : (
              <>
                How VFA competitions are run, scored and decided.{" "}
                {published.publishedAt
                  ? ` Last updated ${formatLeague(published.publishedAt, "date")}.`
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

        {tree.length === 0 ? (
          <EmptyState>
            {q
              ? `No rule mentions "${q}". Try one word rather than a phrase — the search wants every word to appear.`
              : "The rulebook has not been published yet. Competition formats are described on each competition page in the meantime."}
          </EmptyState>
        ) : (
          <div className="flex flex-col gap-8 lg:flex-row lg:items-start">
            {/*
              Two renderings of the same list: folded on a phone, where it would
              otherwise push rule one below eighteen links, and a sticky column
              from 1024px where there is room beside the text. Duplicating
              eighteen links costs about a kilobyte and avoids fighting the
              browser's own styling of <details> at one width and not the other.
            */}
            <div className="lg:hidden">
              <RulebookContentsFold tree={tree} />
            </div>
            <aside className="hidden lg:sticky lg:top-20 lg:block lg:w-56 lg:shrink-0">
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
    </PageContainer>
  );
}

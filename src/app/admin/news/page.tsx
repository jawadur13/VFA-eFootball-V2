import { requireAdmin, can } from "@/server/auth";
import { authedClient } from "@/server/db";
import { NoAccess } from "@/components/admin/no-access";
import { NewsDialog } from "./news-dialog";
import { NewsTable } from "./news-table";
import { PageHeader } from "@/components/ui/page-header";
import { FilterBar, FilterSelect, SearchInput } from "@/components/ui/filters";
import { likePattern, parseListParams } from "@/lib/list-params";
import { SearchNoMatches } from "@/components/ui/no-matches";

export const metadata = { title: "News" };

/** Newest first, because the article you want is nearly always the last one. */
const SORTABLE = ["created_at", "title", "status", "published_at"] as const;

export default async function AdminNewsPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; status?: string; sort?: string; dir?: string }>;
}) {
  const actor = await requireAdmin();
  if (!can(actor, "news.manage")) return <NoAccess capability="news.manage" />;
  const supabase = await authedClient();

  const raw = await searchParams;
  const { q, sort, ascending } = parseListParams(raw, {
    sortable: SORTABLE,
    defaultDir: "desc",
  });

  let query = supabase
    .from("news")
    .select("id, title, status, published_at, created_at, excerpt, cover_url, body");

  // The excerpt too: a headline is easy to forget, the standfirst less so.
  if (q) {
    const pattern = likePattern(q);
    query = query.or(`title.ilike.${pattern},excerpt.ilike.${pattern}`);
  }
  if (raw.status === "draft" || raw.status === "published") {
    query = query.eq("status", raw.status);
  }

  // `all`: every article, unfiltered, so an empty search result can tell
  // "nothing matched" from "there is nothing yet".
  const [{ data: articles }, { count: all }] = await Promise.all([
    query.order(sort, { ascending, nullsFirst: false }),
    supabase.from("news").select("id", { count: "exact", head: true }),
  ]);
  const hasAny = (all ?? 0) > 0;
  const filtered = Boolean(q || raw.status);

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="News"
        description={
          <>
            {articles?.length ?? 0} article{articles?.length === 1 ? "" : "s"}
            {filtered ? " matching" : ""}
          </>
        }
        action={<NewsDialog />}
      />

      <FilterBar params={["q", "status"]} search={<SearchInput placeholder="Search headlines" />}>
        <FilterSelect
          param="status"
          allLabel="Drafts and published"
          label="Status"
          options={[
            { value: "draft", label: "Drafts only" },
            { value: "published", label: "Published only" },
          ]}
        />
      </FilterBar>

      {q && hasAny && (articles ?? []).length === 0 ? (
        <SearchNoMatches query={q} noun="articles" filtered={Boolean(raw.status)} />
      ) : (
        <NewsTable
          articles={articles ?? []}
          filtered={filtered && hasAny}
          sort={{ key: sort, dir: ascending ? "asc" : "desc" }}
        />
      )}
    </div>
  );
}

import { requireAdmin, can } from "@/server/auth";
import { authedClient } from "@/server/db";
import { NoAccess } from "@/components/admin/no-access";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { formatLeague } from "@/lib/league-time";
import { NewsDialog } from "./news-dialog";
import { DeleteButton } from "@/components/delete-button";
import { deleteNews } from "./actions";
import { PageHeader } from "@/components/ui/page-header";
import {
  FilterBar,
  FilterSelect,
  SearchInput,
  SortHeader,
} from "@/components/ui/filters";
import { EmptyState } from "@/components/public/empty-state";
import { likePattern, parseListParams } from "@/lib/list-params";

export const metadata = { title: "News — VFA Admin" };

const dateFmt = {
  format: (value: string | Date) => formatLeague(value, "date"),
};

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

  const { data: articles } = await query.order(sort, { ascending, nullsFirst: false });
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

      <FilterBar params={["q", "status"]}>
        <SearchInput placeholder="Search headlines" />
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

      <div className="overflow-x-auto rounded-xl bg-bg-elev shadow-e1">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>
                <SortHeader field="title">Title</SortHeader>
              </TableHead>
              <TableHead className="w-28">
                <SortHeader field="status">Status</SortHeader>
              </TableHead>
              <TableHead className="w-32">
                <SortHeader field="created_at">Date</SortHeader>
              </TableHead>
              <TableHead className="w-24 sticky right-0 bg-bg-elev shadow-[-8px_0_8px_-8px_rgba(0,0,0,.4)] text-right">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {articles && articles.length > 0 ? (
              articles.map((a) => (
                <TableRow key={a.id}>
                  <TableCell className="font-medium text-fg">{a.title}</TableCell>
                  <TableCell>
                    {a.status === "published" ? (
                      <span className="rounded-full bg-success/15 px-2 py-0.5 text-small font-medium text-success">
                        Published
                      </span>
                    ) : (
                      <span className="rounded-full bg-bg-hover px-2 py-0.5 text-small font-medium text-fg-muted">
                        Draft
                      </span>
                    )}
                  </TableCell>
                  <TableCell className="text-fg-muted tnum">
                    {dateFmt.format(new Date(a.published_at ?? a.created_at))}
                  </TableCell>
                  <TableCell className="sticky right-0 bg-bg-elev shadow-[-8px_0_8px_-8px_rgba(0,0,0,.4)]">
                    <div className="flex justify-end gap-1">
                      <NewsDialog
                        article={{
                          id: a.id,
                          title: a.title,
                          body: a.body,
                          excerpt: a.excerpt,
                          cover_url: a.cover_url,
                          status: a.status,
                        }}
                      />
                      <DeleteButton
                        action={deleteNews}
                        id={a.id}
                        label={a.title}
                        description="This permanently removes the article."
                      />
                    </div>
                  </TableCell>
                </TableRow>
              ))
            ) : (
              <TableRow>
                <TableCell colSpan={4} className="p-0">
                  <EmptyState>
                    {filtered
                      ? "No article matches that. Try a shorter search, or clear the filters."
                      : "No articles yet. Publish one to feature it on the site."}
                  </EmptyState>
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </div>
    </div>
  );
}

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
import { NewsDialog } from "./news-dialog";
import { DeleteButton } from "@/components/delete-button";
import { deleteNews } from "./actions";

export const metadata = { title: "News — VFA Admin" };

const dateFmt = new Intl.DateTimeFormat("en-GB", {
  day: "2-digit",
  month: "short",
  year: "numeric",
});

export default async function AdminNewsPage() {
  const actor = await requireAdmin();
  if (!can(actor, "news.manage")) return <NoAccess capability="news.manage" />;
  const supabase = await authedClient();

  const { data: articles } = await supabase
    .from("news")
    .select("id, title, status, published_at, created_at, excerpt, cover_url, body")
    .order("created_at", { ascending: false });

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-bold text-fg">News</h1>
          <p className="text-sm text-fg-muted">
            {articles?.length ?? 0} article
            {articles?.length === 1 ? "" : "s"}
          </p>
        </div>
        <NewsDialog />
      </div>

      <div className="overflow-x-auto rounded-lg border border-border bg-bg-elev">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Title</TableHead>
              <TableHead className="w-28">Status</TableHead>
              <TableHead className="w-32">Date</TableHead>
              <TableHead className="w-24 text-right">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {articles && articles.length > 0 ? (
              articles.map((a) => (
                <TableRow key={a.id}>
                  <TableCell className="font-medium text-fg">
                    {a.title}
                  </TableCell>
                  <TableCell>
                    {a.status === "published" ? (
                      <span className="rounded-full bg-success/15 px-2 py-0.5 text-xs font-medium text-success">
                        Published
                      </span>
                    ) : (
                      <span className="rounded-full bg-bg-hover px-2 py-0.5 text-xs font-medium text-fg-muted">
                        Draft
                      </span>
                    )}
                  </TableCell>
                  <TableCell className="text-fg-muted tnum">
                    {dateFmt.format(new Date(a.published_at ?? a.created_at))}
                  </TableCell>
                  <TableCell>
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
                <TableCell colSpan={4} className="py-10 text-center text-fg-muted">
                  No articles yet. Publish one to feature it on the site.
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </div>
    </div>
  );
}

import { Badge } from "@/components/ui/badge";
import { ResponsiveTable, type Column } from "@/components/ui/responsive-table";
import type { SortState } from "@/components/ui/responsive-table.logic";
import { SortHeader } from "@/components/ui/filters";
import { DeleteButton } from "@/components/delete-button";
import { ListCard } from "@/components/admin/list-card";
import { formatDate, statusLabel } from "@/lib/labels";
import { NewsDialog } from "./news-dialog";
import { deleteNews } from "./actions";

export type NewsRow = {
  id: string;
  title: string;
  status: "draft" | "published";
  published_at: string | null;
  created_at: string;
  excerpt: string | null;
  cover_url: string | null;
  body: string;
};

function StatusBadge({ article }: { article: NewsRow }) {
  return (
    <Badge variant={article.status === "published" ? "success" : "secondary"}>
      {statusLabel(article.status)}
    </Badge>
  );
}

/** When it went out, or — for a draft — when it was started. */
const dateOf = (article: NewsRow) => formatDate(article.published_at ?? article.created_at);

function Actions({ article }: { article: NewsRow }) {
  return (
    <>
      <NewsDialog
        article={{
          id: article.id,
          title: article.title,
          body: article.body,
          excerpt: article.excerpt,
          cover_url: article.cover_url,
          status: article.status,
        }}
      />
      <DeleteButton
        action={deleteNews}
        id={article.id}
        label={article.title}
        description="This permanently removes the article."
      />
    </>
  );
}

const COLUMNS: Column<NewsRow>[] = [
  {
    key: "title",
    priority: 1,
    header: <SortHeader field="title">Title</SortHeader>,
    // Headlines run long; let them wrap instead of pushing the actions off.
    cell: (article) => (
      <span className="block max-w-[28rem] font-medium whitespace-normal text-fg">
        {article.title}
      </span>
    ),
  },
  {
    key: "status",
    priority: 2,
    header: <SortHeader field="status">Status</SortHeader>,
    cell: (article) => <StatusBadge article={article} />,
  },
  {
    key: "created_at",
    priority: 3,
    header: <SortHeader field="created_at">Date</SortHeader>,
    cell: (article) => <span className="text-fg-muted">{dateOf(article)}</span>,
  },
  {
    key: "actions",
    priority: 1,
    align: "right",
    header: "Actions",
    cell: (article) => (
      <div className="flex justify-end gap-1">
        <Actions article={article} />
      </div>
    ),
  },
];

export function NewsTable({
  articles,
  filtered,
  sort,
}: {
  articles: NewsRow[];
  filtered: boolean;
  sort?: SortState;
}) {
  return (
    <ResponsiveTable
      caption="News articles"
      columns={COLUMNS}
      rows={articles}
      rowKey={(article) => article.id}
      sort={sort}
      cardBreakpoint="md"
      emptyText={
        filtered
          ? "No article matches that. Try a shorter search, or clear the filters."
          : "No articles yet. Publish one to feature it on the site."
      }
      renderCard={(article) => (
        <ListCard
          title={article.title}
          badge={<StatusBadge article={article} />}
          meta={dateOf(article)}
          actions={<Actions article={article} />}
        />
      )}
    />
  );
}

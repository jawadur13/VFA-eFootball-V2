import Link from "next/link";
import { RemoteImage } from "@/components/public/remote-image";
import { listNews } from "@/server/public/content";
import { EmptyState } from "@/components/public/empty-state";
import { PageHeader } from "@/components/ui/page-header";

export const metadata = { title: "News — VFA" };

function formatDate(iso: string | null) {
  if (!iso) return "";
  return new Date(iso).toLocaleDateString("en-GB", {
    day: "numeric",
    month: "long",
    year: "numeric",
  });
}

export default async function NewsPage() {
  const articles = await listNews();
  const [lead, ...rest] = articles;

  return (
    <div className="flex flex-col gap-6">
      <PageHeader title="News" description="Announcements and reports from the VFA." />

      {articles.length === 0 ? (
        <EmptyState>No articles published yet.</EmptyState>
      ) : (
        <div className="flex flex-col gap-6">
          <Link
            href={`/news/${lead.slug}`}
            className="flex flex-col gap-3 rounded-xl bg-bg-elev shadow-e1 p-5 transition-colors hover:bg-bg-hover"
          >
            {lead.coverUrl ? (
              <RemoteImage
                src={lead.coverUrl}
                alt=""
                width={1200}
                height={675}
                priority
                sizes="(max-width: 1024px) 100vw, 800px"
                className="aspect-video w-full rounded-lg object-cover"
              />
            ) : null}
            <span className="text-small text-fg-subtle">
              {formatDate(lead.publishedAt)}
            </span>
            <h2 className="font-display text-2xl font-bold text-fg">{lead.title}</h2>
            {lead.excerpt ? <p className="text-fg-body">{lead.excerpt}</p> : null}
          </Link>

          {rest.length > 0 ? (
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {rest.map((article) => (
                <Link
                  key={article.id}
                  href={`/news/${article.slug}`}
                  className="flex flex-col gap-2 rounded-xl bg-bg-elev shadow-e1 p-4 transition-colors hover:bg-bg-hover"
                >
                  {article.coverUrl ? (
                    <RemoteImage
                      src={article.coverUrl}
                      alt=""
                      width={600}
                      height={338}
                      sizes="(max-width: 640px) 100vw, 320px"
                      className="aspect-video w-full rounded-md object-cover"
                    />
                  ) : null}
                  <span className="text-small text-fg-subtle">
                    {formatDate(article.publishedAt)}
                  </span>
                  <h3 className="font-display font-bold text-fg">{article.title}</h3>
                  {article.excerpt ? (
                    <p className="line-clamp-3 text-body text-fg-muted">
                      {article.excerpt}
                    </p>
                  ) : null}
                </Link>
              ))}
            </div>
          ) : null}
        </div>
      )}
    </div>
  );
}

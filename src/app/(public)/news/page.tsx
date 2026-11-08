import Link from "next/link";
import { PageContainer } from "@/components/ui/page-container";
import { RemoteImage } from "@/components/public/remote-image";
import { listNews } from "@/server/public/content";
import { EmptyState } from "@/components/public/empty-state";
import { PageHeader } from "@/components/ui/page-header";
import { FilterBar, SearchInput } from "@/components/ui/filters";
import { matchesText } from "@/lib/filter";
import { formatLeague } from "@/lib/league-time";

export const metadata = { title: "News" };

function formatDate(iso: string | null) {
  if (!iso) return "";
  return formatLeague(iso, "date");
}

export default async function NewsPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string }>;
}) {
  const q = ((await searchParams).q ?? "").trim();
  const all = await listNews();

  // The standfirst as well as the headline — a headline is easy to forget.
  const articles = all.filter((article) =>
    matchesText([article.title, article.excerpt], q),
  );
  const [lead, ...rest] = articles;

  return (
    <PageContainer kind="data">
      <div className="flex flex-col gap-6">
        <PageHeader
          title="News"
          description={
            q
              ? `${articles.length} of ${all.length} articles.`
              : "Announcements and reports from the VFA."
          }
        />

        <FilterBar params={["q"]} search={<SearchInput placeholder="Search news" />} />

        {articles.length === 0 ? (
          <EmptyState>
            {q ? (
              "No article matches that. Try a shorter search."
            ) : (
              <>
                No articles published yet.{" "}
                <Link href="/results" className="text-accent-blue hover:underline">
                  The latest results
                </Link>{" "}
                are the story for now.
              </>
            )}
          </EmptyState>
        ) : (
          <div className="flex flex-col gap-6">
            <Link
              href={`/news/${lead.slug}`}
              data-slot="news-card"
              className="flex flex-col gap-3 rounded-xl bg-bg-elev shadow-e1 p-5 transition-colors hover:bg-bg-hover"
            >
              {lead.coverUrl ? (
                <RemoteImage
                  src={lead.coverUrl}
                  alt=""
                  width={1200}
                  height={675}
                  preload
                  sizes="(max-width: 1024px) 100vw, 800px"
                  className="aspect-video w-full rounded-lg object-cover"
                />
              ) : null}
              <span className="text-small text-fg-subtle">
                {formatDate(lead.publishedAt)}
              </span>
              <h2 className="text-title font-display text-fg">{lead.title}</h2>
              {lead.excerpt ? <p className="text-fg-body">{lead.excerpt}</p> : null}
            </Link>

            {rest.length > 0 ? (
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {rest.map((article) => (
                  <Link
                    key={article.id}
                    data-slot="news-card"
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
                    <h3 className="text-subtitle font-display text-fg">{article.title}</h3>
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
    </PageContainer>
  );
}

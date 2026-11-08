import { ScreenTitle } from "@/components/app-shell/screen-title";
import { PageContainer } from "@/components/ui/page-container";
import { Breadcrumbs } from "@/components/web-shell/breadcrumbs";
import { atLeastOne } from "@/lib/static-params";
import { JsonLd } from "@/components/json-ld";
import { newsArticle } from "@/lib/structured-data";
import { listNews } from "@/server/public/content";
import Link from "next/link";
import { RemoteImage } from "@/components/public/remote-image";
import { Markdown } from "@/components/markdown";
import { notFound } from "next/navigation";
import { getArticle } from "@/server/public/content";
import { DEFAULT_OG_IMAGE, OG_BASE } from "@/lib/og";
import { formatLeague } from "@/lib/league-time";

export async function generateStaticParams() {
  return atLeastOne((await listNews()).map((article) => ({ slug: article.slug })), "slug");
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const article = await getArticle(slug);
  if (!article) return { title: "Article" };
  return {
    title: `${article.title}`,
    description: article.excerpt ?? undefined,
    openGraph: {
      ...OG_BASE,
      title: article.title,
      description: article.excerpt ?? undefined,
      type: "article",
      images: [article.cover_url ?? DEFAULT_OG_IMAGE],
    },
  };
}

export default async function ArticlePage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const article = await getArticle(slug);
  if (!article) notFound();

  const publishedAt = article.published_at
    ? formatLeague(article.published_at, "date")
    : null;

  return (
    <PageContainer kind="reading">
      <article className="mx-auto flex w-full max-w-3xl flex-col gap-6">
        <ScreenTitle title={article.title} />
        <Breadcrumbs items={[{ label: "News", href: "/news" }, { label: article.title }]} />
        <JsonLd
          data={newsArticle({
            title: article.title,
            slug,
            excerpt: article.excerpt,
            coverUrl: article.cover_url,
            publishedAt: article.published_at,
            authorName: article.profiles?.display_name,
          })}
        />
        <Link href="/news" className="text-body text-fg-muted hover:text-fg">
          ← All news
        </Link>

        <header className="flex flex-col gap-2">
          <h1 className="text-title font-display break-words text-fg sm:text-display">{article.title}</h1>
          <div className="flex flex-wrap items-center gap-2 text-body text-fg-subtle">
            {publishedAt ? <span>{publishedAt}</span> : null}
            {article.profiles?.display_name ? (
              <>
                <span aria-hidden>·</span>
                <span>{article.profiles.display_name}</span>
              </>
            ) : null}
          </div>
        </header>

        {article.cover_url ? (
          <RemoteImage
            src={article.cover_url}
            alt=""
            width={1200}
            height={675}
            preload
            sizes="(max-width: 768px) 100vw, 768px"
            className="aspect-video w-full rounded-xl object-cover"
          />
        ) : null}

        {/* Bodies are markdown (D25/D41), rendered by the same component the
            editor previews with — and with no HTML path at all, so a pasted
            <script> is words. */}
        <Markdown source={article.body} rich className="gap-4 leading-relaxed" />
      </article>
    </PageContainer>
  );
}

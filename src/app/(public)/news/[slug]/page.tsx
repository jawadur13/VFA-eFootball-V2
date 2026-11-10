import { ScreenTitle } from "@/components/app-shell/screen-title";
import { PageContainer } from "@/components/ui/page-container";
import { Breadcrumbs } from "@/components/web-shell/breadcrumbs";
import { atLeastOne } from "@/lib/static-params";
import { JsonLd } from "@/components/json-ld";
import { newsArticle } from "@/lib/structured-data";
import { listNews, getNameIndex } from "@/server/public/content";
import Link from "next/link";
import { RemoteImage } from "@/components/public/remote-image";
import { MarkdownBlocks } from "@/components/markdown";
import { parseMarkdown } from "@/lib/markdown";
import { linkNames, scanNames } from "@/lib/name-links";
import { latestSeasonCard } from "@/lib/club-season-card";
import { ArticleClubCard } from "@/components/public/article-club-card";
import { getClubHistory, listTeams } from "@/server/public/teams";
import { notFound } from "next/navigation";
import { getArticle } from "@/server/public/content";
import { DEFAULT_OG_IMAGE, OG_BASE } from "@/lib/og";
import { formatDate } from "@/lib/labels";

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

  // Recent stories for the side panel: the list is already loaded (and cached)
  // for generateStaticParams, so this is no new read.
  const more = (await listNews())
    .filter((other) => other.slug !== slug)
    .slice(0, 5);

  /*
    Names in the body become links while the article renders on the server, from
    a cached index of players and clubs. That keeps the page static (nothing is
    read per request) and puts the links in the HTML itself: no JavaScript, no
    name list sent to the browser, and crawlers see them.
  */
  const names = await getNameIndex();
  const { blocks, clubs: bodyClubs } = linkNames(parseMarkdown(article.body, true), names);

  // "About one club": exactly one club is named across the headline and body.
  const aboutClubs = new Map(bodyClubs.map((c) => [c.href, c]));
  for (const hit of scanNames(article.title, names)) {
    if (hit.entry.kind === "club") aboutClubs.set(hit.entry.href, hit.entry);
  }
  let clubCard: { club: { name: string; slug: string; logoUrl: string | null }; card: NonNullable<ReturnType<typeof latestSeasonCard>> } | null = null;
  if (aboutClubs.size === 1) {
    const [entry] = [...aboutClubs.values()];
    const team = (await listTeams()).find((t) => `/teams/${t.slug}` === entry.href);
    if (team) {
      const card = latestSeasonCard((await getClubHistory(team.id)).seasons);
      if (card) clubCard = { club: { name: team.name, slug: team.slug, logoUrl: team.logoUrl }, card };
    }
  }

  const publishedAt = article.published_at
    ? formatDate(article.published_at)
    : null;

  return (
    <PageContainer kind="reading" className="relative">
      <article className="flex w-full flex-col gap-6">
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
            sizes="(max-width: 720px) 100vw, 720px"
            className="aspect-video w-full rounded-xl object-cover"
          />
        ) : null}

        {/* Bodies are markdown (D25/D41), rendered by the same component the
            editor previews with — and with no HTML path at all, so a pasted
            <script> is words. */}
        <MarkdownBlocks blocks={blocks} className="gap-4 leading-relaxed" />

        {clubCard ? <ArticleClubCard club={clubCard.club} card={clubCard.card} /> : null}
      </article>

      {/* From xl there is room in the right margin of the 720px column: a
          sticky list of other stories, out of the way of the text. */}
      {more.length > 0 ? (
        <aside
          aria-labelledby="more-news"
          className="absolute inset-y-0 left-full ml-2 hidden w-52 xl:block"
        >
          <div className="sticky top-24 flex flex-col gap-3">
            <h2 id="more-news" className="text-subtitle font-display text-fg">
              More news
            </h2>
            <ul className="flex flex-col gap-1">
              {more.map((other) => (
                <li key={other.id}>
                  <Link
                    href={`/news/${other.slug}`}
                    className="flex flex-col gap-0.5 rounded-md p-2 transition-colors hover:bg-bg-hover"
                  >
                    <span className="text-small text-fg-subtle">
                      {other.publishedAt ? formatDate(other.publishedAt) : ""}
                    </span>
                    <span className="line-clamp-3 text-body text-fg">{other.title}</span>
                  </Link>
                </li>
              ))}
            </ul>
            <Link href="/news" className="px-2 text-body text-accent-blue hover:underline">
              All news →
            </Link>
          </div>
        </aside>
      ) : null}
    </PageContainer>
  );
}

import Link from "next/link";
import { notFound } from "next/navigation";
import { getArticle } from "@/server/public/content";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const article = await getArticle(slug);
  if (!article) return { title: "Article — VFA" };
  return {
    title: `${article.title} — VFA`,
    description: article.excerpt ?? undefined,
    openGraph: {
      title: article.title,
      description: article.excerpt ?? undefined,
      type: "article",
      images: article.cover_url ? [article.cover_url] : undefined,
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
    ? new Date(article.published_at).toLocaleDateString("en-GB", {
        day: "numeric",
        month: "long",
        year: "numeric",
      })
    : null;

  // Bodies are markdown (D25/D41). The shared renderer arrives with the editor
  // in R4-3; until then paragraphs are split on blank lines.
  const paragraphs = article.body.split(/\n{2,}/).filter(Boolean);

  return (
    <article className="mx-auto flex w-full max-w-3xl flex-col gap-6">
      <Link href="/news" className="text-sm text-fg-muted hover:text-fg">
        ← All news
      </Link>

      <header className="flex flex-col gap-2">
        <h1 className="font-display text-3xl font-bold text-fg sm:text-4xl">
          {article.title}
        </h1>
        <div className="flex flex-wrap items-center gap-2 text-sm text-fg-subtle">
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
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={article.cover_url}
          alt=""
          className="aspect-video w-full rounded-xl object-cover"
        />
      ) : null}

      <div className="flex flex-col gap-4 leading-relaxed text-fg-body">
        {paragraphs.map((paragraph, index) => (
          <p key={index}>{paragraph}</p>
        ))}
      </div>
    </article>
  );
}

import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { createClient } from "@/utils/supabase/server";

const dateFmt = new Intl.DateTimeFormat("en-GB", {
  day: "numeric",
  month: "long",
  year: "numeric",
});

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const supabase = await createClient();
  const { data } = await supabase
    .from("news")
    .select("title, excerpt")
    .eq("slug", slug)
    .eq("status", "published")
    .maybeSingle();
  return {
    title: `${data?.title ?? "Article"} — VFA`,
    description: data?.excerpt ?? undefined,
  };
}

export default async function NewsArticlePage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const supabase = await createClient();

  const { data: article } = await supabase
    .from("news")
    .select("title, body, excerpt, cover_url, published_at, author_id")
    .eq("slug", slug)
    .eq("status", "published")
    .maybeSingle();

  if (!article) notFound();

  const { data: author } = article.author_id
    ? await supabase
        .from("profiles")
        .select("display_name")
        .eq("id", article.author_id)
        .maybeSingle()
    : { data: null };

  const paragraphs = article.body
    .split(/\n{2,}/)
    .map((p) => p.trim())
    .filter(Boolean);

  return (
    <article className="mx-auto flex w-full max-w-3xl flex-col gap-6 py-8">
      <Link
        href="/news"
        className="inline-flex items-center gap-1.5 text-sm text-fg-muted transition-colors hover:text-fg"
      >
        <ArrowLeft className="size-4" />
        All news
      </Link>

      <header className="flex flex-col gap-3">
        <h1 className="font-display text-3xl font-bold text-fg sm:text-4xl">
          {article.title}
        </h1>
        <div className="flex flex-wrap items-center gap-2 text-sm text-fg-subtle">
          {article.published_at ? (
            <time dateTime={article.published_at}>
              {dateFmt.format(new Date(article.published_at))}
            </time>
          ) : null}
          {author?.display_name ? (
            <>
              <span aria-hidden>·</span>
              <span>{author.display_name}</span>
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

      <div className="flex flex-col gap-4 text-fg-body leading-relaxed">
        {paragraphs.map((p, i) => (
          <p key={i}>{p}</p>
        ))}
      </div>
    </article>
  );
}

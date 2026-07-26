import Link from "next/link";
import { createClient } from "@/utils/supabase/server";

export const metadata = {
  title: "News — VFA",
  description: "The latest from the Virtual Football Association.",
};

const dateFmt = new Intl.DateTimeFormat("en-GB", {
  day: "numeric",
  month: "long",
  year: "numeric",
});

export default async function NewsListPage() {
  const supabase = await createClient();

  const { data: articles } = await supabase
    .from("news")
    .select("id, title, slug, excerpt, cover_url, published_at")
    .eq("status", "published")
    .order("published_at", { ascending: false });

  const posts = articles ?? [];
  const [lead, ...rest] = posts;

  return (
    <div className="flex flex-col gap-8 py-8">
      <header className="flex flex-col gap-1">
        <h1 className="font-display text-3xl font-bold text-fg">News</h1>
        <p className="text-fg-muted">
          The latest from the Virtual Football Association.
        </p>
      </header>

      {posts.length === 0 ? (
        <div className="rounded-lg border border-border bg-bg-elev py-16 text-center text-fg-muted">
          No news published yet. Check back soon.
        </div>
      ) : (
        <>
          {/* Lead story */}
          <Link
            href={`/news/${lead.slug}`}
            className="group grid overflow-hidden rounded-xl border border-border bg-bg-elev transition-colors hover:bg-bg-hover md:grid-cols-2"
          >
            {lead.cover_url ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={lead.cover_url}
                alt=""
                className="aspect-video w-full object-cover md:aspect-auto md:h-full"
              />
            ) : (
              <div className="aspect-video w-full bg-gradient-to-br from-[var(--brand-primary-2)] to-[var(--bg-elev)] md:aspect-auto md:h-full" />
            )}
            <div className="flex flex-col justify-center gap-3 p-6 md:p-8">
              {lead.published_at ? (
                <span className="text-xs font-medium uppercase tracking-wide text-fg-subtle">
                  {dateFmt.format(new Date(lead.published_at))}
                </span>
              ) : null}
              <h2 className="font-display text-2xl font-bold text-fg group-hover:text-accent-blue">
                {lead.title}
              </h2>
              {lead.excerpt ? (
                <p className="line-clamp-3 text-fg-muted">{lead.excerpt}</p>
              ) : null}
            </div>
          </Link>

          {/* Remaining stories */}
          {rest.length > 0 ? (
            <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {rest.map((n) => (
                <Link
                  key={n.id}
                  href={`/news/${n.slug}`}
                  className="group flex flex-col overflow-hidden rounded-lg border border-border bg-bg-elev transition-colors hover:bg-bg-hover"
                >
                  {n.cover_url ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={n.cover_url}
                      alt=""
                      className="aspect-video w-full object-cover"
                    />
                  ) : (
                    <div className="aspect-video w-full bg-gradient-to-br from-[var(--brand-primary-2)] to-[var(--bg-elev)]" />
                  )}
                  <div className="flex flex-col gap-2 p-4">
                    {n.published_at ? (
                      <span className="text-xs font-medium uppercase tracking-wide text-fg-subtle">
                        {dateFmt.format(new Date(n.published_at))}
                      </span>
                    ) : null}
                    <h3 className="font-medium text-fg group-hover:text-accent-blue">
                      {n.title}
                    </h3>
                    {n.excerpt ? (
                      <p className="line-clamp-2 text-sm text-fg-muted">
                        {n.excerpt}
                      </p>
                    ) : null}
                  </div>
                </Link>
              ))}
            </div>
          ) : null}
        </>
      )}
    </div>
  );
}

import Link from "next/link";
import { RemoteImage } from "@/components/public/remote-image";
import { formatDate } from "@/lib/labels";
import { cn } from "@/lib/utils";

type Article = {
  slug: string;
  title: string;
  excerpt: string | null;
  coverUrl: string | null;
  publishedAt: string | null;
};

/**
 * One news story, three shapes (spec H2).
 *
 * - `featured`: the lead of /news. A wide cropped band (anchored to the bottom, away from the headline most covers carry at the top), then the title.
 * - `row`: the compact list. A fixed 16:9 thumbnail on the left, text beside.
 * - `tile`: a card in a grid (the home page's "Latest news").
 *
 * The cover is a cropped band and always `alt=""`: the headline is on the card
 * as text, once, so a screen reader and a sighted reader both get it a single
 * time rather than once from the picture and once from the words. Without a
 * cover the card keeps its shape: a neutral placeholder holds the same box,
 * so the list never jumps between stories with and without a picture.
 */
export function NewsCard({
  article,
  variant,
  priority = false,
  className,
}: {
  article: Article;
  variant: "featured" | "row" | "tile";
  /** The first card on a page: loads its image early. */
  priority?: boolean;
  className?: string;
}) {
  const date = article.publishedAt ? formatDate(article.publishedAt) : null;
  const href = `/news/${article.slug}`;

  const image = (width: number, height: number, sizes: string, box: string) =>
    article.coverUrl ? (
      <RemoteImage
        src={article.coverUrl}
        alt=""
        width={width}
        height={height}
        sizes={sizes}
        preload={priority}
        className={cn("w-full object-cover object-bottom", box)}
      />
    ) : (
      <div aria-hidden="true" className={cn("w-full bg-bg-hover", box)} />
    );

  if (variant === "row") {
    return (
      <Link
        href={href}
        data-slot="news-card"
        className={cn(
          "group flex items-start gap-4 rounded-xl bg-bg-elev p-3 shadow-e1 transition-colors hover:bg-bg-hover sm:p-4",
          className,
        )}
      >
        <div className="w-28 shrink-0 overflow-hidden rounded-md sm:w-48">
          {image(320, 180, "(max-width: 640px) 112px, 192px", "aspect-video")}
        </div>
        <div className="flex min-w-0 flex-1 flex-col gap-1">
          {date ? <span className="text-small text-fg-subtle">{date}</span> : null}
          <h3 className="text-body font-display font-medium break-words text-fg group-hover:underline sm:text-subtitle">
            {article.title}
          </h3>
          {article.excerpt ? (
            <p className="line-clamp-2 hidden text-body text-fg-muted sm:block">{article.excerpt}</p>
          ) : null}
        </div>
      </Link>
    );
  }

  if (variant === "tile") {
    return (
      <Link
        href={href}
        data-slot="news-card"
        className={cn(
          "group flex flex-col gap-3 overflow-hidden rounded-xl bg-bg-elev p-4 shadow-e1 transition-colors hover:bg-bg-hover",
          className,
        )}
      >
        <div className="overflow-hidden rounded-md">
          {image(600, 240, "(max-width: 640px) 100vw, 320px", "aspect-[5/2]")}
        </div>
        <div className="flex flex-col gap-1">
          {date ? <span className="text-small text-fg-subtle">{date}</span> : null}
          <h3 className="text-subtitle font-display text-fg group-hover:underline">{article.title}</h3>
          {article.excerpt ? (
            <p className="line-clamp-2 text-body text-fg-muted">{article.excerpt}</p>
          ) : null}
        </div>
      </Link>
    );
  }

  return (
    <Link
      href={href}
      data-slot="news-card"
      className={cn(
        "group flex flex-col overflow-hidden rounded-xl bg-bg-elev shadow-e1 transition-colors hover:bg-bg-hover lg:flex-row",
        className,
      )}
    >
      <div className="overflow-hidden lg:w-3/5 lg:shrink-0">
        {image(
          1200,
          514,
          "(max-width: 1024px) 100vw, 60vw",
          "aspect-[5/2] sm:aspect-[3/1] lg:h-full lg:min-h-72",
        )}
      </div>
      <div className="flex flex-col gap-2 p-5 lg:justify-center lg:p-8">
        {date ? <span className="text-small text-fg-subtle">{date}</span> : null}
        <h2 className="text-title font-display break-words text-fg group-hover:underline sm:text-display">
          {article.title}
        </h2>
        {article.excerpt ? (
          <p className="line-clamp-4 max-w-prose text-fg-body">{article.excerpt}</p>
        ) : null}
      </div>
    </Link>
  );
}

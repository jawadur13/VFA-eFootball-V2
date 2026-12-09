import type { MetadataRoute } from "next";
import { LINK_PREVIEW_BOTS } from "@/lib/crawlers";

/**
 * Crawlers off, at the owner's request (Dec 2026).
 *
 * Every crawler visit rendered a page on Vercel, and the sitemap pointed them
 * at more than 1,500 of them. That CPU paused the hosting account
 * (docs/18, "CPU first"). The site gives up its place in search results.
 *
 * Link-preview bots stay allowed, so a link posted in the official group or on
 * social media still shows its title, description and image. They fetch one
 * page when a link is shared, not the whole site.
 *
 * `robots.txt` is a request, not a lock: a bot that ignores it is not stopped
 * here. Every page also says `noindex, nofollow` (the root layout's metadata
 * and the `X-Robots-Tag` header in next.config.ts).
 */
export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      { userAgent: LINK_PREVIEW_BOTS, allow: "/" },
      { userAgent: "*", disallow: "/" },
    ],
  };
}

import type { NextConfig } from "next";
import { securityHeaders } from "./src/lib/security-headers";
import { filteredRewrites } from "./src/lib/filtered-routes";

const nextConfig: NextConfig = {
  /**
   * Cache Components (Next 16). Everything is dynamic unless it opts in with
   * "use cache", so the public read layer in src/server/public/* is cached and
   * tagged, and admin actions expire exactly the tags they touch.
   */
  cacheComponents: true,

  /**
   * A list page with a filter in its query goes to its `/filtered` twin, so the
   * plain page can be prerendered (src/lib/filtered-routes.ts). `beforeFiles`,
   * because the plain page exists and would otherwise win.
   */
  async rewrites() {
    return { beforeFiles: filteredRewrites(), afterFiles: [], fallback: [] };
  },

  /** Framing, sniffing and CSP headers. The CSP is report-only: see src/lib/security-headers.ts. */
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          ...securityHeaders(process.env.NEXT_PUBLIC_SUPABASE_URL),
          /*
            Crawlers off (src/app/robots.ts). The header covers what the page
            metadata cannot: images, the manifest and anything else that is not
            HTML. Link-preview bots ignore it, so shared links keep their card.
          */
          { key: "X-Robots-Tag", value: "noindex, nofollow" },
        ],
      },
      {
        /*
          Logos, app icons and sponsor marks keep their file names when they
          change, so they cannot be cached for good. A day, then served stale
          while the browser checks, so a return visit asks for none of them
          (docs/18, speed phase 5).
        */
        source: "/:dir(logos|icons|sponsors)/:path*",
        headers: [{ key: "Cache-Control", value: "public, max-age=86400, stale-while-revalidate=604800" }],
      },
    ];
  },

  images: {
    /**
     * Remote images are blocked unless allow-listed, so an admin pasting a team
     * logo URL would otherwise throw on every page that renders a crest.
     * Team crests, player/manager photos and news covers live in Supabase
     * Storage: https://<project-ref>.supabase.co/storage/v1/object/public/...
     */
    remotePatterns: [
      {
        protocol: "https",
        hostname: "**.supabase.co",
        port: "",
        pathname: "/storage/v1/object/public/**",
        search: "",
      },
    ],
    /**
     * Club crests are SVG. Next refuses to optimise SVG by default because it
     * can carry scripts, so it is enabled together with the hardening Next
     * documents: served as an attachment and under a CSP that forbids scripts
     * and sandboxes the document.
     */
    dangerouslyAllowSVG: true,
    contentDispositionType: "attachment",
    contentSecurityPolicy: "default-src 'self'; script-src 'none'; sandbox;",

    /**
     * Images are served as they are, without going through Next's optimiser.
     *
     * Not a preference — a fix. On 27 August every crest on the live site was
     * a broken image: Vercel answers `/_next/image` with **402 Payment
     * Required** once the Hobby plan's monthly transformation allowance is
     * used up, and 37 clubs at two widths each gets there quickly. The images
     * were fine; the optimiser in front of them was not.
     *
     * It costs little to turn off here. Everything this site shows comes out
     * of one Storage bucket capped at 2 MB an object, and the crests are
     * generated at 512×512 as palette PNGs — the largest is 211 KB. Twenty
     * managers downloading a 200 KB badge instead of a 20 KB one is not a
     * problem worth a monthly bill, and a bill that expires mid-month and
     * breaks every image on the site is a worse one.
     *
     * If the plan is ever upgraded, delete this line and the optimiser comes
     * straight back — nothing else in the app knows about it.
     */
    unoptimized: true,
  },
};

export default nextConfig;

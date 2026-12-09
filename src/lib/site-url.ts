/**
 * The canonical origin, resolved once for metadata (share links, canonical URLs).
 *
 * Metadata, robots.txt and the sitemap (removed in Dec 2026) each used to spell
 * the same fallback out for themselves. That is how the beta deployment ended up telling Google its
 * sitemap lived at `http://localhost:3000/sitemap.xml`: nothing was wrong with
 * the code, `NEXT_PUBLIC_SITE_URL` was simply never set on the host, and the
 * fallback was a developer's laptop.
 *
 * So the fallback is now the host's own idea of where it is. On Vercel that is
 * `VERCEL_PROJECT_PRODUCTION_URL` — the project's production domain, which
 * follows a custom domain once one is attached, rather than
 * `VERCEL_URL`, which is the throwaway per-deployment address and would make
 * every preview claim to be canonical.
 *
 * Setting `NEXT_PUBLIC_SITE_URL` still wins, and still should be set: it is
 * the only one of the three that is true on any host.
 */
function resolve(): string {
  const configured = process.env.NEXT_PUBLIC_SITE_URL;
  if (configured) return configured.replace(/\/$/, "");

  const vercel = process.env.VERCEL_PROJECT_PRODUCTION_URL;
  if (vercel) return `https://${vercel}`;

  return "http://localhost:3000";
}

export const SITE_URL = resolve();

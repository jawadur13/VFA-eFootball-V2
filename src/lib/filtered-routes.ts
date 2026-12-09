/**
 * Prerendered list pages, and where their filtered views go.
 *
 * A page that reads `searchParams` is rendered by a function on every view,
 * and on Vercel that is Active CPU (docs/18, "CPU first"). So each page below
 * renders its unfiltered view only, which is prerendered and served by the
 * CDN. When the URL carries one of the page's filter keys, `next.config.ts`
 * rewrites the request to the same view under `/filtered`, which reads the
 * query as before. The address in the browser does not change, and links and
 * filter controls keep using the plain path.
 *
 * A key missing here is ignored by the plain page: the filter would seem to do
 * nothing. `filtered-routes.test.ts` checks the list against each view.
 *
 * Pure data, so `next.config.ts` can import it.
 */
export const FILTERED_ROUTES: readonly { path: string; keys: readonly string[] }[] = [
  { path: "/standings", keys: ["q", "competition"] },
  { path: "/matchday", keys: ["q", "competition"] },
  { path: "/fixtures", keys: ["page", "q", "competition"] },
  { path: "/results", keys: ["page", "q", "competition", "season"] },
  { path: "/stats", keys: ["q", "competition", "metric", "team"] },
  { path: "/players", keys: ["q", "club", "position", "sort", "dir", "page"] },
  { path: "/rules", keys: ["q"] },
  { path: "/schedule", keys: ["q", "competition"] },
  { path: "/teams", keys: ["q", "status", "sort"] },
  { path: "/managers", keys: ["q", "sort"] },
  { path: "/news", keys: ["q", "year", "page"] },
  { path: "/records", keys: ["q", "sort", "dir"] },
  { path: "/honours", keys: ["q"] },
  { path: "/friendlies", keys: ["club"] },
  { path: "/teams/:slug", keys: ["tab", "q", "sort", "dir", "sq", "pos", "psort", "pdir"] },
  { path: "/seasons/:slug/results", keys: ["page", "q", "competition"] },
  { path: "/seasons/:slug/standings", keys: ["q", "competition"] },
  { path: "/seasons/:slug/stats", keys: ["q", "competition", "metric", "team"] },
];

/** The rewrites for `next.config.ts`: one per page and key, since `has` must all match. */
export function filteredRewrites() {
  return FILTERED_ROUTES.flatMap(({ path, keys }) =>
    keys.map((key) => ({
      source: path,
      has: [{ type: "query" as const, key }],
      destination: `/filtered${path}`,
    })),
  );
}

/** What the plain page hands its view: no filters, known while prerendering. */
export const NO_SEARCH_PARAMS: Promise<Record<string, string | undefined>> = Promise.resolve({});

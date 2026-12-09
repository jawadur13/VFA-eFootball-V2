import { NO_SEARCH_PARAMS } from "@/lib/filtered-routes";
import { ArchivedResultsPage } from "./view";

/*
  The unfiltered view, prerendered and served by the CDN. A URL with one of
  this page's filters is rewritten to /filtered/seasons/:slug/results (next.config.ts,
  src/lib/filtered-routes.ts), which renders the same view with the query.
*/
export { generateMetadata } from "./view";

export default function Page({ params }: { params: Promise<{ slug: string }> }) {
  return <ArchivedResultsPage params={params} searchParams={NO_SEARCH_PARAMS} />;
}

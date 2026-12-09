import { NO_SEARCH_PARAMS } from "@/lib/filtered-routes";
import { TeamProfilePage } from "./view";

/*
  The unfiltered view, prerendered and served by the CDN. A URL with one of
  this page's filters is rewritten to /filtered/teams/:slug (next.config.ts,
  src/lib/filtered-routes.ts), which renders the same view with the query.
*/
export { generateMetadata, generateStaticParams } from "./view";

export default function Page({ params }: { params: Promise<{ slug: string }> }) {
  return <TeamProfilePage params={params} searchParams={NO_SEARCH_PARAMS} />;
}

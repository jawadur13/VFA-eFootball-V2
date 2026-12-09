import { NO_SEARCH_PARAMS } from "@/lib/filtered-routes";
import { StandingsPage, metadata as viewMetadata } from "./view";

/*
  The unfiltered view, prerendered and served by the CDN. A URL with one of
  this page's filters is rewritten to /filtered/standings (next.config.ts,
  src/lib/filtered-routes.ts), which renders the same view with the query.
*/
export const metadata = viewMetadata;

export default function Page() {
  return <StandingsPage searchParams={NO_SEARCH_PARAMS} />;
}

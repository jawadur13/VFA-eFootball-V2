import { NO_SEARCH_PARAMS } from "@/lib/filtered-routes";
import { RulesPage, metadata as viewMetadata } from "./view";

/*
  The unfiltered view, prerendered and served by the CDN. A URL with one of
  this page's filters is rewritten to /filtered/rules (next.config.ts,
  src/lib/filtered-routes.ts), which renders the same view with the query.
*/
export const metadata = viewMetadata;

export default function Page() {
  return <RulesPage searchParams={NO_SEARCH_PARAMS} />;
}

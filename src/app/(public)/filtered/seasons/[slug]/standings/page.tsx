import { ArchivedStandingsPage } from "../../../../seasons/[slug]/standings/view";

/*
  /seasons/:slug/standings with a filter in the query: next.config.ts rewrites those requests
  here (src/lib/filtered-routes.ts). Rendered per request, like the page used
  to be for every view.
*/
export { generateMetadata } from "../../../../seasons/[slug]/standings/view";

export default ArchivedStandingsPage;

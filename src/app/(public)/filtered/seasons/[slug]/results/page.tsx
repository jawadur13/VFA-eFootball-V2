import { ArchivedResultsPage } from "../../../../seasons/[slug]/results/view";

/*
  /seasons/:slug/results with a filter in the query: next.config.ts rewrites those requests
  here (src/lib/filtered-routes.ts). Rendered per request, like the page used
  to be for every view.
*/
export { generateMetadata } from "../../../../seasons/[slug]/results/view";

export default ArchivedResultsPage;

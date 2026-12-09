import { RulesPage, metadata as viewMetadata } from "../../rules/view";

/*
  /rules with a filter in the query: next.config.ts rewrites those requests
  here (src/lib/filtered-routes.ts). Rendered per request, like the page used
  to be for every view.
*/
export const metadata = viewMetadata;

export default RulesPage;

import { ManagersPage, metadata as viewMetadata } from "../../managers/view";

/*
  /managers with a filter in the query: next.config.ts rewrites those requests
  here (src/lib/filtered-routes.ts). Rendered per request, like the page used
  to be for every view.
*/
export const metadata = viewMetadata;

export default ManagersPage;

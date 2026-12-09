import { NO_PARAM } from "@/lib/static-params";
import { TeamProfilePage } from "../../../teams/[slug]/view";

/*
  /teams/:slug with a filter in the query: next.config.ts rewrites those requests
  here (src/lib/filtered-routes.ts). Rendered per request, like the page used
  to be for every view.
*/
export { generateMetadata } from "../../../teams/[slug]/view";

/** Only rendered per request; one placeholder keeps the build happy (lib/static-params). */
export function generateStaticParams() {
  return [{ slug: NO_PARAM }];
}

export default TeamProfilePage;

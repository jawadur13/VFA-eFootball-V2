"use client";

import { useSelectedLayoutSegments } from "next/navigation";
import { Breadcrumbs } from "./breadcrumbs";
import { seasonCrumbs } from "./nav-model";

/**
 * The season archive's trail. Rendered by the season layout, above its title
 * and tabs, so it reads the subpage from the route segments below it.
 */
export function SeasonBreadcrumbs({
  season,
  competitions,
}: {
  season: { slug: string; name: string };
  competitions: { slug: string; name: string }[];
}) {
  const segments = useSelectedLayoutSegments();
  return <Breadcrumbs items={seasonCrumbs(season, segments, competitions)} />;
}

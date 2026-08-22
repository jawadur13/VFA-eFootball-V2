"use client";

import { useRouter } from "next/navigation";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

export type SeasonOption = {
  slug: string;
  name: string;
  /** The live season has no season segment in its URL (D15). */
  live: boolean;
};

/**
 * Switch the page between seasons.
 *
 * The live season keeps the short canonical path, so a link shared today still
 * works next season; archived ones live under /seasons/<slug>.
 */
export function SeasonSwitcher({
  seasons,
  current,
  section,
}: {
  seasons: SeasonOption[];
  /** Slug of the season being shown. */
  current: string;
  /**
   * The page to stay on — "standings", "results", "stats", "competitions", or
   * "" for the season overview, which is the homepage while a season is live.
   */
  section: string;
}) {
  const router = useRouter();
  if (seasons.length < 2) return null;

  function go(slug: string) {
    const season = seasons.find((s) => s.slug === slug);
    if (!season) return;
    router.push(
      season.live
        ? `/${section}`
        : `/seasons/${slug}${section ? `/${section}` : ""}`,
    );
  }

  return (
    <div className="w-full sm:w-56">
      <Select value={current} onValueChange={go}>
        <SelectTrigger aria-label="Season">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {seasons.map((season) => (
            <SelectItem key={season.slug} value={season.slug}>
              {season.name}
              {season.live ? " — live" : ""}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  );
}

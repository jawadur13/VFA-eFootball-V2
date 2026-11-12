import { getSuggestIndex } from "@/server/public/search";
import { SuggestIndexProvider } from "./suggest-index";

/**
 * Holds the suggestion index for the search box. A layout, not the page: a new
 * query re-renders only the page, so the index reaches the browser once and is
 * not sent again with every search. Cached and read-only, so the route stays
 * as static as it was.
 */
export default async function SearchLayout({ children }: { children: React.ReactNode }) {
  const index = await getSuggestIndex();
  return <SuggestIndexProvider index={index}>{children}</SuggestIndexProvider>;
}

import { restoringScript } from "@/lib/filter-memory";

/**
 * Before the first paint of a full page load: marks <html> when remembered
 * filters are about to be restored on this path, so the list waits for them
 * (see `RememberFilters`). Rendered once, in the root layout's <head>, like
 * `ShellScript`: the root layout never re-renders, so a client navigation
 * never adds a second, inert copy — `RememberFilters` covers those itself.
 */
export function RestoringScript() {
  return <script dangerouslySetInnerHTML={{ __html: restoringScript() }} />;
}

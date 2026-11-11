import { restoringScript } from "@/lib/filter-memory";

/**
 * Before the list paints on a full page load: marks <html> when remembered
 * filters are about to be restored, so the list waits for them (see
 * `RememberFilters`). Render it before the `data-filter-results` block.
 */
export function RestoringScript({ id }: { id: string }) {
  return <script dangerouslySetInnerHTML={{ __html: restoringScript(id) }} />;
}

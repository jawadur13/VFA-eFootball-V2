/** How many pages `total` items make at `perPage` each; always at least one. */
export function pageCount(total: number, perPage: number): number {
  return Math.max(1, Math.ceil(total / perPage));
}

/** "Page 2 of 5", or "Page 2" when the total is not known. */
export function pageLabel(page: number, pages?: number): string {
  return pages && pages > 0 ? `Page ${page} of ${pages}` : `Page ${page}`;
}

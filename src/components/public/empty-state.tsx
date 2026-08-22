/** The one empty state used across the public site. */
export function EmptyState({ children }: { children: React.ReactNode }) {
  return (
    <p className="rounded-lg border border-border bg-bg-elev p-8 text-center text-sm text-fg-muted">
      {children}
    </p>
  );
}

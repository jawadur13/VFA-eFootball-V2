/** The one empty state used across the public site. */
export function EmptyState({ children }: { children: React.ReactNode }) {
  return (
    <p className="rounded-xl bg-bg-elev shadow-e1 p-8 text-center text-body text-fg-muted">
      {children}
    </p>
  );
}

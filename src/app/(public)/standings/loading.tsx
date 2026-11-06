import { Skeleton } from "@/components/ui/skeleton";

export default function Loading() {
  return (
    <div className="flex flex-col gap-6 py-8" aria-busy="true" aria-live="polite">
      <span className="sr-only">Loading standings…</span>
      <div className="flex flex-col gap-3">
        <Skeleton className="h-9 w-48" />
        <Skeleton className="h-5 w-72 max-w-full" />
      </div>
      <Skeleton className="h-10 w-full max-w-xs" />
      <div className="flex flex-col gap-2 rounded-xl bg-bg-elev p-4 shadow-e1">
        {Array.from({ length: 10 }).map((_, i) => (
          <Skeleton key={i} className="h-9 w-full" />
        ))}
      </div>
    </div>
  );
}

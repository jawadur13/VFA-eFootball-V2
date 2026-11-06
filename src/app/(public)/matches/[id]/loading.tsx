import { Skeleton } from "@/components/ui/skeleton";

export default function Loading() {
  return (
    <div className="flex flex-col gap-6 py-8" aria-busy="true" aria-live="polite">
      <span className="sr-only">Loading match…</span>
      <div className="flex flex-col items-center gap-4 rounded-xl bg-bg-elev p-6 shadow-e1 sm:flex-row sm:justify-around">
        <Skeleton className="h-24 w-32" />
        <Skeleton className="h-12 w-24" />
        <Skeleton className="h-24 w-32" />
      </div>
      <div className="flex flex-col gap-3">
        <Skeleton className="h-6 w-32" />
        {Array.from({ length: 3 }).map((_, i) => (
          <Skeleton key={i} className="h-12 w-full rounded-xl" />
        ))}
      </div>
    </div>
  );
}

import { Skeleton } from "@/components/ui/skeleton";
import {
  LoadingShell,
} from "@/components/skeletons";

export default function Loading() {
  return (
    <LoadingShell container="dashboard" label="Loading match…">
      <Skeleton className="h-5 w-56 max-w-full" />
      <div className="flex flex-col gap-6 overflow-hidden rounded-2xl bg-bg-elev p-5 shadow-e2 sm:p-8">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <Skeleton className="h-6 w-40" />
          <Skeleton className="h-6 w-28" />
        </div>
        <div className="flex flex-col items-center gap-4 sm:flex-row sm:items-start sm:justify-around">
          <Skeleton className="h-24 w-32" />
          <Skeleton className="h-12 w-24" />
          <Skeleton className="h-24 w-32" />
        </div>
      </div>
      <section className="flex flex-col gap-3">
        <Skeleton className="h-7 w-32" />
        {Array.from({ length: 3 }).map((_, index) => (
          <Skeleton key={index} className="h-12 w-full rounded-xl" />
        ))}
      </section>
    </LoadingShell>
  );
}

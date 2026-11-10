import { Skeleton } from "@/components/ui/skeleton";
import {
  LoadingShell,
} from "@/components/skeletons";

/** Same shape as the page: breadcrumb, a hero of the same height, then the two columns. */
export default function Loading() {
  return (
    <LoadingShell container="dashboard" label="Loading match…" className="min-h-dvh">
      <Skeleton className="h-6 w-56 max-w-full app:hidden" />
      <div className="flex flex-col gap-4 overflow-hidden rounded-2xl bg-bg-elev p-4 shadow-e2 sm:gap-6 sm:p-8 wide:p-10">
        <div className="flex flex-col items-center gap-1">
          <Skeleton className="h-5 w-48 max-w-full" />
          <Skeleton className="h-6 w-40 max-w-full" />
        </div>
        <div className="mx-auto grid w-full max-w-4xl grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-start gap-2 sm:gap-6">
          <div className="flex flex-col items-center gap-2 sm:gap-3">
            <Skeleton className="size-14 rounded-[22%] sm:size-24" />
            <Skeleton className="h-12 w-20 max-w-full sm:h-14" />
          </div>
          <div className="flex min-w-[5.5rem] justify-center pt-3 sm:min-w-40 sm:pt-8">
            <Skeleton className="h-9 w-20 sm:h-14 sm:w-32" />
          </div>
          <div className="flex flex-col items-center gap-2 sm:gap-3">
            <Skeleton className="size-14 rounded-[22%] sm:size-24" />
            <Skeleton className="h-12 w-20 max-w-full sm:h-14" />
          </div>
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

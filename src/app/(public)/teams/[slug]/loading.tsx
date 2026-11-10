import { Skeleton } from "@/components/ui/skeleton";
import {
  EntityHeaderSkeleton,
  LoadingShell,
  StatTilesSkeleton,
  TabsSkeleton,
} from "@/components/skeletons";

export default function Loading() {
  return (
    <LoadingShell container="dashboard" label="Loading team…" className="min-h-dvh">
      <div className="flex flex-col gap-6 lg:grid lg:grid-cols-[19rem_minmax(0,1fr)] lg:items-start lg:gap-8 xl:grid-cols-[22rem_minmax(0,1fr)]">
        <div>
          <EntityHeaderSkeleton />
        </div>
        <div className="flex min-w-0 flex-col gap-6">
          <section className="flex flex-col gap-2 lg:hidden">
            <div className="flex items-baseline justify-between gap-2">
              <Skeleton className="h-7 w-36" />
              <Skeleton className="h-4 w-40" />
            </div>
            <StatTilesSkeleton count={7} className="grid grid-cols-2 gap-2 sm:grid-cols-4" />
          </section>
          <TabsSkeleton />
          <div className="flex flex-col gap-2">
            {Array.from({ length: 6 }).map((_, index) => (
              <Skeleton key={index} className="h-14 w-full rounded-xl" />
            ))}
          </div>
        </div>
      </div>
    </LoadingShell>
  );
}

import { Skeleton } from "@/components/ui/skeleton";
import {
  EntityHeaderSkeleton,
  LoadingShell,
  StatTilesSkeleton,
  TabsSkeleton,
} from "@/components/skeletons";

export default function Loading() {
  return (
    <LoadingShell container="dashboard" label="Loading team…">
      <EntityHeaderSkeleton />
      <section className="flex flex-col gap-2">
        <div className="flex items-baseline justify-between gap-2">
          <Skeleton className="h-7 w-36" />
          <Skeleton className="h-4 w-40" />
        </div>
        <StatTilesSkeleton
          count={7}
          className="grid grid-cols-2 gap-2 sm:grid-cols-4 lg:grid-cols-7"
        />
      </section>
      <TabsSkeleton />
      <div className="flex flex-col gap-2">
        {Array.from({ length: 6 }).map((_, index) => (
          <Skeleton key={index} className="h-14 w-full rounded-xl" />
        ))}
      </div>
    </LoadingShell>
  );
}

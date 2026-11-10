import { Skeleton } from "@/components/ui/skeleton";
import {
  EntityHeaderSkeleton,
  LoadingShell,
  StatTilesSkeleton,
  TableSkeleton,
} from "@/components/skeletons";

export default function Loading() {
  return (
    <LoadingShell container="dashboard" className="min-h-dvh" label="Loading player…">
      <div className="flex flex-col gap-6 lg:grid lg:grid-cols-[19rem_minmax(0,1fr)] lg:items-start lg:gap-8 xl:grid-cols-[22rem_minmax(0,1fr)]">
        <div>
          <EntityHeaderSkeleton mediaSize="size-20 rounded-full" />
        </div>
        <div className="flex min-w-0 flex-col gap-6">
          <StatTilesSkeleton count={3} className="grid grid-cols-2 gap-3 sm:grid-cols-3" />
          <section className="flex flex-col gap-3">
            <Skeleton className="h-7 w-32" />
            <TableSkeleton columns={["w-16", "flex-1", "w-8", "w-8"]} rows={4} />
          </section>
        </div>
      </div>
    </LoadingShell>
  );
}

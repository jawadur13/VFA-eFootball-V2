import { Skeleton } from "@/components/ui/skeleton";
import {
  EntityHeaderSkeleton,
  LoadingShell,
  MatchCardSkeleton,
  SectionHeadingSkeleton,
  StatTilesSkeleton,
} from "@/components/skeletons";

export default function Loading() {
  return (
    <LoadingShell label="Loading your club…" className="gap-8">
      <EntityHeaderSkeleton mediaSize="size-14" />
      <StatTilesSkeleton
        count={3}
        className="grid grid-cols-1 gap-4 sm:grid-cols-3"
      />
      {[0, 1].map((section) => (
        <section key={section} className="flex flex-col gap-3">
          <SectionHeadingSkeleton width="w-40" />
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <MatchCardSkeleton />
            <MatchCardSkeleton />
          </div>
        </section>
      ))}
      <Skeleton className="h-4 w-64 max-w-full" />
    </LoadingShell>
  );
}

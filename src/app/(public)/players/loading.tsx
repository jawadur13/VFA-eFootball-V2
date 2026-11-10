import { Skeleton } from "@/components/ui/skeleton";
import { Surface } from "@/components/ui/surface";
import {
  FilterBarSkeleton,
  LoadingShell,
  PageHeaderSkeleton,
} from "@/components/skeletons";

export default function Loading() {
  return (
    <LoadingShell container="data" label="Loading players…" className="min-h-dvh">
      <PageHeaderSkeleton titleWidth="w-36" descriptionWidth="w-80" />
      <FilterBarSkeleton controls={["sm:w-72", "sm:w-56", "sm:w-44", "sm:w-52"]} />
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
        {Array.from({ length: 12 }).map((_, index) => (
          <Surface key={index} pad="none" className="flex min-h-16 items-center gap-3 p-3 pr-4">
            <Skeleton className="size-11 shrink-0 rounded-full" />
            <div className="flex min-w-0 flex-1 flex-col gap-2">
              <Skeleton className="h-4 w-3/5" />
              <Skeleton className="h-4 w-2/5" />
            </div>
          </Surface>
        ))}
      </div>
    </LoadingShell>
  );
}
